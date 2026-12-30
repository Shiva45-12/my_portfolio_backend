import express from 'express';
import {
  getPublishedBlogs,
  getAdminBlogs,
  getPublishedBlogBySlugOrId,
  incrementBlogViews,
  uploadInlineBlogImage,
  createBlog,
  updateBlog,
  deleteBlog,
} from '../controllers/blogController.js';
import { protect } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.get('/admin', protect, getAdminBlogs);
router.get('/public/:slugOrId', getPublishedBlogBySlugOrId);
router.post('/public/:slugOrId/view', incrementBlogViews);
router.post('/upload-image', protect, upload.single('image'), uploadInlineBlogImage);

router
  .route('/')
  .get(getPublishedBlogs)
  .post(protect, upload.single('coverImage'), createBlog);

router
  .route('/:id')
  .put(protect, upload.single('coverImage'), updateBlog)
  .delete(protect, deleteBlog);

export default router;
