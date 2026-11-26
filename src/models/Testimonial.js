import mongoose from 'mongoose';

const testimonialSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
    },
    clientName: {
      type: String,
      trim: true,
    },
    role: {
      type: String,
      default: 'Client',
    },
    company: {
      type: String,
      default: '',
    },
    location: {
      type: String,
      default: 'India',
    },
    feedback: {
      type: String,
      required: true,
    },
    rating: {
      type: Number,
      default: 5,
      min: 1,
      max: 5,
    },
    avatar: {
      type: String,
      default: '',
    },
    localAvatar: {
      type: String,
      default: '',
    },
    cloudinaryAvatar: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      default: 'Active',
    },
    featured: {
      type: Boolean,
      default: true,
    },
    displayOrder: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

testimonialSchema.pre('save', function (next) {
  if (!this.name && this.clientName) this.name = this.clientName;
  if (!this.clientName && this.name) this.clientName = this.name;
  next();
});

const Testimonial = mongoose.model('Testimonial', testimonialSchema);
export default Testimonial;
