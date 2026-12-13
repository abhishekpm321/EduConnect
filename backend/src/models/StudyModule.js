
const mongoose = require("mongoose");

// ==========================================
// VIDEO SCHEMA
// ==========================================

const videoSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      trim: true,
      default: ""
    },

    videoUrl: {
      type: String,
      required: true,
      trim: true
    },

    durationSeconds: {
      type: Number,
      required: true,
      min: 1
    },

    requiredWatchPercentage: {
      type: Number,
      default: 90,
      min: 1,
      max: 100
    },

    expiryHours: {
      type: Number,
      default: 48,
      min: 1
    },

    order: {
      type: Number,
      default: 1
    }
  },
  {
    timestamps: true
  }
);

// ==========================================
// STUDY MODULE SCHEMA
// ==========================================

const studyModuleSchema = new mongoose.Schema(
  {
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subject",
      required: true
    },

    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    moduleNumber: {
      type: Number,
      required: true,
      min: 1
    },

    title: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      trim: true,
      default: ""
    },

    videos: {
      type: [videoSchema],
      default: []
    },

    order: {
      type: Number,
      default: 1
    },

    status: {
      type: String,
      enum: ["draft", "published"],
      default: "draft"
    }
  },
  {
    timestamps: true
  }
);

// ==========================================
// PREVENT DUPLICATE MODULE NUMBERS
// WITHIN THE SAME SUBJECT
// ==========================================

studyModuleSchema.index(
  {
    subject: 1,
    moduleNumber: 1
  },
  {
    unique: true
  }
);

module.exports = mongoose.model(
  "StudyModule",
  studyModuleSchema
);
