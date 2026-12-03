import mongoose from 'mongoose';

// Connects to MongoDB using the address stored in .env
async function connectDB() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected');
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    process.exit(1); // stop the server, it cannot work without a database
  }
}

export default connectDB;