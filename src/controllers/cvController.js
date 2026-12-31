import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import CV from '../models/CV.js';
import cloudinary from '../config/cloudinary.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../../uploads');
const portfolioPublicDir = path.resolve(__dirname, '../../../portfolio/public');
const adminPublicDir = path.resolve(__dirname, '../../../myadmin/public');

// Helper to copy file safely across directories
const syncFileToTargets = (sourcePath) => {
  const targets = [
    path.join(portfolioPublicDir, 'Shiva_Vishwakarma_Resume.pdf'),
    path.join(portfolioPublicDir, 'resume.pdf'),
    path.join(adminPublicDir, 'Shiva_Vishwakarma_CV.pdf'),
    path.join(uploadsDir, 'Shiva_Vishwakarma_Resume.pdf'),
  ];

  targets.forEach((targetPath) => {
    try {
      const parentDir = path.dirname(targetPath);
      if (fs.existsSync(parentDir)) {
        fs.copyFileSync(sourcePath, targetPath);
        console.log(`[CV Sync] Successfully synced to: ${targetPath}`);
      }
    } catch (err) {
      console.warn(`[CV Sync Warning] Failed to copy to ${targetPath}:`, err.message);
    }
  });
};

// @desc    Get current active CV
// @route   GET /api/cv
// @access  Public
export const getActiveCV = async (req, res, next) => {
  try {
    let cv = await CV.findOne({ isActive: true }).sort({ createdAt: -1 }).lean();

    // Auto-seed initial CV if database collection is empty
    if (!cv) {
      const defaultPdfPath = path.join(uploadsDir, 'Shiva_Vishwakarma_Resume.pdf');
      if (fs.existsSync(defaultPdfPath)) {
        const stats = fs.statSync(defaultPdfPath);
        const created = await CV.create({
          title: 'Shiva Vishwakarma Resume',
          filename: 'Shiva_Vishwakarma_Resume.pdf',
          filepath: defaultPdfPath,
          fileUrl: '/uploads/Shiva_Vishwakarma_Resume.pdf',
          fileSize: `${(stats.size / 1024).toFixed(1)} KB`,
          isActive: true,
          downloadCount: 14,
        });
        cv = created.toObject();
      }
    }

    if (!cv) {
      return sendError(res, 404, 'No active CV found');
    }

    // Verify whether local /uploads file actually exists on this server instance (important on ephemeral hosts like Render)
    const expectedUploadPath = cv.fileUrl?.startsWith('/uploads/')
      ? path.join(uploadsDir, path.basename(cv.fileUrl))
      : '';
    const hasLocalUpload = Boolean(expectedUploadPath && fs.existsSync(expectedUploadPath));
    const hasCloudinary = Boolean(cv.cloudinaryUrl && /^https?:\/\//i.test(cv.cloudinaryUrl));

    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    return sendSuccess(res, 200, 'Active CV fetched successfully', {
      ...cv,
      fileAvailable: hasCloudinary || hasLocalUpload,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all CV versions
// @route   GET /api/cv/all
// @access  Public / Admin
export const getAllCVs = async (req, res, next) => {
  try {
    const cvs = await CV.find({}).sort({ createdAt: -1 });
    return sendSuccess(res, 200, 'All CV versions fetched', cvs);
  } catch (error) {
    next(error);
  }
};

// @desc    Upload new CV file
// @route   POST /api/cv/upload
// @access  Public / Admin
export const uploadCV = async (req, res, next) => {
  try {
    if (!req.file) {
      return sendError(res, 400, 'Please select a valid PDF file');
    }

    const { originalname, filename, path: filePath, size } = req.file;

    if (!originalname.toLowerCase().endsWith('.pdf')) {
      // Remove invalid uploaded file
      try {
        fs.unlinkSync(filePath);
      } catch {}
      return sendError(res, 400, 'Only PDF documents (.pdf) are supported');
    }

    // 1. Sync the newly uploaded PDF to Portfolio Public & Admin Public
    syncFileToTargets(filePath);

    // 2. Upload to Cloudinary (optional redundancy)
    let cloudinaryUrl = '';
    try {
      const uploadResult = await cloudinary.uploader.upload(filePath, {
        folder: 'portfolio/cv',
        resource_type: 'raw',
        public_id: `Shiva_Vishwakarma_CV_${Date.now()}`,
      });
      cloudinaryUrl = uploadResult.secure_url || '';
    } catch (cErr) {
      console.warn('[Cloudinary CV Upload Warning]:', cErr.message);
    }

    // 3. Set all previous CVs to inactive
    await CV.updateMany({}, { isActive: false });

    // 4. Save new active CV record in MongoDB Atlas
    const cv = await CV.create({
      title: 'Shiva Vishwakarma Resume',
      filename: originalname,
      filepath: filePath,
      fileUrl: `/uploads/${filename}`,
      cloudinaryUrl,
      fileSize: `${(size / 1024).toFixed(1)} KB`,
      isActive: true,
      downloadCount: 0,
      uploadedAt: new Date(),
    });

    console.log(`[CV Controller] New CV activated in MongoDB Atlas: ${originalname} (${cv.fileSize})`);
    return sendSuccess(res, 201, 'CV uploaded and activated successfully', cv);
  } catch (error) {
    next(error);
  }
};

// @desc    Download active CV and track download count
// @route   GET /api/cv/download
// @access  Public
export const downloadCV = async (req, res, next) => {
  try {
    const cv = await CV.findOne({ isActive: true }).sort({ createdAt: -1 });
    if (cv) {
      cv.downloadCount = (cv.downloadCount || 0) + 1;
      await cv.save();
    }

    const possiblePaths = [
      cv?.filepath,
      path.join(uploadsDir, cv?.filename || ''),
      path.join(uploadsDir, 'Shiva_Vishwakarma_Resume.pdf'),
      path.join(portfolioPublicDir, 'Shiva_Vishwakarma_Resume.pdf'),
    ];

    const targetPath = possiblePaths.find((p) => p && fs.existsSync(p));

    if (!targetPath) {
      return sendError(res, 404, 'CV file not found on server');
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="Shiva_Vishwakarma_Resume.pdf"'
    );
    return res.sendFile(path.resolve(targetPath));
  } catch (error) {
    next(error);
  }
};

// @desc    Set specific CV version as active
// @route   PUT /api/cv/:id/active
// @access  Public / Admin
export const setActiveCV = async (req, res, next) => {
  try {
    const cv = await CV.findById(req.params.id);
    if (!cv) {
      return sendError(res, 404, 'CV record not found');
    }

    await CV.updateMany({}, { isActive: false });
    cv.isActive = true;
    await cv.save();

    // Re-sync file to portfolio public
    if (cv.filepath && fs.existsSync(cv.filepath)) {
      syncFileToTargets(cv.filepath);
    }

    return sendSuccess(res, 200, 'CV version activated successfully', cv);
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a CV version
// @route   DELETE /api/cv/:id
// @access  Public / Admin
export const deleteCV = async (req, res, next) => {
  try {
    const cv = await CV.findById(req.params.id);
    if (!cv) {
      return sendError(res, 404, 'CV record not found');
    }

    if (cv.isActive) {
      return sendError(res, 400, 'Cannot delete the currently active CV. Please activate another version first.');
    }

    if (cv.filepath && fs.existsSync(cv.filepath) && !cv.filepath.includes('Shiva_Vishwakarma_Resume.pdf')) {
      try {
        fs.unlinkSync(cv.filepath);
      } catch {}
    }

    await CV.findByIdAndDelete(req.params.id);
    return sendSuccess(res, 200, 'CV version deleted successfully');
  } catch (error) {
    next(error);
  }
};
