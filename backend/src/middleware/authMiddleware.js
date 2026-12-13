
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Role-specific cookie names
const cookieNames = {
  superadmin: "adminToken",
  teacher: "teacherToken",
  student: "studentToken",
};

// Authenticate all available role cookies independently
const protect = async (req, res, next) => {
  try {
    const cookies = req.cookies || {};
    const authenticatedUsers = {};

    for (const [role, cookieName] of Object.entries(cookieNames)) {
      const token = cookies[cookieName];

      if (!token) {
        continue;
      }

      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (decoded.role !== role) {
          continue;
        }

        const user = await User.findById(decoded.id).select("-password");

        if (!user || user.role !== role) {
          continue;
        }

        authenticatedUsers[role] = user;
      } catch (error) {
        // An invalid cookie for one role must not invalidate
        // another role's valid session.
        console.log(`Invalid ${role} authentication cookie.`);
      }
    }

    if (Object.keys(authenticatedUsers).length === 0) {
      return res.status(401).json({
        success: false,
        message: "Not authorized. No valid authentication session found.",
      });
    }

    // Store all authenticated users for roleMiddleware
    req.authenticatedUsers = authenticatedUsers;

    next();
  } catch (error) {
    console.error("Authentication error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Authentication failed.",
    });
  }
};

module.exports = { protect };
