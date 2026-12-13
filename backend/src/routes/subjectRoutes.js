
const express = require("express");

const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");

const {
  getAllSubjects,
  createSubject,
  updateSubject,
  deleteSubject,
  updateSubjectStatus
} = require("../controllers/subjectController");

// Get all subjects
router.get(
  "/",
  protect,
  authorizeRoles("superadmin"),
  getAllSubjects
);

// Create a new subject
router.post(
  "/",
  protect,
  authorizeRoles("superadmin"),
  createSubject
);

// Update a subject
router.put(
  "/:id",
  protect,
  authorizeRoles("superadmin"),
  updateSubject
);

// Delete a subject
router.delete(
  "/:id",
  protect,
  authorizeRoles("superadmin"),
  deleteSubject
);

// Activate or deactivate a subject
router.patch(
  "/:id/status",
  protect,
  authorizeRoles("superadmin"),
  updateSubjectStatus
);

module.exports = router;
