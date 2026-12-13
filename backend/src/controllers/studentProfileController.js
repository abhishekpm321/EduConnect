
const User = require("../models/User");
const bcrypt = require("bcryptjs");

// ==========================================
// GET STUDENT PROFILE
// ==========================================

const getStudentProfile = async (req, res) => {
  try {
    const student = await User.findById(req.user._id).select("-password");

    if (!student || student.role !== "student") {
      return res.status(404).json({
        success: false,
        message: "Student profile not found."
      });
    }

    res.status(200).json({
      success: true,
      profile: student
    });
  } catch (error) {
    console.error("Get student profile error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while fetching student profile."
    });
  }
};

// ==========================================
// UPDATE STUDENT PROFILE
// ==========================================

const updateStudentProfile = async (req, res) => {
  try {
    const { name, email, phone } = req.body;

    if (!name || !email) {
      return res.status(400).json({
        success: false,
        message: "Name and email are required."
      });
    }

    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (normalizedName.length < 3) {
      return res.status(400).json({
        success: false,
        message: "Name must contain at least 3 characters."
      });
    }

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

    const student = await User.findById(req.user._id);

    if (!student || student.role !== "student") {
      return res.status(404).json({
        success: false,
        message: "Student profile not found."
      });
    }

    student.name = normalizedName;
    student.email = normalizedEmail;
    student.phone = phone ? phone.trim() : "";

    await student.save();

    res.status(200).json({
      success: true,
      message: "Student profile updated successfully.",
      profile: {
        _id: student._id,
        name: student.name,
        email: student.email,
        phone: student.phone,
        role: student.role
      }
    });
  } catch (error) {
    console.error("Update student profile error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while updating student profile."
    });
  }
};

// ==========================================
// CHANGE STUDENT PASSWORD
// ==========================================

const changeStudentPassword = async (req, res) => {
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

    const student = await User.findById(req.user._id);

    if (!student || student.role !== "student") {
      return res.status(404).json({
        success: false,
        message: "Student profile not found."
      });
    }

    const isPasswordCorrect = await bcrypt.compare(
      currentPassword,
      student.password
    );

    if (!isPasswordCorrect) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect."
      });
    }

    student.password = await bcrypt.hash(newPassword, 10);

    await student.save();

    res.status(200).json({
      success: true,
      message: "Password changed successfully."
    });
  } catch (error) {
    console.error("Change student password error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while changing password."
    });
  }
};

module.exports = {
  getStudentProfile,
  updateStudentProfile,
  changeStudentPassword
};
