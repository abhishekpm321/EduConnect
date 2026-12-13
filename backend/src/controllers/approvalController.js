
const mongoose = require("mongoose");
const User = require("../models/User");
const { createNotification } = require("../services/notificationService");

// Get all pending student registrations
const getPendingRegistrations = async (req, res) => {
  try {
    const users = await User.find({
      role: "student",
      approvalStatus: "pending"
    })
      .select("-password")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: users.length,
      users
    });

  } catch (error) {
    console.error("Get pending registrations error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while fetching registrations."
    });
  }
};

// Approve a student registration
const approveRegistration = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID."
      });
    }

    const user = await User.findOne({
      _id: id,
      role: "student"
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Student registration not found."
      });
    }

    if (user.approvalStatus !== "pending") {
      return res.status(409).json({
        success: false,
        message: "This registration has already been reviewed."
      });
    }

    user.approvalStatus = "approved";
    await user.save();

    // Send approval notification
    try {
      await createNotification(
        user._id,
        "Registration Approved",
        "Your registration has been approved. You can now log in to EduConnect.",
        "approval"
      );
    } catch (notificationError) {
      console.error(
        "Approval notification failed:",
        notificationError.message
      );
    }

    res.status(200).json({
      success: true,
      message: "Student registration approved successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        approvalStatus: user.approvalStatus
      }
    });

  } catch (error) {
    console.error("Approve registration error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while approving registration."
    });
  }
};

// Reject a student registration
const rejectRegistration = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID."
      });
    }

    const user = await User.findOne({
      _id: id,
      role: "student"
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Student registration not found."
      });
    }

    if (user.approvalStatus !== "pending") {
      return res.status(409).json({
        success: false,
        message: "This registration has already been reviewed."
      });
    }

    user.approvalStatus = "rejected";
    await user.save();

    // Send rejection notification
    try {
      await createNotification(
        user._id,
        "Registration Rejected",
        "Your registration request has been rejected.",
        "approval"
      );
    } catch (notificationError) {
      console.error(
        "Rejection notification failed:",
        notificationError.message
      );
    }

    res.status(200).json({
      success: true,
      message: "Student registration rejected successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        approvalStatus: user.approvalStatus
      }
    });

  } catch (error) {
    console.error("Reject registration error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while rejecting registration."
    });
  }
};

module.exports = {
  getPendingRegistrations,
  approveRegistration,
  rejectRegistration
};
