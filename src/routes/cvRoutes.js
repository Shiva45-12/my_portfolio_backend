import express from 'express';
import {
  getActiveCV,
  getAllCVs,
  uploadCV,
  downloadCV,
  setActiveCV,
  deleteCV,
} from '../controllers/cvController.js';
import { protect } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.get('/', getActiveCV);
router.get('/all', getAllCVs);
router.get('/download', downloadCV);
router.post('/upload', protect, upload.single('cv'), uploadCV);
router.put('/:id/active', protect, setActiveCV);
router.delete('/:id', protect, deleteCV);

export default router;
