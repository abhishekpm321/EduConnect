
const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");

const syllabusUpload = require("../middleware/syllabusUpload");
const noteUpload = require("../middleware/uploadMiddleware");

// ==========================================
// TEACHER CONTROLLERS
// ==========================================

const {
  getTeacherDashboardStats,
  getTeacherSubjects,
  getTeacherSubjectDetails,
  getTeacherStudents,
  getTeacherProfile,
  updateTeacherProfile,
  changeTeacherPassword,
} = require("../controllers/teacherController");

// ==========================================
// ROADMAP CONTROLLERS
// ==========================================

const {
  uploadSyllabus,
  getTeacherRoadmap,
  updateTeacherRoadmap,
  publishTeacherRoadmap,
} = require("../controllers/roadmapController");

// ==========================================
// NOTES CONTROLLERS
// ==========================================

const {
  uploadNote,
  getTeacherNotes,
  getStudentNotes,
  downloadNote,
  deleteTeacherNote,
} = require("../controllers/noteController");

// ==========================================
// EXAM CONTROLLERS
// ==========================================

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

// ==========================================
// TEACHER RESULTS CONTROLLERS
// ==========================================

const {
  getExamSubmissions,
  evaluateSubmission,
  getExamResults,
  publishExamResults,
} = require("../controllers/teacherResultController");

// ==========================================
// CHAT CONTROLLERS
// ==========================================

const {
  getChatStudents,
  getTeacherConversations,
  createPersonalChat,
  createGroupChat,
  getConversationMessages,
  sendMessage,
  markConversationRead,
} = require("../controllers/chatController");

// ==========================================
// TEACHER DASHBOARD
// ==========================================

router.get(
  "/dashboard-stats",
  protect,
  authorizeRoles("teacher"),
  getTeacherDashboardStats
);

// ==========================================
// TEACHER ASSIGNED SUBJECTS
// ==========================================

router.get(
  "/subjects",
  protect,
  authorizeRoles("teacher"),
  getTeacherSubjects
);

router.get(
  "/subjects/:id",
  protect,
  authorizeRoles("teacher"),
  getTeacherSubjectDetails
);

// ==========================================
// TEACHER STUDENTS
// ==========================================

router.get(
  "/students",
  protect,
  authorizeRoles("teacher"),
  getTeacherStudents
);

// ==========================================
// TEACHER PROFILE & SETTINGS
// ==========================================

router.get(
  "/profile",
  protect,
  authorizeRoles("teacher"),
  getTeacherProfile
);

router.put(
  "/profile",
  protect,
  authorizeRoles("teacher"),
  updateTeacherProfile
);

router.patch(
  "/profile/change-password",
  protect,
  authorizeRoles("teacher"),
  changeTeacherPassword
);

// ==========================================
// TEACHER NOTES & MATERIALS
// ==========================================

router.post(
  "/notes",
  protect,
  authorizeRoles("teacher"),
  noteUpload.single("file"),
  uploadNote
);

router.get(
  "/notes",
  protect,
  authorizeRoles("teacher"),
  getTeacherNotes
);

// SECURE PDF / DOCX VIEW AND DOWNLOAD

router.get(
  "/notes/file/:filename",
  protect,
  authorizeRoles("teacher", "student"),
  downloadNote
);

router.delete(
  "/notes/:id",
  protect,
  authorizeRoles("teacher"),
  deleteTeacherNote
);

// ==========================================
// STUDENT NOTES & MATERIALS
// ==========================================

router.get(
  "/student/notes",
  protect,
  authorizeRoles("student"),
  getStudentNotes
);

// ==========================================
// TEACHER EXAM MANAGEMENT
// ==========================================

router.get(
  "/exams",
  protect,
  authorizeRoles("teacher"),
  getTeacherExams
);

router.post(
  "/exams",
  protect,
  authorizeRoles("teacher"),
  createExam
);

router.get(
  "/exams/:id",
  protect,
  authorizeRoles("teacher"),
  getTeacherExamDetails
);

router.put(
  "/exams/:id",
  protect,
  authorizeRoles("teacher"),
  updateExam
);

router.delete(
  "/exams/:id",
  protect,
  authorizeRoles("teacher"),
  deleteExam
);

router.post(
  "/exams/:id/questions",
  protect,
  authorizeRoles("teacher"),
  addQuestion
);

router.put(
  "/exams/:id/questions/:questionId",
  protect,
  authorizeRoles("teacher"),
  updateQuestion
);

router.delete(
  "/exams/:id/questions/:questionId",
  protect,
  authorizeRoles("teacher"),
  deleteQuestion
);

router.patch(
  "/exams/:id/publish",
  protect,
  authorizeRoles("teacher"),
  publishExam
);

router.patch(
  "/exams/:id/close",
  protect,
  authorizeRoles("teacher"),
  closeExam
);

// ==========================================
// TEACHER RESULTS MANAGEMENT
// ==========================================

// View student submissions for an exam

router.get(
  "/exams/:examId/submissions",
  protect,
  authorizeRoles("teacher"),
  getExamSubmissions
);

// Evaluate a student's submission

router.patch(
  "/exams/:examId/submissions/:submissionId/evaluate",
  protect,
  authorizeRoles("teacher"),
  evaluateSubmission
);

// View exam results

router.get(
  "/exams/:examId/results",
  protect,
  authorizeRoles("teacher"),
  getExamResults
);

// Publish results to students

router.patch(
  "/exams/:examId/results/publish",
  protect,
  authorizeRoles("teacher"),
  publishExamResults
);

// ==========================================
// TEACHER PERSONAL & GROUP CHAT
// ==========================================

router.get(
  "/chat/students",
  protect,
  authorizeRoles("teacher"),
  getChatStudents
);

router.get(
  "/chat/conversations",
  protect,
  authorizeRoles("teacher"),
  getTeacherConversations
);

router.post(
  "/chat/personal",
  protect,
  authorizeRoles("teacher"),
  createPersonalChat
);

router.post(
  "/chat/group",
  protect,
  authorizeRoles("teacher"),
  createGroupChat
);

router.get(
  "/chat/:conversationId/messages",
  protect,
  authorizeRoles("teacher"),
  getConversationMessages
);

router.post(
  "/chat/:conversationId/messages",
  protect,
  authorizeRoles("teacher"),
  sendMessage
);

router.patch(
  "/chat/:conversationId/read",
  protect,
  authorizeRoles("teacher"),
  markConversationRead
);

// ==========================================
// UPLOAD KTU SYLLABUS PDF
// ==========================================

router.post(
  "/subjects/:subjectId/syllabus",
  protect,
  authorizeRoles("teacher"),
  syllabusUpload.single("syllabus"),
  uploadSyllabus
);

// ==========================================
// TEACHER LEARNING ROADMAP
// ==========================================

router.get(
  "/subjects/:subjectId/roadmap",
  protect,
  authorizeRoles("teacher"),
  getTeacherRoadmap
);

router.put(
  "/subjects/:subjectId/roadmap",
  protect,
  authorizeRoles("teacher"),
  updateTeacherRoadmap
);

router.patch(
  "/subjects/:subjectId/roadmap/publish",
  protect,
  authorizeRoles("teacher"),
  publishTeacherRoadmap
);

// ==========================================
// EXPORT ROUTER
// ==========================================

module.exports = router;
