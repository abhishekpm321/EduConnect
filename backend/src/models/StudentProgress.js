const mongoose = require("mongoose");

// ==========================================
// STUDENT PROGRESS SCHEMA
// ==========================================

const studentProgressSchema = new mongoose.Schema(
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

    roadmap: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Roadmap",
      required: true
    },

    // IDs of completed subtopics
    completedSubtopics: {
      type: [mongoose.Schema.Types.ObjectId],
      default: []
    },

    // IDs of completed topics
    completedTopics: {
      type: [mongoose.Schema.Types.ObjectId],
      default: []
    },

    // IDs of completed modules
    completedModules: {
      type: [mongoose.Schema.Types.ObjectId],
      default: []
    },

    overallPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },

    lastAccessedAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

// One progress record per student per subject
studentProgressSchema.index(
  { student: 1, subject: 1 },
  { unique: true }
);

module.exports = mongoose.model(
  "StudentProgress",
  studentProgressSchema
);