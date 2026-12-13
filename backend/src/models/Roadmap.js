
const mongoose = require("mongoose");

// ==========================================
// SUBTOPIC SCHEMA
// ==========================================

const subtopicSchema = new mongoose.Schema(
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
    }
  },
  { _id: true }
);

// ==========================================
// TOPIC SCHEMA
// ==========================================

const topicSchema = new mongoose.Schema(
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

    subtopics: {
      type: [subtopicSchema],
      default: []
    },

    isImportant: {
      type: Boolean,
      default: false
    },

    order: {
      type: Number,
      default: 1
    }
  },
  { _id: true }
);

// ==========================================
// MODULE SCHEMA
// ==========================================

const moduleSchema = new mongoose.Schema(
  {
    moduleNumber: {
      type: Number,
      required: true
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

    topics: {
      type: [topicSchema],
      default: []
    },

    order: {
      type: Number,
      default: 1
    }
  },
  { _id: true }
);

// ==========================================
// ROADMAP SCHEMA
// ==========================================

const roadmapSchema = new mongoose.Schema(
  {
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subject",
      required: true,
      unique: true
    },

    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    syllabusPdf: {
      originalName: {
        type: String,
        default: ""
      },

      fileName: {
        type: String,
        default: ""
      },

      filePath: {
        type: String,
        default: ""
      },

      uploadedAt: {
        type: Date,
        default: null
      }
    },

    modules: {
      type: [moduleSchema],
      default: []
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

module.exports = mongoose.model(
  "Roadmap",
  roadmapSchema
);
