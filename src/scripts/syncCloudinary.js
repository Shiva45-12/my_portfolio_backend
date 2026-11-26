import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import dotenv from 'dotenv';
import { v2 as cloudinary } from 'cloudinary';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('[MongoDB Atlas] Connected successfully');
  const db = mongoose.connection.db;
  const projects = await db.collection('projects').find({}).toArray();

  for (const proj of projects) {
    const filename = (proj.localImage || proj.image || '').split('/').pop();
    const filePath = path.resolve(__dirname, '../../uploads', filename);
    if (fs.existsSync(filePath)) {
      console.log(`Uploading ${filename} for "${proj.title}"...`);
      try {
        const uploadRes = await cloudinary.uploader.upload(filePath, {
          folder: 'portfolio/projects',
          public_id: path.parse(filename).name,
          overwrite: true,
        });
        console.log(`  -> Cloudinary URL: ${uploadRes.secure_url}`);
        await db.collection('projects').updateOne(
          { _id: proj._id },
          { $set: { cloudinaryImage: uploadRes.secure_url } }
        );
      } catch (err) {
        console.error(`  -> Cloudinary upload failed for ${filename}:`, err.message);
      }
    } else {
      console.warn(`File not found: ${filePath}`);
    }
  }

  console.log('Finished uploading all projects to Cloudinary and updating MongoDB Atlas!');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
