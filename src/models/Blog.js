import mongoose from 'mongoose';
import { slugifyProject } from '../utils/projectSeo.js';

const faqSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const blogSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      index: true,
    },
    excerpt: {
      type: String,
      default: '',
      trim: true,
    },
    content: {
      type: String,
      default: '',
    },
    category: {
      type: String,
      default: 'Web Development',
      trim: true,
    },
    tags: [
      {
        type: String,
        trim: true,
      },
    ],
    authorName: {
      type: String,
      default: 'Shiva Vishwakarma',
      trim: true,
    },
    authorRole: {
      type: String,
      default: 'MERN Stack Developer',
      trim: true,
    },
    coverImage: {
      type: String,
      default: '',
    },
    localImage: {
      type: String,
      default: '',
    },
    cloudinaryImage: {
      type: String,
      default: '',
    },
    imageAlt: {
      type: String,
      default: '',
      trim: true,
    },
    readTime: {
      type: String,
      default: '3 min read',
      trim: true,
    },
    views: {
      type: Number,
      default: 0,
      min: 0,
    },
    faqs: [faqSchema],
    metaTitle: {
      type: String,
      default: '',
      trim: true,
    },
    metaDescription: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: ['Published', 'Draft', 'Archived'],
      default: 'Published',
    },
    featured: {
      type: Boolean,
      default: false,
    },
    publishedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

const estimateReadTime = (htmlContent) => {
  const plain = String(htmlContent || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (!plain) return '3 min read';
  const words = plain.split(' ').length;
  const minutes = Math.max(1, Math.ceil(words / 200));
  return `${minutes} min read`;
};

blogSchema.pre('save', function (next) {
  if (!this.slug) {
    this.slug = slugifyProject(this.title) || `blog-${Date.now()}`;
  } else {
    this.slug = slugifyProject(this.slug) || slugifyProject(this.title);
  }
  if (!this.metaTitle) this.metaTitle = this.title || '';
  if (!this.metaDescription) this.metaDescription = this.excerpt || '';
  if (!this.imageAlt) this.imageAlt = `${this.title || 'Blog'} cover image`;
  if (!this.readTime) this.readTime = estimateReadTime(this.content);
  next();
});

const Blog = mongoose.model('Blog', blogSchema);
export default Blog;
