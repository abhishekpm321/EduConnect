
const mongoose = require("mongoose");

const Exam = require("../models/Exam");
const Question = require("../models/Question");
const Submission = require("../models/Submission");
const Enrollment = require("../models/Enrollment");

const isValidId = (id) => mongoose.isValidObjectId(id);

const getApprovedEnrollment = async (studentId, subjectId) => {
  return Enrollment.findOne({
    student: studentId,
    subject: subjectId,
    status: "approved",
  });
};

const getStudentExam = async (studentId, examId) => {
  if (!isValidId(examId)) {
    return { error: "Invalid exam ID.", status: 400 };
  }

  const exam = await Exam.findOne({
    _id: examId,
    status: "published",
  });

  if (!exam) {
    return { error: "Published exam not found.", status: 404 };
  }

  const enrollment = await getApprovedEnrollment(
    studentId,
    exam.subject
  );

  if (!enrollment) {
    return {
      error: "You are not approved for this subject.",
      status: 403,
    };
  }

  return { exam };
};

// Automatically evaluate MCQ and True/False.
// Short-answer and descriptive questions remain
// pending teacher evaluation.
const evaluateAnswers = async (submission, exam) => {
  const questions = await Question.find({
    exam: exam._id,
  });

  for (const submittedAnswer of submission.answers) {
    const question = questions.find(
      (item) =>
        String(item._id) === String(submittedAnswer.question)
    );

    if (!question) {
      submittedAnswer.marksObtained = 0;
      continue;
    }

    const studentAnswer = String(
      submittedAnswer.answer || ""
    ).trim();

    if (
      question.questionType === "descriptive" ||
      question.questionType === "short_answer"
    ) {
      submittedAnswer.marksObtained = 0;
      continue;
    }

    if (!studentAnswer) {
      submittedAnswer.marksObtained = 0;
      continue;
    }

    const correctAnswer = String(
      question.correctAnswer || ""
    ).trim();

    const isCorrect =
      studentAnswer.toLowerCase() ===
      correctAnswer.toLowerCase();

    if (isCorrect) {
      submittedAnswer.marksObtained = question.marks;
    } else {
      submittedAnswer.marksObtained = -Math.min(
        exam.negativeMarking || 0,
        question.marks
      );
    }
  }

  const totalObtained = submission.answers.reduce(
    (total, answer) =>
      total + (answer.marksObtained || 0),
    0
  );

  submission.totalMarksObtained = Math.max(
    0,
    totalObtained
  );

  submission.status = "submitted";
  submission.submittedAt = new Date();

  await submission.save();

  return submission;
};

// ==========================================
// START OR RESUME EXAM
// ==========================================

const startExam = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { examId } = req.params;

    const result = await getStudentExam(studentId, examId);

    if (result.error) {
      return res.status(result.status).json({
        success: false,
        message: result.error,
      });
    }

    const exam = result.exam;
    const now = new Date();

    const existingSubmission = await Submission.findOne({
      student: studentId,
      exam: exam._id,
    });

    // Existing attempt: resume or reject.
    if (existingSubmission) {
      if (existingSubmission.status !== "in_progress") {
        return res.status(409).json({
          success: false,
          message: "You have already submitted this exam.",
          submissionId: existingSubmission._id,
          status: existingSubmission.status,
          submittedAt: existingSubmission.submittedAt,
        });
      }

      if (
        !existingSubmission.expiresAt ||
        now >= new Date(existingSubmission.expiresAt)
      ) {
        await evaluateAnswers(existingSubmission, exam);

        return res.status(200).json({
          success: true,
          message:
            "Your exam time expired. Your exam was submitted automatically.",
          submissionId: existingSubmission._id,
          status: existingSubmission.status,
          submittedAt: existingSubmission.submittedAt,
        });
      }

      const questions = await Question.find({
        exam: exam._id,
      })
        .select("-correctAnswer -__v")
        .sort({ order: 1, createdAt: 1 });

      return res.status(200).json({
        success: true,
        message: "Your existing exam attempt has been resumed.",
        submissionId: existingSubmission._id,
        startedAt: existingSubmission.startedAt,
        expiresAt: existingSubmission.expiresAt,
        answers: existingSubmission.answers.map((item) => ({
          question: item.question,
          answer: item.answer,
        })),
        questions,
      });
    }

    // New attempts must be within the exam schedule.
    if (now < new Date(exam.startDate)) {
      return res.status(403).json({
        success: false,
        message: "This exam has not started yet.",
      });
    }

    if (now > new Date(exam.endDate)) {
      return res.status(403).json({
        success: false,
        message: "The exam deadline has passed.",
      });
    }

    const questions = await Question.find({
      exam: exam._id,
    })
      .select("-correctAnswer -__v")
      .sort({ order: 1, createdAt: 1 });

    if (questions.length === 0) {
      return res.status(400).json({
        success: false,
        message: "This exam has no questions.",
      });
    }

    const durationDeadline = new Date(
      now.getTime() + exam.duration * 60 * 1000
    );

    const examDeadline = new Date(exam.endDate);

    const expiresAt =
      durationDeadline < examDeadline
        ? durationDeadline
        : examDeadline;

    const submission = await Submission.create({
      student: studentId,
      exam: exam._id,
      answers: [],
      status: "in_progress",
      startedAt: now,
      expiresAt,
      submittedAt: null,
    });

    return res.status(201).json({
      success: true,
      message: "Exam started successfully.",
      submissionId: submission._id,
      startedAt: submission.startedAt,
      expiresAt: submission.expiresAt,
      answers: [],
      questions,
    });
  } catch (error) {
    console.error("Start exam error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An attempt for this exam already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while starting exam.",
    });
  }
};

