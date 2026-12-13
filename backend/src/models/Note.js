
const mongoose = require("mongoose");

const noteSchema = new mongoose.Schema(
  {
    // Note information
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

    // Teacher who uploaded the note
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    // File information
    fileUrl: {
      type: String,
      required: true
    },

    fileName: {
      type: String,
      required: true
    },

    fileType: {
      type: String,
      enum: ["pdf", "docx"],
      required: true
    },

    // Note status
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active"
    }
  },
  {
    timestamps: true
  }
);

const Note = mongoose.model("Note", noteSchema);

module.exports = Note;
 