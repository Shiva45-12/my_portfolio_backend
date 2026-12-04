import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import Project from '../models/Project.js';
import cloudinary from '../config/cloudinary.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../../uploads');

// Clean in-memory projects store (no hardcoded dummy projects)
let localProjectsStore = [];

/**
 * Process Dual Image Upload:
 * 1. Saves to local backend uploads/ directory
 * 2. Uploads to Cloudinary CDN
 * 3. Returns { localImage, cloudinaryImage, image }
 */
const processDualImageUpload = async (req) => {
  let localUrl = '';
  let cloudinaryUrl = '';

  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  // 1. File Upload via Multer
  if (req.file) {
    localUrl = `/uploads/${req.file.filename}`;

    // Upload to Cloudinary
    try {
      if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
        const cloudResult = await cloudinary.uploader.upload(req.file.path, {
          folder: 'portfolio/projects',
          transformation: [{ width: 1200, height: 750, crop: 'limit', quality: 'auto' }],
        });
        cloudinaryUrl = cloudResult.secure_url;
      }
    } catch (cloudErr) {
      console.warn('[Cloudinary Warning] Cloud upload failed, using local file:', cloudErr.message);
    }

    return {
      localImage: localUrl,
      cloudinaryImage: cloudinaryUrl || '',
      image: cloudinaryUrl || localUrl,
    };
  }

  // 2. Base64 Image String
  if (req.body.image && req.body.image.startsWith('data:image')) {
    try {
      const matches = req.body.image.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      const filename = `project-${Date.now()}.png`;
      const localFilePath = path.join(uploadsDir, filename);

      if (matches && matches.length === 3) {
        fs.writeFileSync(localFilePath, Buffer.from(matches[2], 'base64'));
      } else {
        fs.writeFileSync(localFilePath, Buffer.from(req.body.image, 'base64'));
      }

      localUrl = `/uploads/${filename}`;

      // Upload to Cloudinary
      if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY) {
        const cloudResult = await cloudinary.uploader.upload(localFilePath, {
          folder: 'portfolio/projects',
          transformation: [{ width: 1200, height: 750, crop: 'limit', quality: 'auto' }],
        });
        cloudinaryUrl = cloudResult.secure_url;
      }

      return {
        localImage: localUrl,
        cloudinaryImage: cloudinaryUrl || '',
        image: cloudinaryUrl || localUrl,
      };
    } catch (err) {
      console.warn('[Dual Upload Warning] Base64 processing error:', err.message);
    }
  }

  // 3. Keep Existing Image URL
  if (req.body.image) {
    return {
      image: req.body.image,
      localImage: req.body.localImage || (req.body.image.startsWith('/uploads') ? req.body.image : ''),
      cloudinaryImage: req.body.cloudinaryImage || (req.body.image.includes('cloudinary') ? req.body.image : ''),
    };
  }

  return null;
};

// @desc    Get all projects
// @route   GET /api/projects
// @access  Public
export const getProjects = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const projects = await Project.find({}).sort({ displayOrder: 1, createdAt: -1 });
      if (projects && projects.length > 0) {
        return sendSuccess(res, 200, 'Projects fetched successfully from database', projects);
      }
    }
    // Fallback to local store
    return sendSuccess(res, 200, 'Projects fetched successfully', localProjectsStore);
  } catch (error) {
    console.warn('[Projects Controller] Database fetch error, using local store:', error.message);
    return sendSuccess(res, 200, 'Projects fetched successfully', localProjectsStore);
  }
};

