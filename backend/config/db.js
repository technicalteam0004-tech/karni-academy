import mongoose from 'mongoose';

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(
      process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/karni_academy',
      {
        maxPoolSize: 20, // Maintain up to 20 socket connections for high concurrency
        minPoolSize: 5,  // Keep at least 5 connections open to eliminate handshake latency
        serverSelectionTimeoutMS: 5000, // Timeout after 5s instead of hanging 30s
        socketTimeoutMS: 45000, // Close sockets after 45 seconds of inactivity
        heartbeatFrequencyMS: 10000, // Regularly check Atlas shard health
      }
    );
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB Connection Error: ${error.message}`);
    process.exit(1);
  }
};

export default connectDB;
