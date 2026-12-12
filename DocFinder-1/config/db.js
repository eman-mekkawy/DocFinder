const mongoose = require("mongoose");

let cachedPromise = null;

async function connectDB() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!uri) {
    console.error("MONGODB_URI is missing in environment variables");
    throw new Error("MONGODB_URI is missing in environment variables");
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!cachedPromise) {
    cachedPromise = mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
    });
  }

  try {
    await cachedPromise;
    console.log("Connected to MongoDB");
    return mongoose.connection;
  } catch (err) {
    cachedPromise = null;
    console.error("MongoDB connection error:", err.message);
    throw err;
  }
}

module.exports = connectDB;