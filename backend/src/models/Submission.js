
const mongoose = require("mongoose");

const submissionSchema = new mongoose.Schema(
  {
    // Student who is attempting the exam
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Exam being attempted
    exam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Exam",
      required: true,
    },

    // Student's answers
    answers: [
      {
        question: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Question",
          required: true,
        },

        answer: {
          type: String,
          default: "",
        },

        marksObtained: {
          type: Number,
          default: 0,
        },
      },
    ],

    // Attempt status
    status: {
      type: String,
      enum: ["in_progress", "submitted", "evaluated"],
      default: "in_progress",
    },

    // When the student starts the exam
    startedAt: {
      type: Date,
      default: null,
    },

    // Server-calculated exam deadline
    expiresAt: {
      type: Date,
      default: null,
    },

    // Total marks obtained
    totalMarksObtained: {
      type: Number,
      default: 0,
      min: 0,
    },

    // When the student submits the exam
    submittedAt: {
      type: Date,
      default: null,
    },

    // Teacher who evaluated the submission
    evaluatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // When the teacher evaluated the submission
    evaluatedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Only one attempt per student for each exam
submissionSchema.index(
  { student: 1, exam: 1 },
  { unique: true }
);

const Submission = mongoose.model(
  "Submission",
  submissionSchema
);

module.exports = Submission;
