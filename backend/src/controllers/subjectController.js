
const mongoose = require("mongoose");
const Subject = require("../models/Subject");
const User = require("../models/User");

// ==========================================
// VALIDATE ASSIGNED TEACHER
// ==========================================

const validateTeacher = async (teacherId) => {
  if (!teacherId) {
    return null;
  }

  if (!mongoose.isValidObjectId(teacherId)) {
    throw new Error("Invalid teacher ID.");
  }

  const teacher = await User.findOne({
    _id: teacherId,
    role: "teacher",
    status: "active",
    approvalStatus: "approved"
  }).select("_id name email");

  if (!teacher) {
    throw new Error(
      "Teacher not found or not eligible for assignment."
    );
  }

  return teacher;
};

// ==========================================
// GET ALL SUBJECTS - SUPER ADMIN
// ==========================================

const getAllSubjects = async (req, res) => {
  try {
    const subjects = await Subject.find()
      .populate("teacher", "name email")
      .populate("createdBy", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: subjects.length,
      subjects
    });

  } catch (error) {
    console.error("Get subjects error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while fetching subjects."
    });
  }
};

// ==========================================
// GET AVAILABLE SUBJECTS - STUDENT
// ==========================================

const getAvailableSubjects = async (req, res) => {
  try {
    const subjects = await Subject.find({
      status: "active"
    })
      .populate("teacher", "name email")
      .select(
        "name code description category teacher status createdAt"
      )
      .sort({ name: 1 });

    res.status(200).json({
      success: true,
      count: subjects.length,
      subjects
    });

  } catch (error) {
    console.error("Get available subjects error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while fetching available subjects."
    });
  }
};

// ==========================================
// CREATE SUBJECT - SUPER ADMIN
// ==========================================

const createSubject = async (req, res) => {
  try {
    const {
      name,
      code,
      description,
      category,
      teacher
    } = req.body;

    if (!name || !code || !category) {
      return res.status(400).json({
        success: false,
        message: "Name, code and category are required."
      });
    }

    const normalizedCode = code.trim().toUpperCase();

    const existingSubject = await Subject.findOne({
      code: normalizedCode
    });

    if (existingSubject) {
      return res.status(409).json({
        success: false,
        message: "Subject code already exists."
      });
    }

    let assignedTeacher = null;

    if (teacher) {
      assignedTeacher = await validateTeacher(teacher);
    }

    const subject = await Subject.create({
      name,
      code: normalizedCode,
      description,
      category,
      teacher: assignedTeacher
        ? assignedTeacher._id
        : null,
      createdBy: req.user._id
    });

    const populatedSubject = await Subject.findById(
      subject._id
    )
      .populate("teacher", "name email")
      .populate("createdBy", "name email");

    res.status(201).json({
      success: true,
      message: "Subject created successfully.",
      subject: populatedSubject
    });

  } catch (error) {
    console.error("Create subject error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Subject code already exists."
      });
    }

    if (
      error.message.includes("teacher") ||
      error.message.includes("Teacher") ||
      error.message.includes("ID")
    ) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    res.status(500).json({
      success: false,
      message: "Server error while creating subject."
    });
  }
};

// ==========================================
// UPDATE SUBJECT - SUPER ADMIN
// ==========================================

const updateSubject = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject ID."
      });
    }

    const subject = await Subject.findById(id);

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: "Subject not found."
      });
    }

    const {
      name,
      code,
      description,
      category
    } = req.body;

    if (name !== undefined) {
      if (!name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Subject name cannot be empty."
        });
      }

      subject.name = name;
    }

    if (code !== undefined) {
      if (!code.trim()) {
        return res.status(400).json({
          success: false,
          message: "Subject code cannot be empty."
        });
      }

      const normalizedCode = code.trim().toUpperCase();

      const existingSubject = await Subject.findOne({
        code: normalizedCode,
        _id: { $ne: id }
      });

      if (existingSubject) {
        return res.status(409).json({
          success: false,
          message: "Subject code already exists."
        });
      }

      subject.code = normalizedCode;
    }

    if (description !== undefined) {
      subject.description = description;
    }

    if (category !== undefined) {
      if (!category.trim()) {
        return res.status(400).json({
          success: false,
          message: "Category cannot be empty."
        });
      }

      subject.category = category;
    }

    // Assign or remove a teacher
    if (
      Object.prototype.hasOwnProperty.call(
        req.body,
        "teacher"
      )
    ) {
      if (
        req.body.teacher === null ||
        req.body.teacher === ""
      ) {
        subject.teacher = null;
      } else {
        const assignedTeacher = await validateTeacher(
          req.body.teacher
        );

        subject.teacher = assignedTeacher._id;
      }
    }

    await subject.save();

    const updatedSubject = await Subject.findById(id)
      .populate("teacher", "name email")
      .populate("createdBy", "name email");

    res.status(200).json({
      success: true,
      message: "Subject updated successfully.",
      subject: updatedSubject
    });

  } catch (error) {
    console.error("Update subject error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Subject code already exists."
      });
    }

    if (
      error.message.includes("teacher") ||
      error.message.includes("Teacher") ||
      error.message.includes("ID")
    ) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    res.status(500).json({
      success: false,
      message: "Server error while updating subject."
    });
  }
};

// ==========================================
// DELETE SUBJECT - SUPER ADMIN
// ==========================================

const deleteSubject = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject ID."
      });
    }

    const subject = await Subject.findById(id);

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: "Subject not found."
      });
    }

    await Subject.findByIdAndDelete(id);

    res.status(200).json({
      success: true,
      message: "Subject deleted successfully."
    });

  } catch (error) {
    console.error("Delete subject error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while deleting subject."
    });
  }
};

// ==========================================
// ACTIVATE / DEACTIVATE SUBJECT
// SUPER ADMIN
// ==========================================

const updateSubjectStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject ID."
      });
    }

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be active or inactive."
      });
    }

    const subject = await Subject.findByIdAndUpdate(
      id,
      { status },
      {
        new: true,
        runValidators: true
      }
    )
      .populate("teacher", "name email")
      .populate("createdBy", "name email");

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: "Subject not found."
      });
    }

    res.status(200).json({
      success: true,
      message: `Subject ${status} successfully.`,
      subject
    });

  } catch (error) {
    console.error("Update subject status error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while updating subject status."
    });
  }
};

// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
  getAllSubjects,
  getAvailableSubjects,
  createSubject,
  updateSubject,
  deleteSubject,
  updateSubjectStatus
};
