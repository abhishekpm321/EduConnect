
const mongoose = require("mongoose");

const examSchema = new mongoose.Schema(
  {
    // Exam information
    title: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      default: ""
    },

    // Related subject
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subject",
      required: true
    },

    // Teacher who created the exam
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    // Exam duration in minutes
    duration: {
      type: Number,
      required: true,
      min: 1
    },

    // Total marks
    totalMarks: {
      type: Number,
      required: true,
      min: 1
    },

    // Negative marking
    negativeMarking: {
      type: Number,
      default: 0,
      min: 0
    },

    // Exam availability
    startDate: {
      type: Date,
      required: true
    },

    endDate: {
      type: Date,
      required: true
    },

    // Exam status
    status: {
      type: String,
      enum: ["draft", "published", "closed"],
      default: "draft"
    },

    // Result visibility
    resultsPublished: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

const Exam = mongoose.model("Exam", examSchema);

module.exports = Exam;
