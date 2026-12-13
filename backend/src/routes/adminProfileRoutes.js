
const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");

const {
  getAdminProfile,
  updateAdminProfile,
  changeAdminPassword
} = require("../controllers/adminProfileController");

// Get Super Admin profile
router.get(
  "/",
  protect,
  authorizeRoles("superadmin"),
  getAdminProfile
);

// Update Super Admin profile
router.put(
  "/",
  protect,
  authorizeRoles("superadmin"),
  updateAdminProfile
);

// Change Super Admin password
router.patch(
  "/change-password",
  protect,
  authorizeRoles("superadmin"),
  changeAdminPassword
);

module.exports = router;
