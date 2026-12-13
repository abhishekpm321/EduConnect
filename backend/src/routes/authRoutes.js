
const express = require("express");

const router = express.Router();

const {
  registerUser,
  loginUser,
  logoutUser,
} = require("../controllers/authController");

// Register student
router.post("/register", registerUser);

// Login user
router.post("/login", loginUser);

// Logout only the requested role's session
router.post("/logout", logoutUser);

module.exports = router;
