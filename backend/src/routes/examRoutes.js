
const express = require("express");

const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");

const {
  getTeacherExams,
  createExam,
  getTeacherExamDetails,
  updateExam,
  deleteExam,
  addQuestion,
  updateQuestion,
  deleteQuestion,
  publishExam,
  closeExam,
} = require("../controllers/examController");

// All routes require authentication
router.use(protect);

// Only teachers can manage their exams
router.use(authorizeRoles("teacher"));

// Get all exams created by the logged-in teacher
router.get("/", getTeacherExams);

// Create a new exam
router.post("/", createExam);

// Get one exam with its questions
router.get("/:id", getTeacherExamDetails);

// Update a draft exam
router.put("/:id", updateExam);

// Delete a draft exam
router.delete("/:id", deleteExam);

// Add a question
router.post("/:id/questions", addQuestion);

// Update a question
router.put("/:id/questions/:questionId", updateQuestion);

// Delete a question
router.delete("/:id/questions/:questionId", deleteQuestion);

// Publish an exam
router.patch("/:id/publish", publishExam);

// Close an exam
router.patch("/:id/close", closeExam);

module.exports = router;
