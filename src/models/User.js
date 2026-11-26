import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      default: 'Shiva Vishwakarma',
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      default: 'Admin',
    },
    // Primary Avatar (Cloudinary URL or Local Fallback)
    avatar: {
      type: String,
      default: '/avatar.png',
    },
    // Local uploads directory storage path
    localAvatar: {
      type: String,
      default: '/avatar.png',
    },
    // Cloudinary cloud storage URL
    cloudinaryAvatar: {
      type: String,
      default: '',
    },
    designation: {
      type: String,
      default: 'Software Developer & Full Stack Specialist',
    },
    phone: {
      type: String,
      default: '+91 63926 34845',
    },
    location: {
      type: String,
      default: 'Lucknow, Uttar Pradesh, India',
    },
    website: {
      type: String,
      default: 'https://shivavishwakarma.dev',
    },
    availability: {
      type: String,
      default: 'Available for Hire & Freelance',
    },
    bio: {
      type: String,
      default:
        'Passionate Full Stack Developer with 2+ years of experience building modern, scalable web applications with React, Node.js, Express, MongoDB, and Tailwind CSS. Dedicated to clean code, robust architecture, and pixel-perfect user experiences.',
    },
    // Dynamic Social Profiles
    socialLinks: {
      github: {
        type: String,
        default: 'https://github.com/Shiva45-12',
      },
      linkedin: {
        type: String,
        default: 'https://linkedin.com/in/shiva-vishwakarma',
      },
      twitter: {
        type: String,
        default: 'https://x.com/shiva_dev',
      },
      instagram: {
        type: String,
        default: 'https://instagram.com/shiva_vishwakarma',
      },
      youtube: {
        type: String,
        default: 'https://youtube.com/@shiva_tech',
      },
    },
  },
  { timestamps: true }
);

// Encrypt password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Compare password method
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model('User', userSchema);
export default User;
