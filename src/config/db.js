import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

// Disable query buffering globally so operations fail immediately or fallback instead of hanging for 10s
mongoose.set('bufferCommands', false);

let onConnectedCallback = null;
export const setOnConnected = (cb) => {
  onConnectedCallback = cb;
};

const connectDB = async () => {
  const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/shiva_portfolio';

  const tryConnect = async () => {
    try {
      const conn = await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 5000,
      });
      console.log(`[MongoDB] Atlas Connected successfully: ${conn.connection.host}`);
      if (onConnectedCallback) {
        try {
          await onConnectedCallback(conn);
        } catch (seedErr) {
          console.warn('[Seed Warning]', seedErr.message);
        }
      }
      return conn;
    } catch (error) {
      console.warn(`[MongoDB Warning] Could not connect to Atlas: ${error.message}`);
      return null;
    }
  };

  const conn = await tryConnect();
  if (conn) return conn;

  // Background retry loop every 5 seconds until connected
  const interval = setInterval(async () => {
    if (mongoose.connection.readyState === 1) {
      clearInterval(interval);
      return;
    }
    const retryConn = await tryConnect();
    if (retryConn) {
      clearInterval(interval);
    }
  }, 5000);

  return null;
};

export default connectDB;
