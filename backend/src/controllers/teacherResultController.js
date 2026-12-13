
const mongoose = require("mongoose");

const Exam = require("../models/Exam");
const Question = require("../models/Question");
const Submission = require("../models/Submission");
const Result = require("../models/Result");

const PASS_PERCENTAGE = 50;

const MANUAL_QUESTION_TYPES = ["short_answer", "descriptive"];

// ==========================================
// HELPER: GET EXAM OWNED BY TEACHER
// ==========================================

const getTeacherExam = async (examId, teacherId) => {
  if (!mongoose.Types.ObjectId.isValid(examId)) {
    return null;
  }

  return Exam.findOne({
    _id: examId,
    createdBy: teacherId,
  });
};

// ==========================================
// HELPER: CALCULATE RESULT
// ==========================================

const calculateResult = (submission, exam) => {
  const obtainedMarks = Math.max(
    0,
    submission.answers.reduce(
      (total, answer) =>
        total + (Number(answer.marksObtained) || 0),
      0
    )
  );

  const percentage =
    exam.totalMarks > 0
      ? Number(
          ((obtainedMarks / exam.totalMarks) * 100).toFixed(2)
        )
      : 0;

  return {
    student: submission.student,
    exam: exam._id,
    submission: submission._id,
    totalMarks: exam.totalMarks,
    obtainedMarks,
    percentage,
    status:
      percentage >= PASS_PERCENTAGE ? "pass" : "fail",
  };
};

// ==========================================
// HELPER: GET QUESTION ANSWER
// FIXED POPULATED QUESTION ID MATCHING
// ==========================================

const getSubmissionAnswer = (submission, questionId) => {
  return submission.answers.find((answer) => {
    const answerQuestionId =
      answer.question && typeof answer.question === "object"
        ? answer.question._id || answer.question
        : answer.question;

    return String(answerQuestionId) === String(questionId);
  });
};

// ==========================================
// GET ALL STUDENT SUBMISSIONS FOR AN EXAM
// ==========================================

const getExamSubmissions = async (req, res) => {
  try {
    const exam = await getTeacherExam(
      req.params.examId,
      req.user._id
    );

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Exam not found or you do not own this exam.",
      });
    }

    const questions = await Question.find({
      exam: exam._id,
    }).sort({ order: 1 });

    const submissions = await Submission.find({
      exam: exam._id,
      status: { $in: ["submitted", "evaluated"] },
    })
      .populate("student", "name email")
      .populate(
        "answers.question",
        "questionText questionType options marks order"
      )
      .sort({ submittedAt: -1 });

    // Include every exam question, even when the student
    // did not provide an answer.
    const formattedSubmissions = submissions.map(
      (submission) => {
        const formattedAnswers = questions.map((question) => {
          const existingAnswer = getSubmissionAnswer(
            submission,
            question._id
          );

          return {
            question,
            answer: existingAnswer?.answer ?? "",
            marksObtained:
              existingAnswer?.marksObtained ?? 0,
          };
        });

        return {
          ...submission.toObject(),
          answers: formattedAnswers,
        };
      }
    );

    const stats = {
      totalSubmissions: formattedSubmissions.length,

      pendingEvaluation: formattedSubmissions.filter(
        (item) => item.status === "submitted"
      ).length,

      evaluated: formattedSubmissions.filter(
        (item) => item.status === "evaluated"
      ).length,
    };

    return res.status(200).json({
      success: true,
      exam,
      questions,
      stats,
      submissions: formattedSubmissions,
    });
  } catch (error) {
    console.error("Get exam submissions error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching exam submissions.",
    });
  }
};

// ==========================================
// EVALUATE A STUDENT SUBMISSION
// ==========================================

const evaluateSubmission = async (req, res) => {
  try {
    const { examId, submissionId } = req.params;
    const { answers } = req.body;

    const exam = await getTeacherExam(
      examId,
      req.user._id
    );

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Exam not found or you do not own this exam.",
      });
    }

    if (exam.resultsPublished) {
      return res.status(400).json({
        success: false,
        message: "Published results cannot be changed.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(submissionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid submission ID.",
      });
    }

    if (!Array.isArray(answers)) {
      return res.status(400).json({
        success: false,
        message: "Answers must be provided as an array.",
      });
    }

    const submission = await Submission.findOne({
      _id: submissionId,
      exam: exam._id,
      status: { $in: ["submitted", "evaluated"] },
    });

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: "Submitted exam not found.",
      });
    }

    const manualQuestions = await Question.find({
      exam: exam._id,
      questionType: {
        $in: MANUAL_QUESTION_TYPES,
      },
    });

    const submittedMarks = new Map();

    // Validate submitted evaluation marks.
    for (const item of answers) {
      if (
        !item ||
        !mongoose.Types.ObjectId.isValid(item.questionId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid question ID.",
        });
      }

      if (
        item.marksObtained === undefined ||
        item.marksObtained === null ||
        item.marksObtained === "" ||
        !Number.isFinite(Number(item.marksObtained))
      ) {
        return res.status(400).json({
          success: false,
          message:
            "A valid mark is required for every evaluated question.",
        });
      }

      const questionId = item.questionId.toString();

      if (submittedMarks.has(questionId)) {
        return res.status(400).json({
          success: false,
          message: "Duplicate question evaluation.",
        });
      }

      submittedMarks.set(
        questionId,
        Number(item.marksObtained)
      );
    }

    // Every manual question must be evaluated.
    if (submittedMarks.size !== manualQuestions.length) {
      return res.status(400).json({
        success: false,
        message:
          "Please evaluate every short-answer and descriptive question.",
      });
    }

    // Apply marks to manual questions.
    for (const question of manualQuestions) {
      const questionId = question._id.toString();

      if (!submittedMarks.has(questionId)) {
        return res.status(400).json({
          success: false,
          message:
            "Evaluation is missing for one or more questions.",
        });
      }

      const marks = submittedMarks.get(questionId);

      if (marks < 0 || marks > question.marks) {
        return res.status(400).json({
          success: false,
          message: `Marks for question ${question.order} must be between 0 and ${question.marks}.`,
        });
      }

      const studentAnswer = getSubmissionAnswer(
        submission,
        question._id
      );

      // Create an empty answer if the student skipped
      // this question.
      if (!studentAnswer) {
        submission.answers.push({
          question: question._id,
          answer: "",
          marksObtained: marks,
        });
      } else {
        studentAnswer.marksObtained = marks;
      }
    }

    // Calculate final marks.
    const resultData = calculateResult(submission, exam);

    submission.status = "evaluated";
    submission.totalMarksObtained = resultData.obtainedMarks;
    submission.evaluatedBy = req.user._id;
    submission.evaluatedAt = new Date();

    await submission.save();

    // Create or update the unpublished result.
    const result = await Result.findOneAndUpdate(
      {
        student: submission.student,
        exam: exam._id,
      },
      {
        ...resultData,
        published: false,
        publishedAt: null,
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Student submission evaluated successfully.",
      submission,
      result,
      passingPercentage: PASS_PERCENTAGE,
    });
  } catch (error) {
    console.error("Evaluate submission error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while evaluating submission.",
    });
  }
};

