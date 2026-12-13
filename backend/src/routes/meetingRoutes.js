
const express = require("express");
const mongoose = require("mongoose");
const crypto = require("crypto");

const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");

const Meeting = require("../models/Meeting");
const Subject = require("../models/Subject");
const Enrollment = require("../models/Enrollment");

console.log("MEETING ROUTES FILE LOADED");

const router = express.Router();

// Authenticate requests
router.use(protect);

// CREATE MEETING
// POST /api/meetings/teacher
router.post(
  "/teacher",
  authorizeRoles("teacher"),
  async (req, res) => {
    try {
      const { title, description, subjectId, startTime, endTime } = req.body;

      if (!title || !subjectId || !startTime || !endTime) {
        return res.status(400).json({
          message: "Please provide all required meeting details.",
        });
      }

      if (!mongoose.Types.ObjectId.isValid(subjectId)) {
        return res.status(400).json({
          message: "Invalid subject ID.",
        });
      }

      const start = new Date(startTime);
      const end = new Date(endTime);

      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return res.status(400).json({
          message: "Please provide valid meeting dates.",
        });
      }

      if (start <= new Date()) {
        return res.status(400).json({
          message: "Meeting must be scheduled in the future.",
        });
      }

      if (end <= start) {
        return res.status(400).json({
          message: "End time must be after start time.",
        });
      }

      const subject = await Subject.findOne({
        _id: subjectId,
        teacher: req.user._id,
      });

      if (!subject) {
        return res.status(404).json({
          message: "Subject not found or not assigned to you.",
        });
      }

      const meetingLink = `https://meet.jit.si/EduConnect-${crypto.randomUUID()}`;

      const meeting = await Meeting.create({
        title: title.trim(),
        description: description || "",
        subject: subjectId,
        createdBy: req.user._id,
        meetingLink,
        startTime: start,
        endTime: end,
        status: "scheduled",
      });

      const populatedMeeting = await Meeting.findById(meeting._id)
        .populate("subject", "name code")
        .populate("createdBy", "name email");

      return res.status(201).json({
        message: "Meeting scheduled successfully.",
        meeting: populatedMeeting,
      });
    } catch (error) {
      console.error("Create meeting error:", error);

      return res.status(500).json({
        message: "Failed to schedule meeting.",
      });
    }
  }
);

// GET TEACHER MEETINGS
// GET /api/meetings/teacher
router.get(
  "/teacher",
  authorizeRoles("teacher"),
  async (req, res) => {
    try {
      const meetings = await Meeting.find({
        createdBy: req.user._id,
      })
        .populate("subject", "name code")
        .sort({ startTime: 1 });

      return res.status(200).json({ meetings });
    } catch (error) {
      console.error("Get teacher meetings error:", error);

      return res.status(500).json({
        message: "Failed to fetch meetings.",
      });
    }
  }
);

// GET STUDENT MEETINGS
// GET /api/meetings/student
router.get(
  "/student",
  authorizeRoles("student"),
  async (req, res) => {
    try {
      const enrollments = await Enrollment.find({
        student: req.user._id,
        status: "approved",
      }).select("subject");

      const subjectIds = enrollments.map(
        (enrollment) => enrollment.subject
      );

      const meetings = await Meeting.find({
        subject: { $in: subjectIds },
        status: { $ne: "cancelled" },
      })
        .populate("subject", "name code")
        .populate("createdBy", "name email")
        .sort({ startTime: 1 });

      return res.status(200).json({ meetings });
    } catch (error) {
      console.error("Get student meetings error:", error);

      return res.status(500).json({
        message: "Failed to fetch meetings.",
      });
    }
  }
);

// UPDATE MEETING STATUS
// PATCH /api/meetings/:id/status
router.patch(
  "/:id/status",
  authorizeRoles("teacher"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          message: "Invalid meeting ID.",
        });
      }

      const allowedStatuses = ["live", "completed", "cancelled"];

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          message: "Invalid meeting status.",
        });
      }

      const meeting = await Meeting.findOne({
        _id: id,
        createdBy: req.user._id,
      });

      if (!meeting) {
        return res.status(404).json({
          message: "Meeting not found.",
        });
      }

      if (
        meeting.status === "completed" ||
        meeting.status === "cancelled"
      ) {
        return res.status(400).json({
          message: "This meeting can no longer be updated.",
        });
      }

      meeting.status = status;
      await meeting.save();

      return res.status(200).json({
        message: "Meeting status updated successfully.",
        meeting,
      });
    } catch (error) {
      console.error("Update meeting status error:", error);

      return res.status(500).json({
        message: "Failed to update meeting status.",
      });
    }
  }
);

module.exports = router;
