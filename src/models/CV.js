import mongoose from 'mongoose';

const cvSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      default: 'Shiva Vishwakarma Resume',
    },
    filename: {
      type: String,
      required: true,
    },
    filepath: {
      type: String,
      required: true,
    },
    fileUrl: {
      type: String,
      default: '',
    },
    cloudinaryUrl: {
      type: String,
      default: '',
    },
    fileSize: {
      type: String,
      default: '',
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    downloadCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

const CV = mongoose.model('CV', cvSchema);
export default CV;
