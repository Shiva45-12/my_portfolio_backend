import Skill from '../models/Skill.js';
import Project from '../models/Project.js';
import Blog from '../models/Blog.js';
import Testimonial from '../models/Testimonial.js';
import Enquiry from '../models/Enquiry.js';
import CV from '../models/CV.js';
import { sendSuccess } from '../utils/apiResponse.js';

// @desc    Get aggregated dashboard stats and recent activity
// @route   GET /api/dashboard/stats
// @access  Public / Admin
export const getDashboardStats = async (req, res, next) => {
  try {
    const [
      totalSkills,
      totalProjects,
      totalBlogs,
      totalTestimonials,
      totalEnquiries,
      newEnquiries,
      totalCVs,
      activeCV,
      recentEnquiries,
      recentProjects,
    ] = await Promise.all([
      Skill.countDocuments(),
      Project.countDocuments(),
      Blog.countDocuments(),
      Testimonial.countDocuments(),
      Enquiry.countDocuments(),
      Enquiry.countDocuments({ status: 'New' }),
      CV.countDocuments(),
      CV.findOne({ isActive: true }).select('filename fileSize downloadCount uploadedAt'),
      Enquiry.find({}).sort({ createdAt: -1 }).limit(5),
      Project.find({}).sort({ createdAt: -1 }).limit(4).select('title category liveUrl status localImage cloudinaryImage'),
    ]);

    return sendSuccess(res, 200, 'Dashboard statistics fetched successfully', {
      counts: {
        skills: totalSkills,
        projects: totalProjects,
        blogs: totalBlogs,
        testimonials: totalTestimonials,
        enquiries: totalEnquiries,
        newEnquiries,
        cvFiles: totalCVs || (activeCV ? 1 : 0),
      },
      activeCV,
      recentEnquiries: recentEnquiries || [],
      recentProjects: recentProjects || [],
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
};
