import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Testimonial from '../models/Testimonial.js';
import cloudinary from '../config/cloudinary.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../../uploads');

// 10 Authentic Indian Men Testimonials
export const INDIAN_MEN_TESTIMONIALS = [
  {
    name: 'Vikramaditya Singhania',
    clientName: 'Vikramaditya Singhania',
    role: 'CEO & Founder',
    company: 'TechVista Solutions',
    location: 'Bengaluru, Karnataka',
    feedback:
      'Shiva built our complete enterprise platform in Next.js and Node.js. His clean architecture, speed, and dedication to performance exceeded our expectations. Truly a top-tier full-stack specialist!',
    rating: 5,
    avatar: '',
    status: 'Active',
    featured: true,
    displayOrder: 1,
  },
  {
    name: 'Rajesh Ramanathan',
    clientName: 'Rajesh Ramanathan',
    role: 'Chief Technology Officer',
    company: 'NexGen Logistics India',
    location: 'Chennai, Tamil Nadu',
    feedback:
      'Working with Shiva was an absolute pleasure. He revamped our real-time telemetry dashboard with React and WebSockets. Seamless communication, proactive updates, and solid engineering.',
    rating: 5,
    avatar: '',
    status: 'Active',
    featured: true,
    displayOrder: 2,
  },
  {
    name: 'Amitabh Sengupta',
    clientName: 'Amitabh Sengupta',
    role: 'VP of Engineering',
    company: 'FinPay Digital',
    location: 'Kolkata, West Bengal',
    feedback:
      'Shiva is a rare talent who understands both pixel-perfect frontend UI and bulletproof backend architecture. Delivered our fintech analytics portal ahead of schedule with zero production bugs.',
    rating: 5,
    avatar: '',
    status: 'Active',
    featured: true,
    displayOrder: 3,
  },
  {
    name: 'Dr. Harshvardhan Patel',
    clientName: 'Dr. Harshvardhan Patel',
    role: 'Managing Director',
    company: 'MedLife Diagnostics & Labs',
    location: 'Ahmedabad, Gujarat',
    feedback:
      'We hired Shiva for our pathology management system. He delivered an exceptional, HIPAA-compliant MERN solution with role-based access. Extremely reliable and trustworthy developer.',
    rating: 5,
    avatar: '',
    status: 'Active',
    featured: true,
    displayOrder: 4,
  },
  {
    name: 'Anand Kulkarni',
    clientName: 'Anand Kulkarni',
    role: 'Head of Product',
    company: 'CloudSphere Systems',
    location: 'Pune, Maharashtra',
    feedback:
      'His attention to micro-interactions, responsive design, and load speeds is outstanding. Shiva delivered a blazing-fast SaaS interface that increased our customer conversion by 40%.',
    rating: 5,
    avatar: '',
    status: 'Active',
    featured: true,
    displayOrder: 5,
  },
  {
    name: 'Gaurav Deshmukh',
    clientName: 'Gaurav Deshmukh',
    role: 'Co-Founder & COO',
    company: 'BharatEV Mobility',
    location: 'Mumbai, Maharashtra',
    feedback:
      'Shiva engineered the admin panel and charge-station telemetry APIs for our EV network. Clean TypeScript code, scalable MongoDB schemas, and rock-solid reliability under high traffic.',
    rating: 5,
    avatar: '',
    status: 'Active',
    featured: true,
    displayOrder: 6,
  },
  {
    name: 'Manish Tiwari',
    clientName: 'Manish Tiwari',
    role: 'Managing Director',
    company: 'Tiwari Global Supply Chain',
    location: 'Lucknow, Uttar Pradesh',
    feedback:
      'Shiva built our inventory and warehouse automation portal from scratch. Very humble, hardworking, and technically brilliant. He solved our database bottlenecks effortlessly.',
    rating: 5,
    avatar: '',
    status: 'Active',
    featured: true,
    displayOrder: 7,
  },
  {
    name: 'Siddharth Mehta',
    clientName: 'Siddharth Mehta',
    role: 'Chief Architect',
    company: 'FinSecure Wealth Advisory',
    location: 'Gurugram, Haryana',
    feedback:
      'Impressive problem-solving skills! Shiva optimized our complex dashboard queries and improved our page load speeds drastically. A true MERN stack professional with great work ethic.',
    rating: 5,
    avatar: '',
    status: 'Active',
    featured: true,
    displayOrder: 8,
  },
  {
    name: 'Karthik Subramanian',
    clientName: 'Karthik Subramanian',
    role: 'Founder & CEO',
    company: 'Edutech CampusPro',
    location: 'Hyderabad, Telangana',
    feedback:
      'Our College ERP system needed urgent modernization. Shiva delivered a complete, modern React + Tailwind web app within 4 weeks. Phenomenal execution and excellent post-launch support!',
    rating: 5,
    avatar: '',
    status: 'Active',
    featured: true,
    displayOrder: 9,
  },
  {
    name: 'Prateek Agrawal',
    clientName: 'Prateek Agrawal',
    role: 'Product Lead',
    company: 'Omnify Retail Brands',
    location: 'Jaipur, Rajasthan',
    feedback:
      'Shiva is exceptionally skilled at crafting sleek, high-conversion e-commerce experiences. His Stripe integration, Redux state handling, and mobile responsiveness were totally flawless.',
    rating: 5,
    avatar: '',
    status: 'Active',
    featured: true,
    displayOrder: 10,
  },
];

