
const Notification = require("../models/Notification");

// Create a notification for a user
const createNotification = async (
  recipient,
  title,
  message,
  type,
  relatedId = null
) => {
  try {
    const notification = await Notification.create({
      recipient,
      title,
      message,
      type,
      relatedId
    });

    return notification;

  } catch (error) {
    console.error("Notification creation error:", error.message);
    throw error;
  }
};

module.exports = { createNotification };