// ==========================================
// SAVE OR UPDATE ANSWER
// ==========================================

const saveAnswer = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { examId, questionId } = req.params;
    const { answer } = req.body;

    if (!isValidId(questionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid question ID.",
      });
    }

    if (typeof answer !== "string") {
      return res.status(400).json({
        success: false,
        message: "Answer must be a string.",
      });
    }

    if (answer.length > 10000) {
      return res.status(400).json({
        success: false,
        message: "Answer is too long.",
      });
    }

    const result = await getStudentExam(studentId, examId);

    if (result.error) {
      return res.status(result.status).json({
        success: false,
        message: result.error,
      });
    }

    const exam = result.exam;

    const submission = await Submission.findOne({
      student: studentId,
      exam: exam._id,
    });

    if (!submission) {
      return res.status(400).json({
        success: false,
        message: "Start the exam before saving answers.",
      });
    }

    if (submission.status !== "in_progress") {
      return res.status(403).json({
        success: false,
        message: "This exam attempt is already submitted.",
      });
    }

    if (
      !submission.expiresAt ||
      new Date() >= new Date(submission.expiresAt)
    ) {
      await evaluateAnswers(submission, exam);

      return res.status(403).json({
        success: false,
        message:
          "Exam time has expired. Your exam was submitted automatically.",
      });
    }

    const question = await Question.findOne({
      _id: questionId,
      exam: exam._id,
    });

    if (!question) {
      return res.status(404).json({
        success: false,
        message: "Question not found in this exam.",
      });
    }

    const existingAnswer = submission.answers.find(
      (item) =>
        String(item.question) === String(questionId)
    );

    if (existingAnswer) {
      existingAnswer.answer = answer;
    } else {
      submission.answers.push({
        question: question._id,
        answer,
        marksObtained: 0,
      });
    }

    await submission.save();

    return res.status(200).json({
      success: true,
      message: "Answer saved successfully.",
      questionId,
    });
  } catch (error) {
    console.error("Save exam answer error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while saving answer.",
    });
  }
};

// ==========================================
// SUBMIT EXAM
// ==========================================

const submitExam = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { examId } = req.params;

    const result = await getStudentExam(studentId, examId);

    if (result.error) {
      return res.status(result.status).json({
        success: false,
        message: result.error,
      });
    }

    const exam = result.exam;

    const submission = await Submission.findOne({
      student: studentId,
      exam: exam._id,
    });

    if (!submission) {
      return res.status(400).json({
        success: false,
        message: "No exam attempt found. Start the exam first.",
      });
    }

    if (submission.status !== "in_progress") {
      return res.status(409).json({
        success: false,
        message: "This exam has already been submitted.",
        totalMarksObtained: submission.totalMarksObtained,
        status: submission.status,
        submittedAt: submission.submittedAt,
      });
    }

    await evaluateAnswers(submission, exam);

    const manualQuestions = await Question.exists({
      exam: exam._id,
      questionType: {
        $in: ["short_answer", "descriptive"],
      },
    });

    return res.status(200).json({
      success: true,
      message: "Exam submitted successfully.",
      totalMarksObtained: submission.totalMarksObtained,
      status: submission.status,
      submittedAt: submission.submittedAt,
      evaluationStatus: manualQuestions
        ? "pending_teacher_evaluation"
        : "automatically_evaluated",
    });
  } catch (error) {
    console.error("Submit exam error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while submitting exam.",
    });
  }
};

module.exports = {
  startExam,
  saveAnswer,
  submitExam,
};
