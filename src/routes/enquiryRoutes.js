import express from 'express';
import {
  submitEnquiry,
  getEnquiries,
  updateEnquiryStatus,
  deleteEnquiry,
  seedEnquiries,
} from '../controllers/enquiryController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/').post(submitEnquiry).get(getEnquiries);
router.route('/seed').post(seedEnquiries);
router.route('/:id').put(protect, updateEnquiryStatus).delete(protect, deleteEnquiry);

export default router;
