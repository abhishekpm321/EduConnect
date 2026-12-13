
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("../models/User");
const Subject = require("../models/Subject");
const Enrollment = require("../models/Enrollment");

// ==========================================
// CREATE TEACHER ACCOUNT
// ==========================================

const createTeacher = async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required."
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters long."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const teacher = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      phone: phone ? phone.trim() : "",
      role: "teacher",
      status: "active",
      approvalStatus: "approved"
    });

    res.status(201).json({
      success: true,
      message: "Teacher account created successfully.",
      teacher: {
        id: teacher._id,
        name: teacher.name,
        email: teacher.email,
        phone: teacher.phone,
        role: teacher.role,
        status: teacher.status,
        approvalStatus: teacher.approvalStatus
      }
    });

  } catch (error) {
    console.error("Create teacher error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while creating teacher account."
    });
  }
};


// ==========================================
// GET ALL REGISTERED USERS
// ==========================================

const getAllUsers = async (req, res) => {
  try {
    const users = await User.find({
      role: { $in: ["teacher", "student"] }
    })
      .select("-password")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: users.length,
      users
    });

  } catch (error) {
    console.error("Get all users error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while fetching users."
    });
  }
};


// ==========================================
// GET SUPER ADMIN DASHBOARD STATISTICS
// ==========================================

const getDashboardStats = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments({
      role: { $in: ["teacher", "student"] }
    });

    const totalTeachers = await User.countDocuments({
      role: "teacher"
    });

    const totalStudents = await User.countDocuments({
      role: "student"
    });

    const pendingRegistrations = await User.countDocuments({
      role: "student",
      approvalStatus: "pending"
    });

    const approvedRegistrations = await User.countDocuments({
      role: "student",
      approvalStatus: "approved"
    });

    const rejectedRegistrations = await User.countDocuments({
      role: "student",
      approvalStatus: "rejected"
    });

    res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        totalTeachers,
        totalStudents,
        pendingRegistrations,
        approvedRegistrations,
        rejectedRegistrations
      }
    });

  } catch (error) {
    console.error("Dashboard statistics error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while fetching dashboard statistics."
    });
  }
};


// ==========================================
// GET TEACHER MANAGEMENT STATISTICS
// ==========================================

