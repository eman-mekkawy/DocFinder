const mongoose = require("mongoose");
const User = require("./models/users/User");

const MONGODB_URI =
  process.env.MONGODB_URI ||
  "mongodb+srv://emanmohammedmekkawy_db_user:DocFinder2026@cluster0.qv4xffn.mongodb.net/docfinder?retryWrites=true&w=majority";

const ADMIN_EMAIL = "admin@docfinder.com";
const ADMIN_PASSWORD = "Admin@2026";
const ADMIN_NAME = "Super Admin";

async function seedAdmin() {
  try {
    console.log("Connecting to MongoDB Atlas...");
    await mongoose.connect(MONGODB_URI);

    const existing = await User.findOne({ email: ADMIN_EMAIL.toLowerCase() }).select("+password");

    if (existing) {
      existing.name = ADMIN_NAME;
      existing.role = "admin";
      existing.isSuperAdmin = true;
      existing.password = ADMIN_PASSWORD;
      await existing.save();
      console.log("Updated existing user to Super Admin:", ADMIN_EMAIL);
    } else {
      await User.create({
        name: ADMIN_NAME,
        email: ADMIN_EMAIL.toLowerCase(),
        password: ADMIN_PASSWORD,
        role: "admin",
        isSuperAdmin: true,
      });
      console.log("Created Super Admin account:", ADMIN_EMAIL);
    }

    console.log("Login Email:", ADMIN_EMAIL);
    console.log("Login Password:", ADMIN_PASSWORD);

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error("ERROR:", err.message);
    process.exit(1);
  }
}

seedAdmin();