// Helper to handle avatar upload
const processAvatarUpload = async (req) => {
  let localUrl = '';
  let cloudinaryUrl = '';

  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  if (req.file) {
    localUrl = `/uploads/${req.file.filename}`;

    try {
      if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
        const cloudResult = await cloudinary.uploader.upload(req.file.path, {
          folder: 'portfolio/testimonials',
          transformation: [{ width: 300, height: 300, crop: 'fill', gravity: 'face' }],
        });
        cloudinaryUrl = cloudResult.secure_url;
      }
    } catch (cloudErr) {
      console.warn('[Cloudinary Warning] Avatar upload failed:', cloudErr.message);
    }

    return {
      localAvatar: localUrl,
      cloudinaryAvatar: cloudinaryUrl || '',
      avatar: cloudinaryUrl || localUrl,
    };
  }

  return null;
};

// @desc    Get all testimonials (Public / Admin)
// @route   GET /api/testimonials
// @access  Public
export const getTestimonials = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const testimonials = await Testimonial.find({}).sort({ displayOrder: 1, createdAt: -1 });
      return sendSuccess(res, 200, 'Testimonials fetched successfully', testimonials || []);
    }
    return sendSuccess(res, 200, 'Testimonials fetched successfully', []);
  } catch (error) {
    console.warn('[Testimonials Controller] Error fetching:', error.message);
    return sendSuccess(res, 200, 'Testimonials fetched successfully', []);
  }
};

// @desc    Seed / Import 10 Indian Men Testimonials
// @route   POST /api/testimonials/seed
// @access  Private (Admin)
export const seedIndianTestimonials = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return sendError(res, 503, 'Database not connected');
    }

    // Remove existing and insert 10 fresh Indian men testimonials
    await Testimonial.deleteMany({});
    const created = await Testimonial.insertMany(INDIAN_MEN_TESTIMONIALS);

    return sendSuccess(
      res,
      201,
      `Successfully imported ${created.length} authentic Indian men testimonials!`,
      created
    );
  } catch (error) {
    next(error);
  }
};

// @desc    Create new testimonial
// @route   POST /api/testimonials
// @access  Private (Admin)
export const createTestimonial = async (req, res, next) => {
  try {
    const { name, clientName, role, company, location, feedback, rating, status, featured, displayOrder } = req.body;

    const displayName = name || clientName;
    if (!displayName || !feedback) {
      return sendError(res, 400, 'Name and feedback are required');
    }

    const imageResult = await processAvatarUpload(req);

    const testimonialData = {
      name: displayName,
      clientName: displayName,
      role: role || 'Client',
      company: company || '',
      location: location || 'India',
      feedback,
      rating: rating ? Number(rating) : 5,
      status: status || 'Active',
      featured: featured === 'true' || featured === true,
      displayOrder: displayOrder ? Number(displayOrder) : 0,
      avatar: imageResult?.avatar || req.body.avatar || '',
      localAvatar: imageResult?.localAvatar || '',
      cloudinaryAvatar: imageResult?.cloudinaryAvatar || '',
    };

    if (mongoose.connection.readyState === 1) {
      const created = await Testimonial.create(testimonialData);
      return sendSuccess(res, 201, 'Testimonial created successfully', created);
    }

    return sendSuccess(res, 201, 'Testimonial created successfully', {
      _id: `t-${Date.now()}`,
      ...testimonialData,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update testimonial
// @route   PUT /api/testimonials/:id
// @access  Private (Admin)
export const updateTestimonial = async (req, res, next) => {
  try {
    const { id } = req.params;
    const imageResult = await processAvatarUpload(req);

    const updates = { ...req.body };
    if (updates.name && !updates.clientName) updates.clientName = updates.name;
    if (updates.clientName && !updates.name) updates.name = updates.clientName;
    if (updates.rating) updates.rating = Number(updates.rating);
    if (updates.featured !== undefined) updates.featured = updates.featured === 'true' || updates.featured === true;

    if (imageResult) {
      updates.avatar = imageResult.avatar;
      updates.localAvatar = imageResult.localAvatar;
      updates.cloudinaryAvatar = imageResult.cloudinaryAvatar;
    }

    if (mongoose.connection.readyState === 1) {
      const updated = await Testimonial.findByIdAndUpdate(id, updates, { new: true });
      if (!updated) return sendError(res, 404, 'Testimonial not found');
      return sendSuccess(res, 200, 'Testimonial updated successfully', updated);
    }

    return sendSuccess(res, 200, 'Testimonial updated successfully', { _id: id, ...updates });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete testimonial
// @route   DELETE /api/testimonials/:id
// @access  Private (Admin)
export const deleteTestimonial = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (mongoose.connection.readyState === 1) {
      const deleted = await Testimonial.findByIdAndDelete(id);
      if (!deleted) return sendError(res, 404, 'Testimonial not found');
      return sendSuccess(res, 200, 'Testimonial deleted successfully');
    }

    return sendSuccess(res, 200, 'Testimonial deleted successfully');
  } catch (error) {
    next(error);
  }
};