const getTeacherManagementStats = async (req, res) => {
  try {

    const teachers = await User.find({
      role: "teacher"
    })
      .select("-password")
      .sort({ createdAt: -1 })
      .lean();

    const teacherIds = teachers.map(
      (teacher) => teacher._id
    );

    const subjects = await Subject.find({
      teacher: { $in: teacherIds }
    }).lean();

    const subjectIds = subjects.map(
      (subject) => subject._id
    );

    const enrollments = await Enrollment.find({
      subject: { $in: subjectIds }
    })
      .populate("student", "name email phone role status")
      .lean();

    const teacherStats = teachers.map((teacher) => {

      const teacherSubjects = subjects.filter(
        (subject) =>
          subject.teacher &&
          subject.teacher.toString() === teacher._id.toString()
      );

      const teacherSubjectIds = teacherSubjects.map(
        (subject) => subject._id.toString()
      );

      const teacherEnrollments = enrollments.filter(
        (enrollment) =>
          teacherSubjectIds.includes(
            enrollment.subject.toString()
          )
      );

      const validEnrollments = teacherEnrollments.filter(
        (enrollment) => enrollment.student
      );

      const studentMap = new Map();

      validEnrollments.forEach((enrollment) => {

        const student = enrollment.student;
        const studentId = student._id.toString();

        if (!studentMap.has(studentId)) {
          studentMap.set(studentId, {
            _id: student._id,
            name: student.name,
            email: student.email,
            phone: student.phone,
            status: student.status,
            enrollments: []
          });
        }

        const subject = teacherSubjects.find(
          (item) =>
            item._id.toString() === enrollment.subject.toString()
        );

        studentMap.get(studentId).enrollments.push({
          enrollmentId: enrollment._id,
          subjectId: enrollment.subject,
          subjectName: subject?.name || "Unknown subject",
          subjectCode: subject?.code || "",
          status: enrollment.status,
          enrolledAt: enrollment.createdAt
        });

      });

      const teacherStudents = Array.from(
        studentMap.values()
      );

      const approvedStudents = new Set(
        validEnrollments
          .filter(
            (enrollment) => enrollment.status === "approved"
          )
          .map(
            (enrollment) => enrollment.student._id.toString()
          )
      );

      const teacherSubjectDetails = teacherSubjects.map(
        (subject) => {

          const subjectEnrollments = validEnrollments.filter(
            (enrollment) =>
              enrollment.subject.toString() === subject._id.toString()
          );

          const subjectStudents = new Map();

          subjectEnrollments.forEach((enrollment) => {

            const student = enrollment.student;

            subjectStudents.set(
              student._id.toString(),
              {
                _id: student._id,
                name: student.name,
                email: student.email,
                phone: student.phone,
                status: student.status
              }
            );

          });

          return {
            _id: subject._id,
            name: subject.name,
            code: subject.code,
            category: subject.category,
            status: subject.status,

            totalStudents: subjectStudents.size,

            pendingEnrollments: subjectEnrollments.filter(
              (enrollment) => enrollment.status === "pending"
            ).length,

            approvedEnrollments: subjectEnrollments.filter(
              (enrollment) => enrollment.status === "approved"
            ).length,

            rejectedEnrollments: subjectEnrollments.filter(
              (enrollment) => enrollment.status === "rejected"
            ).length,

            students: subjectEnrollments.map(
              (enrollment) => ({
                _id: enrollment.student._id,
                name: enrollment.student.name,
                email: enrollment.student.email,
                phone: enrollment.student.phone,
                status: enrollment.student.status,

                enrollmentId: enrollment._id,
                enrollmentStatus: enrollment.status,
                enrolledAt: enrollment.createdAt
              })
            )
          };

        }
      );

      return {
        ...teacher,

        statistics: {
          totalSubjects: teacherSubjects.length,
          totalStudents: teacherStudents.length,
          approvedStudents: approvedStudents.size,
          totalEnrollments: validEnrollments.length,

          pendingEnrollments: validEnrollments.filter(
            (enrollment) => enrollment.status === "pending"
          ).length,

          approvedEnrollments: validEnrollments.filter(
            (enrollment) => enrollment.status === "approved"
          ).length,

          rejectedEnrollments: validEnrollments.filter(
            (enrollment) => enrollment.status === "rejected"
          ).length
        },

        students: teacherStudents,
        subjects: teacherSubjectDetails
      };

    });

    // OVERALL STATISTICS

    const validEnrollments = enrollments.filter(
      (enrollment) => enrollment.student
    );

    const uniqueStudents = new Set(
      validEnrollments.map(
        (enrollment) =>
          enrollment.student._id.toString()
      )
    );

    const overview = {
      totalTeachers: teachers.length,

      activeTeachers: teachers.filter(
        (teacher) => teacher.status === "active"
      ).length,

      inactiveTeachers: teachers.filter(
        (teacher) => teacher.status === "inactive"
      ).length,

      totalSubjects: subjects.length,

      totalStudents: uniqueStudents.size,

      totalEnrollments: validEnrollments.length,

      pendingEnrollments: validEnrollments.filter(
        (enrollment) => enrollment.status === "pending"
      ).length,

      approvedEnrollments: validEnrollments.filter(
        (enrollment) => enrollment.status === "approved"
      ).length,

      rejectedEnrollments: validEnrollments.filter(
        (enrollment) => enrollment.status === "rejected"
      ).length
    };

    res.status(200).json({
      success: true,
      overview,
      teachers: teacherStats
    });

  } catch (error) {

    console.error(
      "Teacher management statistics error:",
      error
    );

    res.status(500).json({
      success: false,
      message:
        "Server error while fetching teacher management statistics."
    });

  }
};


// ==========================================
// ACTIVATE OR DEACTIVATE USER
// ==========================================

const updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID."
      });
    }

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be active or inactive."
      });
    }

    const user = await User.findOne({
      _id: id,
      role: { $in: ["teacher", "student"] }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    user.status = status;
    await user.save();

    res.status(200).json({
      success: true,
      message: `User account ${status} successfully.`,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status
      }
    });

  } catch (error) {

    console.error("Update user status error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while updating user status."
    });

  }
};