// @desc    Create new project with dual image save
// @route   POST /api/projects
// @access  Private (Admin)
export const createProject = async (req, res, next) => {
  try {
    const {
      title,
      name,
      description,
      category,
      tech,
      technologies,
      link,
      liveUrl,
      githubUrl,
      domain,
      status,
      featured,
      displayOrder,
    } = req.body;

    const projectTitle = title || name;
    if (!projectTitle) {
      return sendError(res, 400, 'Project title/name is required');
    }

    // Process dual image upload
    const imageResult = await processDualImageUpload(req);

    let parsedDomain = domain || '';
    const projectUrl = link || liveUrl || '';
    if (!parsedDomain && projectUrl) {
      try {
        parsedDomain = new URL(projectUrl).hostname;
      } catch {
        parsedDomain = projectUrl.replace(/^https?:\/\//, '').split('/')[0] || 'project.live';
      }
    }

    const projectData = {
      title: projectTitle,
      name: projectTitle,
      description: description || '',
      category: category || 'Full Stack',
      tech: tech || '',
      technologies: Array.isArray(technologies)
        ? technologies
        : typeof technologies === 'string'
        ? technologies.split(',').map((t) => t.trim())
        : tech
        ? tech.split(',').map((t) => t.trim())
        : [],
      link: projectUrl,
      liveUrl: projectUrl,
      url: projectUrl,
      githubUrl: githubUrl || '',
      domain: parsedDomain,
      status: status || 'Published',
      featured: featured === 'true' || featured === true,
      displayOrder: displayOrder ? Number(displayOrder) : localProjectsStore.length + 1,
      image: imageResult?.image || req.body.image || '/projects/project-ecommerce.jpg',
      localImage: imageResult?.localImage || '',
      cloudinaryImage: imageResult?.cloudinaryImage || '',
    };

    // Save to Database if connected
    let savedProject = null;
    if (mongoose.connection.readyState === 1) {
      try {
        savedProject = await Project.create(projectData);
      } catch (dbErr) {
        console.warn('[Project DB Error] Could not create in Atlas:', dbErr.message);
      }
    }

    // Update local store
    const responseItem = savedProject || {
      _id: `proj-${Date.now()}`,
      id: Date.now(),
      ...projectData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    localProjectsStore = [responseItem, ...localProjectsStore];

    return sendSuccess(res, 201, 'Project created successfully with dual image save', responseItem);
  } catch (error) {
    next(error);
  }
};

// @desc    Update project
// @route   PUT /api/projects/:id
// @access  Private (Admin)
export const updateProject = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Process optional new dual image
    const imageResult = await processDualImageUpload(req);

    const updates = { ...req.body };
    if (updates.name && !updates.title) updates.title = updates.name;
    if (updates.title && !updates.name) updates.name = updates.title;

    if (updates.link && !updates.liveUrl) updates.liveUrl = updates.link;
    if (updates.liveUrl && !updates.link) updates.link = updates.liveUrl;
    if (updates.link) updates.url = updates.link;

    if (updates.link && !updates.domain) {
      try {
        updates.domain = new URL(updates.link).hostname;
      } catch {
        updates.domain = updates.link;
      }
    }

    if (imageResult) {
      updates.image = imageResult.image;
      updates.localImage = imageResult.localImage;
      updates.cloudinaryImage = imageResult.cloudinaryImage;
    }

    if (updates.technologies && typeof updates.technologies === 'string') {
      updates.technologies = updates.technologies.split(',').map((t) => t.trim());
    }

    if (updates.featured !== undefined) {
      updates.featured = updates.featured === 'true' || updates.featured === true;
    }

    // Update in Database if connected
    let updatedProject = null;
    if (mongoose.connection.readyState === 1) {
      try {
        updatedProject = await Project.findByIdAndUpdate(id, updates, { new: true });
      } catch (dbErr) {
        console.warn('[Project DB Update Error]:', dbErr.message);
      }
    }

    // Update in local store
    localProjectsStore = localProjectsStore.map((p) => {
      if (p._id === id || String(p.id) === String(id)) {
        return { ...p, ...updates, updatedAt: new Date().toISOString() };
      }
      return p;
    });

    const finalItem =
      updatedProject ||
      localProjectsStore.find((p) => p._id === id || String(p.id) === String(id));

    return sendSuccess(res, 200, 'Project updated successfully with dual image sync', finalItem);
  } catch (error) {
    next(error);
  }
};

// @desc    Delete project
// @route   DELETE /api/projects/:id
// @access  Private (Admin)
export const deleteProject = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (mongoose.connection.readyState === 1) {
      try {
        await Project.findByIdAndDelete(id);
      } catch (dbErr) {
        console.warn('[Project DB Delete Error]:', dbErr.message);
      }
    }

    localProjectsStore = localProjectsStore.filter((p) => p._id !== id && String(p.id) !== String(id));

    return sendSuccess(res, 200, 'Project deleted successfully');
  } catch (error) {
    next(error);
  }
};
