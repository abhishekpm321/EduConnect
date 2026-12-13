
const express = require("express");

const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");

const {
  getAllEnrollments,
  createStudentEnrollment,
  getStudentEnrollments,
  updateEnrollmentStatus
} = require("../controllers/enrollmentController");

// All enrollment routes require authentication
router.use(protect);

// ==========================================
// STUDENT ENROLLMENT ROUTES
// ==========================================

// Submit enrollment request
router.post(
  "/",
  authorizeRoles("student"),
  createStudentEnrollment
);

// Get logged-in student's enrollments
router.get(
  "/my-enrollments",
  authorizeRoles("student"),
  getStudentEnrollments
);

// ==========================================
// SUPER ADMIN ENROLLMENT ROUTES
// ==========================================

// Get all enrollment requests
router.get(
  "/",
  authorizeRoles("superadmin"),
  getAllEnrollments
);

// Approve, reject, deactivate or reactivate enrollment
router.patch(
  "/:id/status",
  authorizeRoles("superadmin"),
  (req, res, next) => {
    console.log("-----------------------------------");
    console.log("ENROLLMENT STATUS ROUTE HIT");
    console.log("Enrollment ID:", req.params.id);
    console.log("Requested status:", req.body.status);
    console.log("-----------------------------------");

    next();
  },
  updateEnrollmentStatus
);

module.exports = router;
