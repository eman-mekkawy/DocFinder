require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const clinicRoutes = require("./routes/clinicRoutes");
const clinicManagerRoutes = require("./routes/clinicManagerRoutes");
const doctorRoutes = require("./routes/doctorRoutes");
const doctorReviewRoutes = require("./routes/doctorReviewRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");
const adminRoutes = require("./routes/adminRoutes");
const medicalRecordRoutes = require("./routes/medicalRecordRoutes");

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(express.json({ limit: "5mb" }));

let isConnected = false;

async function ensureDB() {
  if (isConnected || mongoose.connection.readyState === 1) {
    isConnected = true;
    return;
  }
  await connectDB();
  isConnected = true;
}

app.use(async (req, res, next) => {
  try {
    await ensureDB();
  } catch (err) {
    console.error("MongoDB connection error:", err.message);
  }
  next();
});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    message: "DocFinder MVC backend server is running",
    dbConnected: mongoose.connection.readyState === 1,
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/clinics", clinicRoutes);
app.use("/api/clinic-manager", clinicManagerRoutes);
app.use("/api/doctors", doctorRoutes);
app.use("/api/doctors", doctorReviewRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/records", medicalRecordRoutes);

app.use((req, res) => {
  res
    .status(404)
    .json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

app.use((err, req, res, next) => {
  console.error("Unhandled error:", err.message);
  res.status(500).json({ error: "Internal server error" });
});

if (process.env.VERCEL !== "1") {
  ensureDB()
    .then(() => console.log("MongoDB connected successfully"))
    .catch((err) => console.error("MongoDB connection error:", err.message));

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;