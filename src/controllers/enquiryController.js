import Enquiry from '../models/Enquiry.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

export const INITIAL_ENQUIRIES = [
  {
    name: 'Rahul Sharma',
    email: 'rahul.sharma@techvista.in',
    subject: 'E-Commerce Platform Development Inquiry',
    message: 'Hello Shiva, I reviewed your portfolio and was really impressed with your full-stack applications like the E-Commerce Website and CRM Dashboard. We have a client portal project kicking off next month and would love to discuss your rates and availability.',
    status: 'New',
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
  },
  {
    name: 'Priya Singh',
    email: 'priya.singh@laboindia.com',
    subject: 'Senior MERN Developer Role at Labo India',
    message: 'Hi Shiva, We came across your GitHub and portfolio. We currently have an opening for a Senior MERN Developer to work on enterprise diagnostic and management platforms. Please share your phone number and let us know when we can connect.',
    status: 'Read',
    createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000), // 5 hours ago
  },
  {
    name: 'Amit Kumar',
    email: 'amit.kumar.dev@gmail.com',
    subject: 'High-Performance React & Next.js Consultancy',
    message: 'Hey Shiva, Loved your work on the Bharat EV Prime platform! I am looking for a React/Next.js specialist for a 2-week architectural consulting sprint. Looking forward to your response.',
    status: 'Replied',
    createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago
  },
  {
    name: 'Neha Gupta',
    email: 'neha.gupta@fintechcorp.co.in',
    subject: 'Tailwind CSS Dashboards Project',
    message: 'Hi Shiva, We need a frontend specialist to build clean, responsive Tailwind CSS dashboards for our fintech portal. Please let us know your timeline and pricing.',
    status: 'New',
    createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000), // 2 days ago
  },
];

// @desc    Submit new contact enquiry
// @route   POST /api/enquiries
// @access  Public
export const submitEnquiry = async (req, res, next) => {
  try {
    const { name, email, phone, subject, message, source } = req.body;
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPhone = String(phone || '').trim();
    const cleanMessage = String(message || '').trim();

    if (!cleanName || (!cleanEmail && !cleanPhone)) {
      return sendError(res, 400, 'Name and either email or mobile number are required');
    }

    const enquiry = await Enquiry.create({
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      source: String(source || (cleanPhone && !cleanEmail ? 'blog' : 'contact')).trim(),
      subject: (subject || 'Portfolio Inquiry').trim(),
      message: cleanMessage || (cleanPhone ? `Callback request from ${cleanName} (${cleanPhone})` : ''),
      status: 'New',
    });
    return sendSuccess(res, 201, 'Enquiry submitted successfully', enquiry);
  } catch (error) {
    next(error);
  }
};

// @desc    Get all enquiries
// @route   GET /api/enquiries
// @access  Private / Admin
export const getEnquiries = async (req, res, next) => {
  try {
    let enquiries = await Enquiry.find({}).sort({ createdAt: -1 });

    // Auto-seed initial enquiries if database collection is empty
    if (enquiries.length === 0) {
      console.log('[Enquiry Controller] Seeding initial enquiries into MongoDB Atlas...');
      await Enquiry.insertMany(INITIAL_ENQUIRIES);
      enquiries = await Enquiry.find({}).sort({ createdAt: -1 });
    }

    return sendSuccess(res, 200, 'Enquiries fetched successfully', enquiries);
  } catch (error) {
    next(error);
  }
};

// @desc    Update enquiry status
// @route   PUT /api/enquiries/:id
// @access  Private / Admin
export const updateEnquiryStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['New', 'Read', 'Replied'].includes(status)) {
      return sendError(res, 400, 'Status must be one of: New, Read, Replied');
    }

    const enquiry = await Enquiry.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!enquiry) return sendError(res, 404, 'Enquiry not found');
    return sendSuccess(res, 200, 'Enquiry status updated successfully', enquiry);
  } catch (error) {
    next(error);
  }
};

// @desc    Delete enquiry
// @route   DELETE /api/enquiries/:id
// @access  Private / Admin
export const deleteEnquiry = async (req, res, next) => {
  try {
    const enquiry = await Enquiry.findByIdAndDelete(req.params.id);
    if (!enquiry) return sendError(res, 404, 'Enquiry not found');
    return sendSuccess(res, 200, 'Enquiry deleted successfully');
  } catch (error) {
    next(error);
  }
};

// @desc    Seed or reset sample enquiries
// @route   POST /api/enquiries/seed
// @access  Public / Admin
export const seedEnquiries = async (req, res, next) => {
  try {
    await Enquiry.deleteMany({});
    const seeded = await Enquiry.insertMany(INITIAL_ENQUIRIES);
    return sendSuccess(res, 201, 'Enquiries seeded successfully', seeded);
  } catch (error) {
    next(error);
  }
};
