
const mongoose = require("mongoose");

const Exam = require("../models/Exam");
const Question = require("../models/Question");
const Enrollment = require("../models/Enrollment");
const Submission = require("../models/Submission");

// ==========================================
// VALIDATE OBJECT ID
// ==========================================

const isValidId = (id) => mongoose.isValidObjectId(id);

// ==========================================
// CHECK APPROVED ENROLLMENT
// ==========================================

const getApprovedEnrollment = async (studentId, subjectId) => {
  return Enrollment.findOne({
    student: studentId,
    subject: subjectId,
    status: "approved",
  });
};

// ==========================================
// EXAM AVAILABILITY
// ==========================================

const getAvailability = (exam) => {
  const now = new Date();
  const startDate = new Date(exam.startDate);
  const endDate = new Date(exam.endDate);

  if (now < startDate) return "upcoming";
  if (now > endDate) return "closed";

  return "available";
};

// ==========================================
// FORMAT ATTEMPT
// ==========================================

const formatAttempt = (submission) => {
  if (!submission) {
    return {
      attempted: false,
      attemptStatus: "not_attempted",
      submittedAt: null,
      totalMarksObtained: null,
      evaluationStatus: "not_started",
    };
  }

  let evaluationStatus = "in_progress";

  if (submission.status === "submitted") {
    evaluationStatus = "pending_teacher_evaluation";
  }

  if (submission.status === "evaluated") {
    evaluationStatus = "evaluated";
  }

  return {
    attempted: ["submitted", "evaluated"].includes(
      submission.status
    ),
    attemptStatus: submission.status,
    submittedAt: submission.submittedAt || null,
    totalMarksObtained:
      submission.status === "in_progress"
        ? null
        : submission.totalMarksObtained,
    evaluationStatus,
  };
};

// ==========================================
// GET STUDENT EXAMS
// ==========================================

const getStudentExams = async (req, res) => {
  try {
    const studentId = req.user._id;

    const enrollments = await Enrollment.find({
      student: studentId,
      status: "approved",
    }).select("subject");

    const subjectIds = enrollments.map(
      (enrollment) => enrollment.subject
    );

    if (subjectIds.length === 0) {
      return res.status(200).json({
        success: true,
        exams: [],
        message: "You are not enrolled in any approved subjects.",
      });
    }

    const exams = await Exam.find({
      subject: { $in: subjectIds },
      status: "published",
    })
      .populate("subject", "name code category")
      .select("-__v")
      .sort({ startDate: 1 });

    const examIds = exams.map((exam) => exam._id);

    const [submissions, questionCounts] = await Promise.all([
      Submission.find({
        student: studentId,
        exam: { $in: examIds },
      }).select(
        "exam status submittedAt totalMarksObtained"
      ),

      Question.aggregate([
        {
          $match: {
            exam: { $in: examIds },
          },
        },
        {
          $group: {
            _id: "$exam",
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const submissionMap = new Map(
      submissions.map((submission) => [
        submission.exam.toString(),
        submission,
      ])
    );

    const questionCountMap = new Map(
      questionCounts.map((item) => [
        item._id.toString(),
        item.count,
      ])
    );

    const formattedExams = exams.map((exam) => {
      const submission = submissionMap.get(
        exam._id.toString()
      );

      return {
        ...exam.toObject(),
        questionCount:
          questionCountMap.get(exam._id.toString()) || 0,
        availability: getAvailability(exam),
        ...formatAttempt(submission),
      };
    });

    return res.status(200).json({
      success: true,
      exams: formattedExams,
    });
  } catch (error) {
    console.error("Get student exams error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching exams.",
    });
  }
};

// ==========================================
// GET STUDENT EXAM DETAILS
// ==========================================

const getStudentExamDetails = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { examId } = req.params;

    if (!isValidId(examId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid exam ID.",
      });
    }

    const exam = await Exam.findOne({
      _id: examId,
      status: "published",
    }).populate("subject", "name code category");

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Published exam not found.",
      });
    }

    const enrollment = await getApprovedEnrollment(
      studentId,
      exam.subject._id
    );

    if (!enrollment) {
      return res.status(403).json({
        success: false,
        message: "You are not approved for this subject.",
      });
    }

    const questions = await Question.find({
      exam: examId,
    })
      .select("-correctAnswer -__v")
      .sort({ order: 1, createdAt: 1 });

    const submission = await Submission.findOne({
      student: studentId,
      exam: examId,
    }).select(
      "status submittedAt startedAt expiresAt totalMarksObtained answers"
    );

    const savedAnswers =
      submission?.status === "in_progress"
        ? submission.answers.map((item) => ({
            question: item.question,
            answer: item.answer,
          }))
        : [];

    return res.status(200).json({
      success: true,

      exam: {
        ...exam.toObject(),
        availability: getAvailability(exam),
      },

      questions,

      ...formatAttempt(submission),

      startedAt: submission?.startedAt || null,
      expiresAt: submission?.expiresAt || null,

      answers: savedAnswers,
    });
  } catch (error) {
    console.error("Get student exam details error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching exam details.",
    });
  }
};

module.exports = {
  getStudentExams,
  getStudentExamDetails,
};
