
const mongoose = require("mongoose");
const crypto = require("crypto");

const subjectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true
    },

    // Permanent random ID used in browser URLs.
    publicId: {
      type: String,
      unique: true,
      sparse: true,
      immutable: true
    },

    description: {
      type: String,
      default: ""
    },

    category: {
      type: String,
      required: true,
      trim: true
    },

    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active"
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    }
  },
  {
    timestamps: true
  }
);

// Generate an opaque ID for newly created subjects.
subjectSchema.pre("validate", function () {
  if (!this.publicId) {
    this.publicId = crypto.randomBytes(12).toString("hex");
  }
});

const Subject = mongoose.model("Subject", subjectSchema);

module.exports = Subject;
