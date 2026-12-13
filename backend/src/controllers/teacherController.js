
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const Subject = require("../models/Subject");
const Enrollment = require("../models/Enrollment");
const Exam = require("../models/Exam");
const User = require("../models/User");

// ==========================================
// GET TEACHER DASHBOARD STATISTICS
// ==========================================

const getTeacherDashboardStats = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const currentDate = new Date();

    const subjects = await Subject.find({
      teacher: teacherId
    })
      .select("name code category status")
      .sort({ createdAt: -1 })
      .lean();

    const subjectIds = subjects.map(
      (subject) => subject._id
    );

    const enrollments = subjectIds.length
      ? await Enrollment.find({
          subject: { $in: subjectIds },
          status: "approved"
        })
          .populate("student", "name email status")
          .lean()
      : [];

    const studentMap = new Map();

    enrollments.forEach((enrollment) => {
      if (enrollment.student) {
        const student = enrollment.student;

        studentMap.set(
          student._id.toString(),
          student
        );
      }
    });

    const exams = subjectIds.length
      ? await Exam.find({
          createdBy: teacherId,
          subject: { $in: subjectIds }
        })
          .populate("subject", "name code")
          .sort({ startDate: 1 })
          .lean()
      : [];

    const activeExams = exams.filter(
      (exam) =>
        exam.status === "published" &&
        new Date(exam.startDate) <= currentDate &&
        new Date(exam.endDate) >= currentDate
    );

    const upcomingExams = exams.filter(
      (exam) =>
        exam.status === "published" &&
        new Date(exam.startDate) > currentDate
    );

    res.status(200).json({
      success: true,

      stats: {
        totalSubjects: subjects.length,
        totalStudents: studentMap.size,
        activeExams: activeExams.length,
        upcomingExams: upcomingExams.length
      },

      subjects,

      upcomingExams: upcomingExams.slice(0, 5)
    });

  } catch (error) {
    console.error(
      "Teacher dashboard statistics error:",
      error
    );

    res.status(500).json({
      success: false,
      message:
        "Server error while fetching teacher dashboard statistics."
    });
  }
};

// ==========================================
// GET SUBJECTS ASSIGNED TO TEACHER
// ==========================================

const getTeacherSubjects = async (req, res) => {
  try {
    const teacherId = req.user._id;

    const subjects = await Subject.find({
      teacher: teacherId
    })
      .select(
        "name code publicId category description status createdAt"
      )
      .sort({ createdAt: -1 })
      .lean();

    const subjectsWithCounts = await Promise.all(
      subjects.map(async (subject) => {
        const studentCount = await Enrollment.countDocuments({
          subject: subject._id,
          status: "approved"
        });

        return {
          ...subject,
          studentCount
        };
      })
    );

    const totalSubjects = subjectsWithCounts.length;

    const activeSubjects = subjectsWithCounts.filter(
      (subject) => subject.status === "active"
    ).length;

    const inactiveSubjects = subjectsWithCounts.filter(
      (subject) => subject.status === "inactive"
    ).length;

    res.status(200).json({
      success: true,

      stats: {
        totalSubjects,
        activeSubjects,
        inactiveSubjects
      },

      count: totalSubjects,

      subjects: subjectsWithCounts
    });

  } catch (error) {
    console.error(
      "Get teacher subjects error:",
      error
    );

    res.status(500).json({
      success: false,
      message:
        "Server error while fetching assigned subjects."
    });
  }
};

// ==========================================
// GET DETAILS OF ONE ASSIGNED SUBJECT
// SUPPORTS PUBLIC ID AND MONGODB ID
// ==========================================

const getTeacherSubjectDetails = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const subjectId = req.params.id;

    const subjectQuery = {
      teacher: teacherId,
      $or: [
        { publicId: subjectId }
      ]
    };

    if (mongoose.Types.ObjectId.isValid(subjectId)) {
      subjectQuery.$or.push({
        _id: subjectId
      });
    }

    const subject = await Subject.findOne(subjectQuery)
      .select(
        "name code publicId category description status createdAt"
      )
      .lean();

    if (!subject) {
      return res.status(404).json({
        success: false,
        message:
          "Subject not found or not assigned to you."
      });
    }

    const studentCount = await Enrollment.countDocuments({
      subject: subject._id,
      status: "approved"
    });

    res.status(200).json({
      success: true,
      subject: {
        ...subject,
        studentCount
      }
    });

  } catch (error) {
    console.error(
      "Get teacher subject details error:",
      error
    );

    res.status(500).json({
      success: false,
      message:
        "Server error while fetching subject details."
    });
  }
};

// ==========================================
// GET STUDENTS ENROLLED IN TEACHER'S SUBJECTS
// ==========================================

