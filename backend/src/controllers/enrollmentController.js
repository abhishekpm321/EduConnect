
const mongoose = require("mongoose");
const Enrollment = require("../models/Enrollment");
const Subject = require("../models/Subject");

// ==========================================
// GET ALL ENROLLMENTS - SUPER ADMIN
// ==========================================

const getAllEnrollments = async (req, res) => {
  try {
    const { status } = req.query;

    const filter = {};

    if (status) {
      if (
        !["pending", "approved", "rejected", "inactive"].includes(status)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid enrollment status.",
        });
      }

      filter.status = status;
    }

    const enrollments = await Enrollment.find(filter)
      .populate("student", "name email")
      .populate("subject", "name code category")
      .populate("reviewedBy", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: enrollments.length,
      enrollments,
    });
  } catch (error) {
    console.error("Get enrollments error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while fetching enrollments.",
    });
  }
};

// ==========================================
// STUDENT: REQUEST SUBJECT ENROLLMENT
// ==========================================

const createStudentEnrollment = async (req, res) => {
  try {
    const { subjectId } = req.body;

    if (!subjectId || !mongoose.isValidObjectId(subjectId)) {
      return res.status(400).json({
        success: false,
        message: "A valid subject ID is required.",
      });
    }

    const subject = await Subject.findOne({
      _id: subjectId,
      status: "active",
    });

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: "Subject not found or currently unavailable.",
      });
    }

    const existingEnrollment = await Enrollment.findOne({
      student: req.user._id,
      subject: subjectId,
    });

    if (existingEnrollment) {
      return res.status(409).json({
        success: false,
        message: `You already have an enrollment request with status: ${existingEnrollment.status}.`,
        enrollment: existingEnrollment,
      });
    }

    const enrollment = await Enrollment.create({
      student: req.user._id,
      subject: subjectId,
      status: "pending",
    });

    const populatedEnrollment = await Enrollment.findById(enrollment._id)
      .populate("student", "name email")
      .populate("subject", "name code category")
      .populate("reviewedBy", "name email");

    res.status(201).json({
      success: true,
      message:
        "Enrollment request submitted successfully. Waiting for Super Admin approval.",
      enrollment: populatedEnrollment,
    });
  } catch (error) {
    console.error("Create student enrollment error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "You have already requested enrollment in this subject.",
      });
    }

    res.status(500).json({
      success: false,
      message: "Server error while submitting enrollment request.",
    });
  }
};

// ==========================================
// STUDENT: GET OWN ENROLLMENTS
// ==========================================

const getStudentEnrollments = async (req, res) => {
  try {
    const enrollments = await Enrollment.find({
      student: req.user._id,
    })
      .populate("subject", "name code category description teacher status")
      .populate("reviewedBy", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: enrollments.length,
      enrollments,
    });
  } catch (error) {
    console.error("Get student enrollments error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while fetching your enrollments.",
    });
  }
};

// ==========================================
// SUPER ADMIN: APPROVE, REJECT, DEACTIVATE,
// AND REACTIVATE ENROLLMENTS
// ==========================================

const updateEnrollmentStatus = async (req, res) => {
  try {
    // Diagnostic log: identifies this exact controller execution.
    console.log("CURRENT ENROLLMENT CONTROLLER EXECUTED", {
      file: __filename,
      id: req.params.id,
      status: req.body.status,
    });

    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid enrollment ID.",
      });
    }

    const allowedStatuses = [
      "approved",
      "rejected",
      "inactive",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message:
          "Status must be approved, rejected, or inactive.",
      });
    }

    const enrollment = await Enrollment.findById(id);

    if (!enrollment) {
      return res.status(404).json({
        success: false,
        message: "Enrollment request not found.",
      });
    }

    // Only approved enrollments can be deactivated.
    if (status === "inactive" && enrollment.status !== "approved") {
      return res.status(400).json({
        success: false,
        message: "Only approved enrollments can be deactivated.",
      });
    }

    // Only inactive enrollments can be reactivated.
    if (status === "approved" && enrollment.status === "inactive") {
      // Reactivation is permitted.
    }

    enrollment.status = status;
    enrollment.reviewedBy = req.user._id;
    enrollment.reviewedAt = new Date();

    await enrollment.save();

    const updatedEnrollment = await Enrollment.findById(id)
      .populate("student", "name email")
      .populate("subject", "name code category")
      .populate("reviewedBy", "name email");

    let message = `Enrollment ${status} successfully.`;

    if (status === "inactive") {
      message = "Student subject enrollment deactivated successfully.";
    } else if (status === "approved") {
      message = "Enrollment approved or reactivated successfully.";
    } else if (status === "rejected") {
      message = "Enrollment rejected successfully.";
    }

    res.status(200).json({
      success: true,
      message,
      enrollment: updatedEnrollment,
    });
  } catch (error) {
    console.error("Update enrollment status error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while updating enrollment.",
    });
  }
};

module.exports = {
  getAllEnrollments,
  createStudentEnrollment,
  getStudentEnrollments,
  updateEnrollmentStatus,
};
