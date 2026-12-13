
const express = require("express");

const router = express.Router();

// Import authentication middleware
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");

// Import approval controllers
const {
  getPendingRegistrations,
  approveRegistration,
  rejectRegistration
} = require("../controllers/approvalController");

// Get all pending registrations
router.get(
  "/registrations/pending",
  protect,
  authorizeRoles("superadmin"),
  getPendingRegistrations
);

// Approve a registration
router.patch(
  "/registrations/:id/approve",
  protect,
  authorizeRoles("superadmin"),
  approveRegistration
);

// Reject a registration
router.patch(
  "/registrations/:id/reject",
  protect,
  authorizeRoles("superadmin"),
  rejectRegistration
);

module.exports = router;
