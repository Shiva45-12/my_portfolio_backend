import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import Project from '../models/Project.js';
import cloudinary from '../config/cloudinary.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import {
  isPublishedProject,
  publishedProjectQuery,
  slugifyProject,
} from '../utils/projectSeo.js';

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

const parseStringList = (raw, splitOnCommas = true) => {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((item) => String(item).trim()).filter(Boolean);
        }
      } catch {
        // Fallback to line/comma splitting
      }
    }
    const regex = splitOnCommas ? /[\r\n,]+/ : /[\r\n]+/;
    return trimmed
      .split(regex)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
};

const ensureUniqueProjectSlug = async (baseSlug, excludeId = null) => {
  const clean = slugifyProject(baseSlug) || `project-${Date.now()}`;
  if (mongoose.connection.readyState !== 1) return clean;

  let candidate = clean;
  let counter = 2;
  while (true) {
    const query = excludeId
      ? { slug: candidate, _id: { $ne: excludeId } }
      : { slug: candidate };
    const exists = await Project.exists(query);
    if (!exists) return candidate;
    candidate = `${clean}-${counter}`;
    counter += 1;
  }
};

const toProjectResponse = (project) => {
  const data = typeof project.toObject === 'function' ? project.toObject() : project;
  return {
    ...data,
    slug: data.slug || slugifyProject(data.title || data.name) || `project-${data._id || data.id}`,
  };
};

// @desc    Get published projects
// @route   GET /api/projects
// @access  Public
export const getProjects = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const projects = await Project.find(publishedProjectQuery).sort({
        featured: -1,
        displayOrder: 1,
        createdAt: -1,
      });
      if (projects.length > 0) {
        return sendSuccess(res, 200, 'Published projects fetched successfully', projects.map(toProjectResponse));
      }
    }
    const projects = localProjectsStore
      .filter(isPublishedProject)
      .sort((a, b) => Number(b.featured) - Number(a.featured) || a.displayOrder - b.displayOrder);
    return sendSuccess(res, 200, 'Published projects fetched successfully', projects.map(toProjectResponse));
  } catch (error) {
    console.warn('[Projects Controller] Database fetch error, using local store:', error.message);
    const projects = localProjectsStore
      .filter(isPublishedProject)
      .sort((a, b) => Number(b.featured) - Number(a.featured) || a.displayOrder - b.displayOrder);
    return sendSuccess(res, 200, 'Published projects fetched successfully', projects.map(toProjectResponse));
  }
};

// @desc    Get all projects for the admin panel
// @route   GET /api/projects/admin
// @access  Private (Admin)
export const getAdminProjects = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const projects = await Project.find({}).sort({ displayOrder: 1, createdAt: -1 });
      if (projects.length > 0) {
        return sendSuccess(res, 200, 'Projects fetched successfully', projects.map(toProjectResponse));
      }
    }
    return sendSuccess(res, 200, 'Projects fetched successfully', localProjectsStore.map(toProjectResponse));
  } catch (error) {
    console.warn('[Projects Controller] Admin database fetch error, using local store:', error.message);
    return sendSuccess(res, 200, 'Projects fetched successfully', localProjectsStore.map(toProjectResponse));
  }
};

