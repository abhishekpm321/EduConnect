
const mongoose = require("mongoose");

const resultSchema = new mongoose.Schema(
  {
    // Student whose result belongs to
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    // Related examination
    exam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Exam",
      required: true
    },

    // Related submission
    submission: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Submission",
      required: true
    },

    // Final marks
    totalMarks: {
      type: Number,
      required: true,
      min: 0
    },

    obtainedMarks: {
      type: Number,
      required: true,
      min: 0
    },

    // Percentage
    percentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100
    },

    // Result status
    status: {
      type: String,
      enum: ["pass", "fail"],
      required: true
    },

    // Result publication
    published: {
      type: Boolean,
      default: false
    },

    publishedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// One result per student per exam
resultSchema.index(
  { student: 1, exam: 1 },
  { unique: true }
);

const Result = mongoose.model("Result", resultSchema);

module.exports = Result;