const getTeacherStudents = async (req, res) => {
  try {
    const teacherId = req.user._id;

    const subjects = await Subject.find({
      teacher: teacherId
    })
      .select("name code category status")
      .lean();

    const subjectIds = subjects.map(
      (subject) => subject._id
    );

    if (!subjectIds.length) {
      return res.status(200).json({
        success: true,
        stats: {
          totalStudents: 0,
          approvedStudents: 0,
          pendingEnrollments: 0,
          rejectedEnrollments: 0
        },
        students: [],
        subjects: []
      });
    }

    const enrollments = await Enrollment.find({
      subject: { $in: subjectIds }
    })
      .populate(
        "student",
        "name email phone status approvalStatus profileImage createdAt"
      )
      .populate(
        "subject",
        "name code category status"
      )
      .sort({ createdAt: -1 })
      .lean();

    const studentMap = new Map();

    enrollments.forEach((enrollment) => {
      if (!enrollment.student || !enrollment.subject) {
        return;
      }

      const student = enrollment.student;
      const studentId = student._id.toString();

      if (!studentMap.has(studentId)) {
        studentMap.set(studentId, {
          ...student,
          enrollments: [],
          totalSubjects: 0,
          approvedEnrollments: 0,
          pendingEnrollments: 0,
          rejectedEnrollments: 0
        });
      }

      const studentData = studentMap.get(studentId);

      studentData.enrollments.push({
        enrollmentId: enrollment._id,
        subject: enrollment.subject,
        status: enrollment.status,
        enrollmentDate: enrollment.createdAt,
        reviewedAt: enrollment.reviewedAt
      });

      studentData.totalSubjects += 1;

      if (enrollment.status === "approved") {
        studentData.approvedEnrollments += 1;
      } else if (enrollment.status === "pending") {
        studentData.pendingEnrollments += 1;
      } else if (enrollment.status === "rejected") {
        studentData.rejectedEnrollments += 1;
      }
    });

    const students = Array.from(studentMap.values()).sort(
      (a, b) => a.name.localeCompare(b.name)
    );

    const approvedStudents = students.filter(
      (student) => student.approvedEnrollments > 0
    ).length;

    const pendingEnrollments = enrollments.filter(
      (enrollment) => enrollment.status === "pending"
    ).length;

    const rejectedEnrollments = enrollments.filter(
      (enrollment) => enrollment.status === "rejected"
    ).length;

    res.status(200).json({
      success: true,

      stats: {
        totalStudents: students.length,
        approvedStudents,
        pendingEnrollments,
        rejectedEnrollments
      },

      students,
      subjects
    });

  } catch (error) {
    console.error(
      "Get teacher students error:",
      error
    );

    res.status(500).json({
      success: false,
      message:
        "Server error while fetching teacher students."
    });
  }
};

// ==========================================
// GET TEACHER PROFILE
// ==========================================

const getTeacherProfile = async (req, res) => {
  try {
    const teacher = await User.findById(req.user._id)
      .select("-password");

    if (!teacher || teacher.role !== "teacher") {
      return res.status(404).json({
        success: false,
        message: "Teacher profile not found."
      });
    }

    res.status(200).json({
      success: true,
      profile: teacher
    });

  } catch (error) {
    console.error("Get teacher profile error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while fetching teacher profile."
    });
  }
};

// ==========================================
// UPDATE TEACHER PROFILE
// ==========================================

const updateTeacherProfile = async (req, res) => {
  try {
    const { name, email, phone } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Name and email are required."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
      _id: { $ne: req.user._id }
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered."
      });
    }

    const teacher = await User.findById(req.user._id);

    if (!teacher || teacher.role !== "teacher") {
      return res.status(404).json({
        success: false,
        message: "Teacher profile not found."
      });
    }

    teacher.name = name.trim();
    teacher.email = normalizedEmail;
    teacher.phone =
      typeof phone === "string" ? phone.trim() : "";

    await teacher.save();

    res.status(200).json({
      success: true,
      message: "Teacher profile updated successfully.",
      profile: {
        id: teacher._id,
        name: teacher.name,
        email: teacher.email,
        phone: teacher.phone,
        role: teacher.role
      }
    });

  } catch (error) {
    console.error("Update teacher profile error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while updating teacher profile."
    });
  }
};

// ==========================================
// CHANGE TEACHER PASSWORD
// ==========================================

const changeTeacherPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (
      typeof currentPassword !== "string" ||
      !currentPassword ||
      typeof newPassword !== "string" ||
      !newPassword
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Current password and new password are required."
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message:
          "New password must contain at least 6 characters."
      });
    }

    const teacher = await User.findById(req.user._id);

    if (!teacher || teacher.role !== "teacher") {
      return res.status(404).json({
        success: false,
        message: "Teacher profile not found."
      });
    }

    const isPasswordCorrect = await bcrypt.compare(
      currentPassword,
      teacher.password
    );

    if (!isPasswordCorrect) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect."
      });
    }

    teacher.password = await bcrypt.hash(newPassword, 10);

    await teacher.save();

    res.status(200).json({
      success: true,
      message: "Password changed successfully."
    });

  } catch (error) {
    console.error("Change teacher password error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while changing password."
    });
  }
};

// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
  getTeacherDashboardStats,
  getTeacherSubjects,
  getTeacherSubjectDetails,
  getTeacherStudents,
  getTeacherProfile,
  updateTeacherProfile,
  changeTeacherPassword
};