// @desc    Get one published project by slug or ID for its public detail page
// @route   GET /api/projects/public/:id
// @access  Public
export const getPublishedProjectById = async (req, res, next) => {
  try {
    const decoded = decodeURIComponent(req.params.id || '').trim();
    let project = null;

    if (mongoose.connection.readyState === 1 && decoded) {
      const orClauses = [{ slug: decoded.toLowerCase() }];
      if (mongoose.isValidObjectId(decoded)) {
        orClauses.push({ _id: decoded });
      }
      project = await Project.findOne({
        $and: [publishedProjectQuery, { $or: orClauses }],
      });
    } else if (decoded) {
      project = localProjectsStore.find(
        (item) =>
          isPublishedProject(item) &&
          (String(item.slug || '').toLowerCase() === decoded.toLowerCase() ||
            item._id === decoded ||
            String(item.id) === String(decoded))
      );
    }

    if (!project) {
      return sendError(res, 404, 'Published project not found');
    }

    return sendSuccess(res, 200, 'Project fetched successfully', toProjectResponse(project));
  } catch (error) {
    next(error);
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
      slug,
      description,
      overview,
      problem,
      solution,
      features,
      role,
      challenges,
      galleryImages,
      metaTitle,
      metaDescription,
      imageAlt,
      category,
      tech,
      technologies,
      link,
      liveUrl,
      url,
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
    const projectDescription =
      typeof description === 'string' ? description.trim() : '';
    const techText = Array.isArray(tech) ? tech.join(', ') : String(tech || '');

    // Process dual image upload
    const imageResult = await processDualImageUpload(req);

    let parsedDomain = domain || '';
    const projectUrl = link || liveUrl || url || '';
    if (!parsedDomain && projectUrl) {
      try {
        parsedDomain = new URL(projectUrl).hostname;
      } catch {
        parsedDomain = projectUrl.replace(/^https?:\/\//, '').split('/')[0] || 'project.live';
      }
    }

    const uniqueSlug = await ensureUniqueProjectSlug(slug || projectTitle);
    const projectData = {
      title: projectTitle,
      name: projectTitle,
      slug: uniqueSlug,
      description: projectDescription,
      overview: typeof overview === 'string' ? overview.trim() : '',
      problem: typeof problem === 'string' ? problem.trim() : '',
      solution: typeof solution === 'string' ? solution.trim() : '',
      features: parseStringList(features, false),
      role: typeof role === 'string' ? role.trim() : '',
      challenges: typeof challenges === 'string' ? challenges.trim() : '',
      galleryImages: parseStringList(galleryImages, true),
      metaTitle: typeof metaTitle === 'string' && metaTitle.trim() ? metaTitle.trim() : projectTitle,
      metaDescription:
        typeof metaDescription === 'string' && metaDescription.trim()
          ? metaDescription.trim()
          : projectDescription,
      imageAlt:
        typeof imageAlt === 'string' && imageAlt.trim()
          ? imageAlt.trim()
          : `${projectTitle} project preview`,
      category: category || 'Full Stack',
      tech: techText,
      technologies: Array.isArray(technologies)
        ? technologies
        : typeof technologies === 'string'
        ? technologies.split(',').map((t) => t.trim())
        : techText
        ? techText.split(',').map((t) => t.trim()).filter(Boolean)
        : [],
      link: projectUrl,
      liveUrl: projectUrl,
      url: projectUrl,
      githubUrl: githubUrl || '',
      domain: parsedDomain,
      status: status || 'Published',
      featured: featured === 'true' || featured === true,
      displayOrder: Number.isFinite(Number(displayOrder))
        ? Number(displayOrder)
        : localProjectsStore.length + 1,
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
    if (updates.slug !== undefined || updates.title || updates.name) {
      updates.slug = await ensureUniqueProjectSlug(
        updates.slug || updates.title || updates.name,
        id
      );
    }
    if (updates.overview !== undefined) updates.overview = String(updates.overview || '').trim();
    if (updates.problem !== undefined) updates.problem = String(updates.problem || '').trim();
    if (updates.solution !== undefined) updates.solution = String(updates.solution || '').trim();
    if (updates.role !== undefined) updates.role = String(updates.role || '').trim();
    if (updates.challenges !== undefined) updates.challenges = String(updates.challenges || '').trim();
    if (updates.features !== undefined) updates.features = parseStringList(updates.features, false);
    if (updates.galleryImages !== undefined) {
      updates.galleryImages = parseStringList(updates.galleryImages, true);
    }

    if ('link' in updates || 'liveUrl' in updates || 'url' in updates) {
      const projectUrl = updates.link || updates.liveUrl || updates.url || '';
      updates.link = projectUrl;
      updates.liveUrl = projectUrl;
      updates.url = projectUrl;
      if (projectUrl) {
        try {
          updates.domain = new URL(projectUrl).hostname;
        } catch {
          updates.domain = projectUrl.replace(/^https?:\/\//, '').split('/')[0];
        }
      } else {
        updates.domain = '';
      }
    }

    if (updates.metaTitle !== undefined) {
      updates.metaTitle =
        String(updates.metaTitle).trim() ||
        String(updates.title || updates.name || '').trim();
    }
    if (updates.metaDescription !== undefined) {
      updates.metaDescription =
        String(updates.metaDescription).trim() ||
        String(updates.description || '').trim();
    }
    if (updates.imageAlt !== undefined) {
      updates.imageAlt =
        String(updates.imageAlt).trim() ||
        `${updates.title || updates.name || 'Project'} project preview`;
    }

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

    if (updates.tech !== undefined) {
      const techText = Array.isArray(updates.tech) ? updates.tech.join(', ') : String(updates.tech);
      updates.tech = techText;
      updates.technologies = techText.split(',').map((technology) => technology.trim()).filter(Boolean);
    } else if (updates.technologies && typeof updates.technologies === 'string') {
      updates.technologies = updates.technologies
        .split(',')
        .map((technology) => technology.trim())
        .filter(Boolean);
      updates.tech = updates.technologies.join(', ');
    } else if (Array.isArray(updates.technologies)) {
      updates.tech = updates.technologies.join(', ');
    }

    if (updates.featured !== undefined) {
      updates.featured = updates.featured === 'true' || updates.featured === true;
    }
    if (updates.displayOrder !== undefined) {
      const displayOrder = Number(updates.displayOrder);
      if (!Number.isFinite(displayOrder)) {
        return sendError(res, 400, 'Project display order must be a valid number');
      }
      updates.displayOrder = displayOrder;
    }

    // Update in Database if connected
    let updatedProject = null;
    if (mongoose.connection.readyState === 1) {
      try {
        updatedProject = await Project.findByIdAndUpdate(id, updates, {
          new: true,
          runValidators: true,
        });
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
