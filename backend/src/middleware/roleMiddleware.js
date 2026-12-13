
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    const authenticatedUsers = req.authenticatedUsers || {};

    // Find an authenticated user whose role is permitted
    const matchedRole = allowedRoles.find(
      (role) => authenticatedUsers[role]
    );

    if (!matchedRole) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to access this resource.",
      });
    }

    const user = authenticatedUsers[matchedRole];

    // Check account status
    if (user.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Account is inactive.",
      });
    }

    // Only students require approval
    if (
      user.role === "student" &&
      user.approvalStatus !== "approved"
    ) {
      return res.status(403).json({
        success: false,
        message: "Account is not approved.",
      });
    }

    // Attach the correct role-specific user
    req.user = user;

    next();
  };
};

module.exports = { authorizeRoles };
