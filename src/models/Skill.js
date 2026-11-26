import mongoose from 'mongoose';

const skillSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      default: 'Frontend',
    },
    proficiency: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
      default: 90,
    },
    iconType: {
      type: String,
      default: '',
    },
    color: {
      type: String,
      default: '#3b82f6',
    },
    badgeText: {
      type: String,
      default: '',
    },
    badgeBg: {
      type: String,
      default: '',
    },
    badgeColor: {
      type: String,
      default: '',
    },
    displayOrder: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const Skill = mongoose.model('Skill', skillSchema);
export default Skill;
