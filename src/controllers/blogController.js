import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import Blog from '../models/Blog.js';
import cloudinary from '../config/cloudinary.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import { slugifyProject, publishedProjectQuery } from '../utils/projectSeo.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../../uploads');

let localBlogsStore = [];

const computeReadTime = (htmlContent) => {
  const plain = String(htmlContent || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (!plain) return '3 min read';
  const words = plain.split(' ').length;
  const mins = Math.max(1, Math.ceil(words / 200));
  return `${mins} min read`;
};

const parseTags = (rawTags) => {
  if (Array.isArray(rawTags)) {
    return rawTags.map((t) => String(t).trim()).filter(Boolean);
  }
  if (typeof rawTags === 'string') {
    const trimmed = rawTags.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((t) => String(t).trim()).filter(Boolean);
        }
      } catch {
        // Fallback to comma split
      }
    }
    return trimmed
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
};

const parseFaqs = (rawFaqs) => {
  let list = [];
  if (Array.isArray(rawFaqs)) {
    list = rawFaqs;
  } else if (typeof rawFaqs === 'string' && rawFaqs.trim()) {
    try {
      const parsed = JSON.parse(rawFaqs);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = [];
    }
  }
  return list
    .map((f) => ({
      question: String(f?.question || '').trim(),
      answer: String(f?.answer || '').trim(),
    }))
    .filter((f) => f.question && f.answer);
};

const ensureUniqueSlug = async (baseSlug, excludeId = null) => {
  const clean = slugifyProject(baseSlug) || `blog-${Date.now()}`;
  if (mongoose.connection.readyState !== 1) return clean;

  let candidate = clean;
  let counter = 2;
  while (true) {
    const query = excludeId
      ? { slug: candidate, _id: { $ne: excludeId } }
      : { slug: candidate };
    const exists = await Blog.exists(query);
    if (!exists) return candidate;
    candidate = `${clean}-${counter}`;
    counter += 1;
  }
};

const processDualBlogImageUpload = async (req, folder = 'portfolio/blogs') => {
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  if (req.file) {
    const localUrl = `/uploads/${req.file.filename}`;
    let cloudinaryUrl = '';

    try {
      if (
        process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET
      ) {
        const cloudResult = await cloudinary.uploader.upload(req.file.path, {
          folder,
          transformation: [{ width: 1280, height: 720, crop: 'limit', quality: 'auto' }],
        });
        cloudinaryUrl = cloudResult.secure_url;
      }
    } catch (cloudErr) {
      console.warn('[Cloudinary Blog Warning] Cloud upload failed:', cloudErr.message);
    }

    return {
      localImage: localUrl,
      cloudinaryImage: cloudinaryUrl || '',
      coverImage: cloudinaryUrl || localUrl,
    };
  }

  if (req.body.coverImage && typeof req.body.coverImage === 'string') {
    const img = req.body.coverImage.trim();
    if (img) {
      return {
        coverImage: img,
        localImage: req.body.localImage || (img.startsWith('/uploads') ? img : ''),
        cloudinaryImage: req.body.cloudinaryImage || (img.includes('cloudinary') ? img : ''),
      };
    }
  }

  return null;
};

// @desc    Get published blogs (Public)
// @route   GET /api/blogs
// @access  Public
export const getPublishedBlogs = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const blogs = await Blog.find(publishedProjectQuery).sort({
        featured: -1,
        publishedAt: -1,
        createdAt: -1,
      });
      return sendSuccess(res, 200, 'Published blogs fetched successfully', blogs || []);
    }

    const publishedLocal = localBlogsStore.filter((b) => !b.status || b.status === 'Published');
    return sendSuccess(res, 200, 'Published blogs fetched successfully', publishedLocal);
  } catch (error) {
    next(error);
  }
};

// @desc    Get all blogs (Admin)
// @route   GET /api/blogs/admin
// @access  Private (Admin)
export const getAdminBlogs = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const blogs = await Blog.find({}).sort({ createdAt: -1 });
      return sendSuccess(res, 200, 'All blogs fetched successfully', blogs || []);
    }
    return sendSuccess(res, 200, 'All blogs fetched successfully', localBlogsStore);
  } catch (error) {
    next(error);
  }
};

