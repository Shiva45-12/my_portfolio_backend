import express from 'express';
import {
  getTestimonials,
  createTestimonial,
  updateTestimonial,
  deleteTestimonial,
  seedIndianTestimonials,
} from '../controllers/testimonialController.js';
import { protect } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router
  .route('/')
  .get(getTestimonials)
  .post(protect, upload.single('avatar'), createTestimonial);

router.post('/seed', protect, seedIndianTestimonials);

router
  .route('/:id')
  .put(protect, upload.single('avatar'), updateTestimonial)
  .delete(protect, deleteTestimonial);

export default router;
