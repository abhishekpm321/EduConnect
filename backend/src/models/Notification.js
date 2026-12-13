
const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    // User who receives the notification
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    // Notification title
    title: {
      type: String,
      required: true,
      trim: true
    },

    // Notification message
    message: {
      type: String,
      required: true,
      trim: true
    },

    // Notification category
    type: {
      type: String,
      enum: [
        "approval",
        "enrollment",
        "note",
        "exam",
        "meeting",
        "message",
        "system"
      ],
      required: true
    },

    // Related document ID (optional)
    relatedId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    },

    // Notification read status
    isRead: {
      type: Boolean,
      default: false
    },

    readAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Retrieve a user's latest notifications efficiently
notificationSchema.index({ recipient: 1, createdAt: -1 });

const Notification = mongoose.model(
  "Notification",
  notificationSchema
);

module.exports = Notification;
