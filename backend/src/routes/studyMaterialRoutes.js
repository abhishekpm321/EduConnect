
const express = require("express");

const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");

const {
  createStudyModule,
  getTeacherStudyModules,
  addStudyVideo,
  updateStudyVideo,
  updateStudyModule,
  deleteStudyVideo,
  deleteStudyModule,
  publishStudyModule,
  getStudentStudyMaterials,
  openStudyVideo,
  updateVideoProgress
} = require("../controllers/studyMaterialController");

// All Study Materials routes require authentication.
router.use(protect);

// ==========================================
// TEACHER ROUTES
// ==========================================

// Create a module for a subject.
router.post(
  "/teacher/subjects/:subjectId/modules",
  authorizeRoles("teacher"),
  createStudyModule
);

// Get teacher's modules for a subject.
router.get(
  "/teacher/subjects/:subjectId/modules",
  authorizeRoles("teacher"),
  getTeacherStudyModules
);

// Add a video to a module.
router.post(
  "/teacher/subjects/:subjectId/modules/:moduleId/videos",
  authorizeRoles("teacher"),
  addStudyVideo
);

// Update an existing video.
router.put(
  "/teacher/subjects/:subjectId/modules/:moduleId/videos/:videoId",
  authorizeRoles("teacher"),
  updateStudyVideo
);

// Update module details.
router.put(
  "/teacher/subjects/:subjectId/modules/:moduleId",
  authorizeRoles("teacher"),
  updateStudyModule
);

// Delete a video.
router.delete(
  "/teacher/subjects/:subjectId/modules/:moduleId/videos/:videoId",
  authorizeRoles("teacher"),
  deleteStudyVideo
);

// Delete a module.
router.delete(
  "/teacher/subjects/:subjectId/modules/:moduleId",
  authorizeRoles("teacher"),
  deleteStudyModule
);

// Publish a module.
router.patch(
  "/teacher/subjects/:subjectId/modules/:moduleId/publish",
  authorizeRoles("teacher"),
  publishStudyModule
);

// ==========================================
// STUDENT ROUTES
// ==========================================

// Get published modules and student progress.
router.get(
  "/student/subjects/:subjectId/modules",
  authorizeRoles("student"),
  getStudentStudyMaterials
);

// Open a video and start its expiry countdown.
router.post(
  "/student/subjects/:subjectId/modules/:moduleId/videos/:videoId/open",
  authorizeRoles("student"),
  openStudyVideo
);

// Update playback progress.
router.patch(
  "/student/subjects/:subjectId/modules/:moduleId/videos/:videoId/progress",
  authorizeRoles("student"),
  updateVideoProgress
);

module.exports = router;
