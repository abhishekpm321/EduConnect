
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    // Basic information
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    password: {
      type: String,
      required: true,
      minlength: 6
    },

    phone: {
      type: String,
      trim: true,
      default: ""
    },

    // User role
    role: {
      type: String,
      enum: ["superadmin", "teacher", "student"],
      default: "student"
    },

    // Account status
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active"
    },

    // Admin approval
    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending"
    },

    // Profile picture
    profileImage: {
      type: String,
      default: ""
    }
  },
  {
    timestamps: true
  }
);

const User = mongoose.model("User", userSchema);

module.exports = User;
