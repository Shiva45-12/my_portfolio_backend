import mongoose from 'mongoose';
import { slugifyProject } from '../utils/projectSeo.js';

const projectSchema = new mongoose.Schema(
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
      index: true,
    },
    name: {
      type: String,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    overview: {
      type: String,
      default: '',
    },
    problem: {
      type: String,
      default: '',
    },
    solution: {
      type: String,
      default: '',
    },
    features: [
      {
        type: String,
      },
    ],
    role: {
      type: String,
      default: '',
    },
    challenges: {
      type: String,
      default: '',
    },
    galleryImages: [
      {
        type: String,
      },
    ],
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
    imageAlt: {
      type: String,
      default: '',
      trim: true,
    },
    category: {
      type: String,
      default: 'Full Stack',
    },
    technologies: [
      {
        type: String,
      },
    ],
    tech: {
      type: String,
      default: '',
    },
    image: {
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
    liveUrl: {
      type: String,
      default: '',
    },
    link: {
      type: String,
      default: '',
    },
    url: {
      type: String,
      default: '',
    },
    githubUrl: {
      type: String,
      default: '',
    },
    domain: {
      type: String,
      default: '',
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
    displayOrder: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

// Pre-save middleware to keep title/name, link/liveUrl, and tech/technologies in sync
projectSchema.pre('save', function (next) {
  if (this.title && !this.name) this.name = this.title;
  if (this.name && !this.title) this.title = this.name;
  if (!this.slug) this.slug = slugifyProject(this.title || this.name);
  if (!this.metaTitle) this.metaTitle = this.title || this.name || '';
  if (!this.metaDescription) this.metaDescription = this.description || '';
  if (!this.imageAlt) this.imageAlt = `${this.title || this.name || 'Project'} project preview`;

  if (this.liveUrl && !this.link) this.link = this.liveUrl;
  if (this.link && !this.liveUrl) this.liveUrl = this.link;
  if (this.liveUrl && !this.url) this.url = this.liveUrl;
  if (this.url && !this.link) this.link = this.url;
  if (this.url && !this.liveUrl) this.liveUrl = this.url;

  if (this.tech && (!this.technologies || this.technologies.length === 0)) {
    this.technologies = this.tech.split(',').map((t) => t.trim()).filter(Boolean);
  } else if (this.technologies && this.technologies.length > 0 && !this.tech) {
    this.tech = this.technologies.join(', ');
  }

  if (this.link && !this.domain) {
    try {
      this.domain = new URL(this.link).hostname;
    } catch {
      this.domain = this.link;
    }
  }

  next();
});

const Project = mongoose.model('Project', projectSchema);
export default Project;