// ==========================================
// GET EXAM RESULTS
// ==========================================

const getExamResults = async (req, res) => {
  try {
    const exam = await getTeacherExam(
      req.params.examId,
      req.user._id
    );

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Exam not found or you do not own this exam.",
      });
    }

    const results = await Result.find({
      exam: exam._id,
    })
      .populate("student", "name email")
      .populate("submission")
      .sort({ percentage: -1 });

    const stats = {
      totalResults: results.length,

      passed: results.filter(
        (result) => result.status === "pass"
      ).length,

      failed: results.filter(
        (result) => result.status === "fail"
      ).length,

      averagePercentage: results.length
        ? Number(
            (
              results.reduce(
                (total, result) =>
                  total + result.percentage,
                0
              ) / results.length
            ).toFixed(2)
          )
        : 0,

      published: exam.resultsPublished,
    };

    return res.status(200).json({
      success: true,
      exam,
      stats,
      results,
      passingPercentage: PASS_PERCENTAGE,
    });
  } catch (error) {
    console.error("Get exam results error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching exam results.",
    });
  }
};

// ==========================================
// PUBLISH EXAM RESULTS
// ==========================================

const publishExamResults = async (req, res) => {
  try {
    const exam = await getTeacherExam(
      req.params.examId,
      req.user._id
    );

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Exam not found or you do not own this exam.",
      });
    }

    if (exam.resultsPublished) {
      return res.status(400).json({
        success: false,
        message: "Results have already been published.",
      });
    }

    if (!["published", "closed"].includes(exam.status)) {
      return res.status(400).json({
        success: false,
        message:
          "Only published or closed exams can have results published.",
      });
    }

    const submissions = await Submission.find({
      exam: exam._id,
      status: {
        $in: ["in_progress", "submitted", "evaluated"],
      },
    });

    if (!submissions.length) {
      return res.status(400).json({
        success: false,
        message: "There are no student submissions to publish.",
      });
    }

    // Do not publish while a student is still taking the exam.
    const unfinished = submissions.filter(
      (submission) => submission.status === "in_progress"
    );

    if (unfinished.length) {
      return res.status(400).json({
        success: false,
        message:
          "Some students still have exams in progress.",
      });
    }

    const hasManualQuestions = await Question.exists({
      exam: exam._id,
      questionType: {
        $in: MANUAL_QUESTION_TYPES,
      },
    });

    // Every written submission must be evaluated first.
    if (
      hasManualQuestions &&
      submissions.some(
        (submission) => submission.status !== "evaluated"
      )
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Please evaluate all student submissions before publishing results.",
      });
    }

    const publishedAt = new Date();

    for (const submission of submissions) {
      // Automatically finalize objective-only exams.
      if (!hasManualQuestions) {
        submission.status = "evaluated";

        const resultData = calculateResult(
          submission,
          exam
        );

        submission.totalMarksObtained =
          resultData.obtainedMarks;

        if (!submission.evaluatedAt) {
          submission.evaluatedAt = publishedAt;
        }

        await submission.save();
      }

      const resultData = calculateResult(
        submission,
        exam
      );

      await Result.findOneAndUpdate(
        {
          student: submission.student,
          exam: exam._id,
        },
        {
          ...resultData,
          published: true,
          publishedAt,
        },
        {
          new: true,
          upsert: true,
          runValidators: true,
          setDefaultsOnInsert: true,
        }
      );
    }

    exam.resultsPublished = true;
    await exam.save();

    return res.status(200).json({
      success: true,
      message: "Exam results published successfully.",
      publishedCount: submissions.length,
      passingPercentage: PASS_PERCENTAGE,
    });
  } catch (error) {
    console.error("Publish exam results error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while publishing exam results.",
    });
  }
};

// ==========================================
// EXPORT
// ==========================================

module.exports = {
  getExamSubmissions,
  evaluateSubmission,
  getExamResults,
  publishExamResults,
};