// @desc    Get single published blog by slug or ID
// @route   GET /api/blogs/public/:slugOrId
// @access  Public
export const getPublishedBlogBySlugOrId = async (req, res, next) => {
  try {
    const { slugOrId } = req.params;
    const decoded = decodeURIComponent(slugOrId || '').trim();
    if (!decoded) return sendError(res, 400, 'Blog slug or ID is required');

    if (mongoose.connection.readyState === 1) {
      const orClauses = [{ slug: decoded.toLowerCase() }];
      if (mongoose.Types.ObjectId.isValid(decoded)) {
        orClauses.push({ _id: decoded });
      }

      const blog = await Blog.findOne({
        $and: [publishedProjectQuery, { $or: orClauses }],
      });

      if (!blog) return sendError(res, 404, 'Blog article not found');

      const recentBlogs = await Blog.find({
        $and: [publishedProjectQuery, { _id: { $ne: blog._id } }],
      })
        .sort({ publishedAt: -1, createdAt: -1 })
        .limit(5)
        .select('title slug coverImage cloudinaryImage localImage publishedAt createdAt readTime category');

      return sendSuccess(res, 200, 'Blog fetched successfully', {
        blog,
        recentBlogs: recentBlogs || [],
      });
    }

    const found = localBlogsStore.find(
      (b) => (!b.status || b.status === 'Published') && (b.slug === decoded || String(b._id) === decoded)
    );
    if (!found) return sendError(res, 404, 'Blog article not found');

    return sendSuccess(res, 200, 'Blog fetched successfully', {
      blog: found,
      recentBlogs: localBlogsStore.filter((b) => b._id !== found._id).slice(0, 5),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Increment blog view count
// @route   POST /api/blogs/public/:slugOrId/view
// @access  Public
export const incrementBlogViews = async (req, res, next) => {
  try {
    const { slugOrId } = req.params;
    const decoded = decodeURIComponent(slugOrId || '').trim();

    if (mongoose.connection.readyState === 1 && decoded) {
      const orClauses = [{ slug: decoded.toLowerCase() }];
      if (mongoose.Types.ObjectId.isValid(decoded)) {
        orClauses.push({ _id: decoded });
      }

      const updated = await Blog.findOneAndUpdate(
        { $and: [publishedProjectQuery, { $or: orClauses }] },
        { $inc: { views: 1 } },
        { new: true }
      ).select('views');

      return sendSuccess(res, 200, 'View counted', { views: updated?.views ?? 0 });
    }

    return sendSuccess(res, 200, 'View counted', { views: 1 });
  } catch (error) {
    next(error);
  }
};

// @desc    Upload inline image for blog rich-text editor
// @route   POST /api/blogs/upload-image
// @access  Private (Admin)
export const uploadInlineBlogImage = async (req, res, next) => {
  try {
    if (!req.file) {
      return sendError(res, 400, 'Please select an image file');
    }

    const result = await processDualBlogImageUpload(req, 'portfolio/blogs/inline');
    return sendSuccess(res, 201, 'Blog image uploaded successfully', {
      url: result.coverImage,
      localImage: result.localImage,
      cloudinaryImage: result.cloudinaryImage,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new blog post
// @route   POST /api/blogs
// @access  Private (Admin)
export const createBlog = async (req, res, next) => {
  try {
    const {
      title,
      slug,
      excerpt,
      content,
      category,
      tags,
      authorName,
      authorRole,
      imageAlt,
      readTime,
      faqs,
      metaTitle,
      metaDescription,
      status,
      featured,
      publishedAt,
    } = req.body;

    if (!title || !String(title).trim()) {
      return sendError(res, 400, 'Blog title is required');
    }

    const imageResult = await processDualBlogImageUpload(req);
    const uniqueSlug = await ensureUniqueSlug(slug || title);
    const parsedContent = content || '';
    const parsedExcerpt =
      (excerpt || '').trim() ||
      String(parsedContent).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220);

    const blogData = {
      title: String(title).trim(),
      slug: uniqueSlug,
      excerpt: parsedExcerpt,
      content: parsedContent,
      category: (category || 'Web Development').trim(),
      tags: parseTags(tags),
      authorName: (authorName || 'Shiva Vishwakarma').trim(),
      authorRole: (authorRole || 'MERN Stack Developer').trim(),
      coverImage: imageResult?.coverImage || '',
      localImage: imageResult?.localImage || '',
      cloudinaryImage: imageResult?.cloudinaryImage || '',
      imageAlt: (imageAlt || `${String(title).trim()} cover image`).trim(),
      readTime:
        (readTime || '').trim() && !/^auto$/i.test(String(readTime).trim())
          ? String(readTime).trim()
          : computeReadTime(parsedContent),
      views: 0,
      faqs: parseFaqs(faqs),
      metaTitle: (metaTitle || String(title).trim()).trim(),
      metaDescription: (metaDescription || parsedExcerpt.slice(0, 160)).trim(),
      status: status || 'Published',
      featured: featured === 'true' || featured === true,
      publishedAt: publishedAt ? new Date(publishedAt) : new Date(),
    };

    if (mongoose.connection.readyState === 1) {
      const created = await Blog.create(blogData);
      return sendSuccess(res, 201, 'Blog created successfully', created);
    }

    const fallback = {
      _id: `blog-${Date.now()}`,
      ...blogData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    localBlogsStore = [fallback, ...localBlogsStore];
    return sendSuccess(res, 201, 'Blog created successfully', fallback);
  } catch (error) {
    next(error);
  }
};

// @desc    Update blog post
// @route   PUT /api/blogs/:id
// @access  Private (Admin)
export const updateBlog = async (req, res, next) => {
  try {
    const { id } = req.params;
    const imageResult = await processDualBlogImageUpload(req);

    const updates = { ...req.body };
    if (updates.title) updates.title = String(updates.title).trim();
    if (updates.slug !== undefined || updates.title) {
      updates.slug = await ensureUniqueSlug(updates.slug || updates.title, id);
    }
    if (updates.tags !== undefined) updates.tags = parseTags(updates.tags);
    if (updates.faqs !== undefined) updates.faqs = parseFaqs(updates.faqs);
    if (updates.featured !== undefined) {
      updates.featured = updates.featured === 'true' || updates.featured === true;
    }
    if (updates.readTime !== undefined) {
      const cleanedReadTime = String(updates.readTime || '').trim();
      if (!cleanedReadTime || /^auto$/i.test(cleanedReadTime)) {
        updates.readTime =
          updates.content !== undefined ? computeReadTime(updates.content) : undefined;
        if (updates.readTime === undefined) {
          delete updates.readTime;
        }
      } else {
        updates.readTime = cleanedReadTime;
      }
    }
    if (updates.content !== undefined && !updates.readTime) {
      updates.readTime = computeReadTime(updates.content);
    }
    if (updates.publishedAt) {
      updates.publishedAt = new Date(updates.publishedAt);
    }

    if (imageResult) {
      updates.coverImage = imageResult.coverImage;
      updates.localImage = imageResult.localImage;
      updates.cloudinaryImage = imageResult.cloudinaryImage;
    }

    if (mongoose.connection.readyState === 1) {
      const updated = await Blog.findByIdAndUpdate(id, updates, { new: true });
      if (!updated) return sendError(res, 404, 'Blog not found');
      return sendSuccess(res, 200, 'Blog updated successfully', updated);
    }

    localBlogsStore = localBlogsStore.map((b) =>
      b._id === id ? { ...b, ...updates, updatedAt: new Date().toISOString() } : b
    );
    const found = localBlogsStore.find((b) => b._id === id);
    return sendSuccess(res, 200, 'Blog updated successfully', found);
  } catch (error) {
    next(error);
  }
};

// @desc    Delete blog post
// @route   DELETE /api/blogs/:id
// @access  Private (Admin)
export const deleteBlog = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (mongoose.connection.readyState === 1) {
      const deleted = await Blog.findByIdAndDelete(id);
      if (!deleted) return sendError(res, 404, 'Blog not found');
      return sendSuccess(res, 200, 'Blog deleted successfully');
    }

    localBlogsStore = localBlogsStore.filter((b) => b._id !== id);
    return sendSuccess(res, 200, 'Blog deleted successfully');
  } catch (error) {
    next(error);
  }
};
