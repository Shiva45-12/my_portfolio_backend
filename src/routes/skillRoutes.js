import express from 'express';
import {
  getSkills,
  createSkill,
  batchAddSkills,
  updateSkill,
  deleteSkill,
} from '../controllers/skillController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/').get(getSkills).post(protect, createSkill);
router.post('/batch', protect, batchAddSkills);
router.route('/:id').put(protect, updateSkill).delete(protect, deleteSkill);

export default router;
