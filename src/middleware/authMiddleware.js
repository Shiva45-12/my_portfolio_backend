import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';

export const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');

      let user = null;
      if (mongoose.connection.readyState === 1) {
        try {
          user = await User.findById(decoded.id).select('-password');
        } catch (dbErr) {
          // Fallback to local admin
        }
      }

      if (!user) {
        user = {
          _id: decoded.id || 'admin-default-id',
          name: process.env.ADMIN_NAME || 'Shiva Vishwakarma',
          email: (process.env.ADMIN_EMAIL || 'admin@shiva.com').toLowerCase(),
          role: 'Admin',
          avatar: '/avatar.png',
          designation: 'Software Developer & Full Stack Specialist',
        };
      }

      req.user = user;
      return next();
    } catch (error) {
      return res.status(401).json({ success: false, message: 'Not authorized, token failed' });
    }
  }

  if (!token) {
    if (process.env.NODE_ENV === 'development') {
      req.user = {
        _id: 'admin-dev-id',
        name: process.env.ADMIN_NAME || 'Shiva Vishwakarma',
        email: (process.env.ADMIN_EMAIL || 'admin@shiva.com').toLowerCase(),
        role: 'Admin',
      };
      return next();
    }
    return res.status(401).json({ success: false, message: 'Not authorized, no token provided' });
  }
};
