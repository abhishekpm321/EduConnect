
const User = require("../models/User");
const bcrypt = require("bcryptjs");

// Get Super Admin profile
const getAdminProfile = async (req, res) => {
  try {
    const admin = await User.findById(req.user._id)
      .select("-password");

    if (!admin || admin.role !== "superadmin") {
      return res.status(404).json({
        success: false,
        message: "Admin profile not found."
      });
    }

    res.status(200).json({
      success: true,
      profile: admin
    });

  } catch (error) {
    console.error("Get admin profile error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while fetching admin profile."
    });
  }
};

// Update Super Admin profile
const updateAdminProfile = async (req, res) => {
  try {
    const { name, email, phone } = req.body;

    if (!name || !email) {
      return res.status(400).json({
        success: false,
        message: "Name and email are required."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
      _id: { $ne: req.user._id }
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered."
      });
    }

    const admin = await User.findById(req.user._id);

    if (!admin || admin.role !== "superadmin") {
      return res.status(404).json({
        success: false,
        message: "Admin profile not found."
      });
    }

    admin.name = name.trim();
    admin.email = normalizedEmail;
    admin.phone = phone ? phone.trim() : "";

    await admin.save();

    res.status(200).json({
      success: true,
      message: "Admin profile updated successfully.",
      profile: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        phone: admin.phone,
        role: admin.role
      }
    });

  } catch (error) {
    console.error("Update admin profile error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while updating admin profile."
    });
  }
};

// Change Super Admin password
const changeAdminPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required."
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must contain at least 6 characters."
      });
    }

    const admin = await User.findById(req.user._id);

    if (!admin || admin.role !== "superadmin") {
      return res.status(404).json({
        success: false,
        message: "Admin profile not found."
      });
    }

    // Verify current password
    const isPasswordCorrect = await bcrypt.compare(
      currentPassword,
      admin.password
    );

    if (!isPasswordCorrect) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect."
      });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    admin.password = hashedPassword;

    await admin.save();

    res.status(200).json({
      success: true,
      message: "Password changed successfully."
    });

  } catch (error) {
    console.error("Change admin password error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while changing password."
    });
  }
};

module.exports = {
  getAdminProfile,
  updateAdminProfile,
  changeAdminPassword
};
