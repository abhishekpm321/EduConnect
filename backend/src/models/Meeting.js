
const mongoose = require("mongoose");

const meetingSchema = new mongoose.Schema(
  {
    // Meeting information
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

    // Teacher who scheduled the meeting
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    // Video meeting link
    meetingLink: {
      type: String,
      required: true
    },

    // Meeting schedule
    startTime: {
      type: Date,
      required: true
    },

    endTime: {
      type: Date,
      required: true
    },

    // Meeting status
    status: {
      type: String,
      enum: ["scheduled", "live", "completed", "cancelled"],
      default: "scheduled"
    }
  },
  {
    timestamps: true
  }
);

const Meeting = mongoose.model("Meeting", meetingSchema);

module.exports = Meeting;
