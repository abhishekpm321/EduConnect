
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

const Note = require("../models/Note");
const Subject = require("../models/Subject");
const Enrollment = require("../models/Enrollment");

// ==========================================
// UPLOAD NOTE / MATERIAL
// ==========================================

const uploadNote = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const { title, description, subjectId } = req.body;

    if (!title || !subjectId || !req.file) {
      return res.status(400).json({
        success: false,
        message: "Title, subject and file are required."
      });
    }

    if (!mongoose.Types.ObjectId.isValid(subjectId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject ID."
      });
    }

    const subject = await Subject.findOne({
      _id: subjectId,
      teacher: teacherId
    });

    if (!subject) {
      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }

      return res.status(404).json({
        success: false,
        message: "Subject not found or not assigned to you."
      });
    }

    const extension = path.extname(req.file.originalname).toLowerCase();

    const note = await Note.create({
      title: title.trim(),
      description: description || "",
      subject: subjectId,
      uploadedBy: teacherId,
      fileUrl: `/uploads/notes/${req.file.filename}`,
      fileName: req.file.originalname,
      fileType: extension === ".pdf" ? "pdf" : "docx",
      status: "active"
    });

    const populatedNote = await Note.findById(note._id)
      .populate("subject", "name code category");

    return res.status(201).json({
      success: true,
      message: "Note uploaded successfully.",
      note: populatedNote
    });

  } catch (error) {
    console.error("Upload note error:", error);

    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    return res.status(500).json({
      success: false,
      message: "Server error while uploading note."
    });
  }
};

// ==========================================
// GET NOTES UPLOADED BY TEACHER
// ==========================================

const getTeacherNotes = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const { subjectId, status, search } = req.query;

    const filter = {
      uploadedBy: teacherId
    };

    if (subjectId) {
      if (!mongoose.Types.ObjectId.isValid(subjectId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid subject ID."
        });
      }

      filter.subject = subjectId;
    }

    if (status && ["active", "inactive"].includes(status)) {
      filter.status = status;
    }

    if (search?.trim()) {
      filter.title = {
        $regex: search.trim(),
        $options: "i"
      };
    }

    const notes = await Note.find(filter)
      .populate("subject", "name code category")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: notes.length,
      notes
    });

  } catch (error) {
    console.error("Get teacher notes error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching notes."
    });
  }
};

// ==========================================
// GET NOTES AVAILABLE TO STUDENT
// ==========================================

const getStudentNotes = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { subjectId, search } = req.query;

    const approvedSubjectIds = await Enrollment.distinct("subject", {
      student: studentId,
      status: "approved"
    });

    if (subjectId && !mongoose.Types.ObjectId.isValid(subjectId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject ID."
      });
    }

    const filter = {
      subject: { $in: approvedSubjectIds },
      status: "active"
    };

    if (subjectId) {
      filter.subject = {
        $in: approvedSubjectIds.filter(
          (id) => id.toString() === subjectId
        )
      };
    }

    if (search?.trim()) {
      filter.title = {
        $regex: search.trim(),
        $options: "i"
      };
    }

    const notes = await Note.find(filter)
      .populate("subject", "name code category")
      .select("-uploadedBy")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: notes.length,
      notes
    });

  } catch (error) {
    console.error("Get student notes error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching student notes."
    });
  }
};

// ==========================================
// SECURE NOTE FILE ACCESS
// ==========================================

const downloadNote = async (req, res) => {
  try {
    const filename = req.params.filename;

    // Prevent directory traversal
    if (!filename || path.basename(filename) !== filename) {
      return res.status(400).json({
        success: false,
        message: "Invalid file name."
      });
    }

    const note = await Note.findOne({
      fileUrl: `/uploads/notes/${filename}`,
      status: "active"
    });

    if (!note) {
      return res.status(404).json({
        success: false,
        message: "Note not found or unavailable."
      });
    }

    // Teacher can access only their own uploaded notes
    if (req.user.role === "teacher") {
      if (note.uploadedBy.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          message: "You do not have permission to access this note."
        });
      }
    }

    // Student must have approved enrollment
    else if (req.user.role === "student") {
      const approvedEnrollment = await Enrollment.exists({
        student: req.user._id,
        subject: note.subject,
        status: "approved"
      });

      if (!approvedEnrollment) {
        return res.status(403).json({
          success: false,
          message: "You must have an approved enrollment to access this material."
        });
      }
    } else {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to access this file."
      });
    }

    const filePath = path.join(
      __dirname,
      "../../uploads/notes",
      filename
    );

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: "File not found on server."
      });
    }

    if (req.query.download === "true") {
      return res.download(filePath, note.fileName);
    }

    return res.sendFile(filePath);

  } catch (error) {
    console.error("Secure note access error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while accessing note."
    });
  }
};

// ==========================================
// DELETE TEACHER NOTE
// ==========================================

const deleteTeacherNote = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const noteId = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(noteId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid note ID."
      });
    }

    const note = await Note.findOne({
      _id: noteId,
      uploadedBy: teacherId
    });

    if (!note) {
      return res.status(404).json({
        success: false,
        message: "Note not found or you do not have permission to delete it."
      });
    }

    const filePath = path.join(
      __dirname,
      "../../uploads/notes",
      path.basename(note.fileUrl)
    );

    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    await Note.findByIdAndDelete(noteId);

    return res.status(200).json({
      success: true,
      message: "Note deleted successfully."
    });

  } catch (error) {
    console.error("Delete teacher note error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while deleting note."
    });
  }
};

// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
  uploadNote,
  getTeacherNotes,
  getStudentNotes,
  downloadNote,
  deleteTeacherNote
};
