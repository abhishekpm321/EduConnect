
const express = require("express");

const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");

// ==========================================
// STUDENT PROFILE CONTROLLERS
// ==========================================

const {
  getStudentProfile,
  updateStudentProfile,
  changeStudentPassword,
} = require("../controllers/studentProfileController");

// ==========================================
// STUDENT CONTROLLERS
// ==========================================

const {
  getStudentRoadmap,
  completeSubtopic,
  completeTopic,
} = require("../controllers/studentController");

// ==========================================
// STUDENT EXAM CONTROLLERS
// ==========================================

const {
  getStudentExams,
  getStudentExamDetails,
} = require("../controllers/studentExamController");

// ==========================================
// STUDENT EXAM ATTEMPT CONTROLLERS
// ==========================================

const {
  startExam,
  saveAnswer,
  submitExam,
} = require("../controllers/studentExamAttemptController");

// ==========================================
// STUDENT RESULT CONTROLLERS
// ==========================================

const {
  getStudentResults,
  getStudentResultDetails,
} = require("../controllers/studentResultController");

// ==========================================
// SUBJECT CONTROLLER
// ==========================================

const {
  getAvailableSubjects,
} = require("../controllers/subjectController");

// ==========================================
// ENROLLMENT CONTROLLERS
// ==========================================

const {
  createStudentEnrollment,
  getStudentEnrollments,
} = require("../controllers/enrollmentController");

// ==========================================
// CHAT CONTROLLERS
// ==========================================

const {
  getStudentChatTeachers,
  getStudentConversations,
  createStudentPersonalChat,
  getConversationMessages,
  sendMessage,
  markConversationRead,
} = require("../controllers/chatController");

// ==========================================
// NOTE CONTROLLERS
// ==========================================

const {
  getStudentNotes,
  downloadNote,
} = require("../controllers/noteController");

// ==========================================
// STUDENT AUTHENTICATION
// ==========================================

router.use(protect);
router.use(authorizeRoles("student"));

// ==========================================
// STUDENT PROFILE
// ==========================================

// Get Student Profile
router.get("/profile", getStudentProfile);

// Update Student Profile
router.put("/profile", updateStudentProfile);

// Change Student Password
router.patch(
  "/profile/change-password",
  changeStudentPassword
);

// ==========================================
// STUDENT COURSES / SUBJECTS
// ==========================================

router.get("/subjects", getAvailableSubjects);

// ==========================================
// STUDENT ENROLLMENTS
// ==========================================

router.post("/enrollments", createStudentEnrollment);

router.get("/enrollments", getStudentEnrollments);

// ==========================================
// STUDENT LEARNING ROADMAP
// ==========================================

router.get(
  "/subjects/:subjectId/roadmap",
  getStudentRoadmap
);

router.patch(
  "/subjects/:subjectId/modules/:moduleId/topics/:topicId/subtopics/:subtopicId/complete",
  completeSubtopic
);

router.patch(
  "/subjects/:subjectId/modules/:moduleId/topics/:topicId/complete",
  completeTopic
);

// ==========================================
// STUDENT LEARNING MATERIALS - NOTES
// ==========================================

router.get("/notes", getStudentNotes);

router.get("/notes/file/:filename", downloadNote);

// ==========================================
// STUDENT EXAM MANAGEMENT
// ==========================================

// Get all published exams
router.get("/exams", getStudentExams);

// Get exam details and questions
router.get("/exams/:examId", getStudentExamDetails);

// Start an exam
router.post("/exams/:examId/start", startExam);

// Save or update an answer
router.put(
  "/exams/:examId/questions/:questionId/answer",
  saveAnswer
);

// Submit an exam
router.post("/exams/:examId/submit", submitExam);

// ==========================================
// STUDENT MY RESULTS
// ==========================================

// Get all published results
router.get("/results", getStudentResults);

// Get one published result with details
router.get("/results/:resultId", getStudentResultDetails);

// ==========================================
// STUDENT CHAT
// ==========================================

router.get("/chat/teachers", getStudentChatTeachers);

router.get("/chat/conversations", getStudentConversations);

router.post("/chat/personal", createStudentPersonalChat);

router.get(
  "/chat/:conversationId/messages",
  getConversationMessages
);

router.post(
  "/chat/:conversationId/messages",
  sendMessage
);

router.patch(
  "/chat/:conversationId/read",
  markConversationRead
);

// ==========================================
// EXPORT ROUTER
// ==========================================

module.exports = router;
