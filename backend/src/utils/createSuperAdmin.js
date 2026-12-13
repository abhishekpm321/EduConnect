
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

const createSuperAdmin = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB connected!");

    // Check whether Super Admin already exists
    const existingAdmin = await User.findOne({
      role: "superadmin"
    });

    if (existingAdmin) {
      console.log("Super Admin already exists.");
      return;
    }

    // Get Super Admin details from environment variables
    const name = process.env.ADMIN_NAME;
    const email = process.env.ADMIN_EMAIL;
    const password = process.env.ADMIN_PASSWORD;

    if (!name || !email || !password) {
      throw new Error("Super Admin environment variables are missing.");
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create Super Admin account
    await User.create({
      name,
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role: "superadmin",
      status: "active",
      approvalStatus: "approved"
    });

    console.log("Super Admin created successfully!");

  } catch (error) {
    console.error("Super Admin creation failed:", error.message);

  } finally {
    // Close MongoDB connection
    await mongoose.disconnect();
    console.log("MongoDB connection closed.");
  }
};

createSuperAdmin();
