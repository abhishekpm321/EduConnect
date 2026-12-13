
const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
  {
    // Related examination
    exam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Exam",
      required: true
    },

    // Question information
    questionText: {
      type: String,
      required: true,
      trim: true
    },

    // Question type
    questionType: {
      type: String,
      enum: ["mcq", "true_false", "short_answer", "descriptive"],
      required: true
    },

    // Options for MCQ questions
    options: [
      {
        type: String,
        trim: true
      }
    ],

    // Correct answer
    correctAnswer: {
      type: String,
      default: ""
    },

    // Marks for this question
    marks: {
      type: Number,
      required: true,
      min: 0
    },

    // Display order
    order: {
      type: Number,
      default: 1
    }
  },
  {
    timestamps: true
  }
);

const Question = mongoose.model("Question", questionSchema);

module.exports = Question;
