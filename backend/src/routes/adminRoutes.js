
const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");

const {
  createTeacher,
  getAllUsers,
  getDashboardStats,
  getTeacherManagementStats,
  updateUserStatus,
  getAdminReports
} = require("../controllers/adminController");

// Create teacher account
router.post(
  "/teachers",
  protect,
  authorizeRoles("superadmin"),
  createTeacher
);

// Get all users
router.get(
  "/users",
  protect,
  authorizeRoles("superadmin"),
  getAllUsers
);

// Get dashboard statistics
router.get(
  "/dashboard-stats",
  protect,
  authorizeRoles("superadmin"),
  getDashboardStats
);

// Get Teacher Management statistics
router.get(
  "/teacher-management",
  protect,
  authorizeRoles("superadmin"),
  getTeacherManagementStats
);

// Activate or deactivate users
router.patch(
  "/users/:id/status",
  protect,
  authorizeRoles("superadmin"),
  updateUserStatus
);

// Get detailed admin reports
router.get(
  "/reports",
  protect,
  authorizeRoles("superadmin"),
  getAdminReports
);

module.exports = router;
