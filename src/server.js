import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

import app from './app.js';
import connectDB, { setOnConnected } from './config/db.js';
import User from './models/User.js';

const PORT = process.env.PORT || 5001;

// Seed initial Admin from .env if no users exist
const seedInitialAdmin = async () => {
  try {
    const adminCount = await User.countDocuments();
    if (adminCount === 0) {
      const email = (process.env.ADMIN_EMAIL || 'admin@shiva.com').toLowerCase();
      const password = process.env.ADMIN_PASSWORD || 'adminshiva123';
      const name = process.env.ADMIN_NAME || 'Shiva Vishwakarma';

      await User.create({
        name,
        email,
        password,
        role: 'Admin',
        avatar: '/avatar.png',
        designation: 'Software Developer & Full Stack Specialist',
        phone: '+91 63926 34845',
        location: 'Lucknow, Uttar Pradesh, India',
        website: 'https://shivavishwakarma.dev',
        availability: 'Available for Hire & Freelance',
        bio: 'Passionate Full Stack Developer with 2+ years of experience building modern, scalable web applications with React, Node.js, Express, MongoDB, and Tailwind CSS. Dedicated to clean code, robust architecture, and pixel-perfect user experiences.',
      });
      console.log(`[Seed] Initial Admin user created: ${email}`);
    } else {
      console.log(`[Database] Found ${adminCount} existing admin user(s).`);
    }
  } catch (error) {
    console.error(`[Seed Error] Could not seed admin user: ${error.message}`);
  }
};

// Start Server after connecting to MongoDB
const startServer = async () => {
  const server = app.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`Port ${PORT} is currently in use, attempting port ${Number(PORT) + 1}...`);
      const fallbackServer = app.listen(Number(PORT) + 1, () => {
        console.log(`Server running successfully on port ${Number(PORT) + 1}`);
      });
      fallbackServer.on('error', (fallbackErr) => {
        console.error(`Fallback server error: ${fallbackErr.message}`);
      });
    } else {
      console.error(`Server error: ${err.message}`);
    }
  });

  // Register seed handler for when DB connects
  setOnConnected(async () => {
    await seedInitialAdmin();
  });

  // Connect to DB and seed in background
  connectDB().then(async (conn) => {
    if (conn) {
      await seedInitialAdmin();
    }
  }).catch((err) => {
    console.error(`Database initialization error: ${err.message}`);
  });

  // Handle unhandled promise rejections
  process.on('unhandledRejection', (err) => {
    console.error(`Unhandled Rejection Error: ${err.message}`);
  });
};

startServer();