// ==========================================
// GET DETAILED SUPER ADMIN REPORTS
// ==========================================

const getAdminReports = async (req, res) => {
  try {

    const userFilter = {
      role: { $in: ["teacher", "student"] }
    };

    const studentFilter = {
      role: "student"
    };

    const [
      totalUsers,
      totalTeachers,
      totalStudents,
      activeUsers,
      inactiveUsers,
      pendingRegistrations,
      approvedRegistrations,
      rejectedRegistrations
    ] = await Promise.all([

      User.countDocuments(userFilter),

      User.countDocuments({
        role: "teacher"
      }),

      User.countDocuments({
        role: "student"
      }),

      User.countDocuments({
        ...userFilter,
        status: "active"
      }),

      User.countDocuments({
        ...userFilter,
        status: "inactive"
      }),

      User.countDocuments({
        ...studentFilter,
        approvalStatus: "pending"
      }),

      User.countDocuments({
        ...studentFilter,
        approvalStatus: "approved"
      }),

      User.countDocuments({
        ...studentFilter,
        approvalStatus: "rejected"
      })

    ]);

    const userRecords = await User.find(userFilter)
      .select(
        "name email phone role status approvalStatus createdAt"
      )
      .sort({ createdAt: -1 })
      .lean();

    const monthlyRegistrations = await User.aggregate([

      {
        $match: {
          ...userFilter,
          createdAt: {
            $gte: new Date(
              new Date().getFullYear(),
              new Date().getMonth() - 5,
              1
            )
          }
        }
      },

      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" }
          },

          teachers: {
            $sum: {
              $cond: [
                { $eq: ["$role", "teacher"] },
                1,
                0
              ]
            }
          },

          students: {
            $sum: {
              $cond: [
                { $eq: ["$role", "student"] },
                1,
                0
              ]
            }
          },

          total: {
            $sum: 1
          }
        }
      },

      {
        $sort: {
          "_id.year": 1,
          "_id.month": 1
        }
      }

    ]);

    res.status(200).json({
      success: true,

      reports: {
        users: {
          total: totalUsers,
          teachers: totalTeachers,
          students: totalStudents,
          active: activeUsers,
          inactive: inactiveUsers
        },

        registrations: {
          pending: pendingRegistrations,
          approved: approvedRegistrations,
          rejected: rejectedRegistrations
        },

        monthlyRegistrations,
        userRecords
      }
    });

  } catch (error) {

    console.error("Admin reports error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while generating admin reports."
    });

  }
};


// ==========================================
// GET INDIVIDUAL STUDENT ENROLLMENT HISTORY
// ==========================================

const getStudentEnrollmentHistory = async (req, res) => {
  try {
    const { studentId } = req.params;

    if (!mongoose.isValidObjectId(studentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid student ID."
      });
    }

    const student = await User.findOne({
      _id: studentId,
      role: "student"
    })
      .select("-password")
      .lean();

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found."
      });
    }

    const enrollments = await Enrollment.find({
      student: studentId
    })
      .populate({
        path: "subject",
        select: "name code category description status teacher",
        populate: {
          path: "teacher",
          select: "name email"
        }
      })
      .populate("reviewedBy", "name email")
      .sort({ createdAt: -1 })
      .lean();

    const statistics = {
      total: enrollments.length,

      pending: enrollments.filter(
        (item) => item.status === "pending"
      ).length,

      approved: enrollments.filter(
        (item) => item.status === "approved"
      ).length,

      rejected: enrollments.filter(
        (item) => item.status === "rejected"
      ).length
    };

    return res.status(200).json({
      success: true,
      student,
      statistics,
      enrollments
    });

  } catch (error) {
    console.error(
      "Student enrollment history error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Server error while fetching student enrollment history."
    });
  }
};


// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
  createTeacher,
  getAllUsers,
  getDashboardStats,
  getTeacherManagementStats,
  updateUserStatus,
  getAdminReports,
  getStudentEnrollmentHistory
};
