const mongoose = require("mongoose");

let cachedPromise = null;

async function connectDB() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!uri) {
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
    return mongoose.connection;
  } catch (err) {
    cachedPromise = null;
    throw err;
  }
}

module.exports = connectDB;