
const mongoose = require("mongoose");

const videoProgressSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subject",
      required: true
    },

    studyModule: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudyModule",
      required: true
    },

    videoId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },

    // Set when the student first opens the video.
    startedAt: {
      type: Date,
      default: null
    },

    // Expiry deadline calculated from startedAt.
    expiresAt: {
      type: Date,
      default: null
    },

    watchedSeconds: {
      type: Number,
      default: 0,
      min: 0
    },

    lastPositionSeconds: {
      type: Number,
      default: 0,
      min: 0
    },

    requiredWatchPercentage: {
      type: Number,
      default: 90,
      min: 1,
      max: 100
    },

    completionPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },

    isCompleted: {
      type: Boolean,
      default: false
    },

    isExpired: {
      type: Boolean,
      default: false
    },

    completedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// One progress record per student per video.
videoProgressSchema.index(
  {
    student: 1,
    videoId: 1
  },
  {
    unique: true
  }
);

module.exports = mongoose.model(
  "VideoProgress",
  videoProgressSchema
);
