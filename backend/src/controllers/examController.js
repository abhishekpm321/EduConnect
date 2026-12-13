
const mongoose = require("mongoose");

const Exam = require("../models/Exam");
const Question = require("../models/Question");
const Subject = require("../models/Subject");

// ==========================================
// COMMON HELPERS
// ==========================================

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const getTeacherExam = async (examId, teacherId) => {
  if (!isValidId(examId)) return null;

  return Exam.findOne({
    _id: examId,
    createdBy: teacherId,
  });
};

const validateQuestion = (data) => {
  const {
    questionText,
    questionType,
    options,
    correctAnswer,
    marks,
  } = data;

  if (!questionText || questionText.trim().length < 3) {
    return "Question must contain at least 3 characters.";
  }

  if (
    !["mcq", "true_false", "short_answer", "descriptive"].includes(
      questionType
    )
  ) {
    return "Invalid question type.";
  }

  if (!Number.isFinite(Number(marks)) || Number(marks) <= 0) {
    return "Question marks must be greater than zero.";
  }

  if (questionType === "mcq") {
    if (!Array.isArray(options) || options.length < 2) {
      return "MCQ questions must have at least two options.";
    }

    if (options.some((option) => !String(option).trim())) {
      return "MCQ options cannot be empty.";
    }

    if (!correctAnswer || !options.includes(correctAnswer)) {
      return "Select a valid correct answer from the options.";
    }
  }

  if (
    questionType === "true_false" &&
    !["true", "false"].includes(String(correctAnswer).toLowerCase())
  ) {
    return "True/False questions require a correct answer.";
  }

  return null;
};

// ==========================================
// GET ALL TEACHER EXAMS
// ==========================================

const getTeacherExams = async (req, res) => {
  try {
    const exams = await Exam.find({
      createdBy: req.user._id,
    })
      .populate("subject", "name code category")
      .sort({ createdAt: -1 })
      .lean();

    const stats = {
      totalExams: exams.length,
      draftExams: exams.filter((e) => e.status === "draft").length,
      publishedExams: exams.filter((e) => e.status === "published").length,
      closedExams: exams.filter((e) => e.status === "closed").length,
    };

    res.status(200).json({
      success: true,
      stats,
      exams,
    });
  } catch (error) {
    console.error("Get teacher exams error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch exams.",
    });
  }
};

// ==========================================
// CREATE EXAM
// ==========================================

const createExam = async (req, res) => {
  try {
    const {
      title,
      description,
      subject,
      duration,
      totalMarks,
      negativeMarking,
      startDate,
      endDate,
    } = req.body;

    if (
      !title ||
      title.trim().length < 3 ||
      title.trim().length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Exam title must contain 3 to 100 characters.",
      });
    }

    if (!isValidId(subject)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid subject.",
      });
    }

    const assignedSubject = await Subject.findOne({
      _id: subject,
      teacher: req.user._id,
    });

    if (!assignedSubject) {
      return res.status(403).json({
        success: false,
        message: "You are not assigned to this subject.",
      });
    }

    const examDuration = Number(duration);
    const marks = Number(totalMarks);
    const negative = Number(negativeMarking || 0);
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (!Number.isFinite(examDuration) || examDuration < 1) {
      return res.status(400).json({
        success: false,
        message: "Duration must be at least one minute.",
      });
    }

    if (!Number.isFinite(marks) || marks < 1) {
      return res.status(400).json({
        success: false,
        message: "Total marks must be at least one.",
      });
    }

    if (!Number.isFinite(negative) || negative < 0) {
      return res.status(400).json({
        success: false,
        message: "Negative marking cannot be negative.",
      });
    }

    if (
      !startDate ||
      !endDate ||
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      end <= start
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid exam dates. End date must be after start date.",
      });
    }

    const exam = await Exam.create({
      title: title.trim(),
      description: description || "",
      subject,
      createdBy: req.user._id,
      duration: examDuration,
      totalMarks: marks,
      negativeMarking: negative,
      startDate: start,
      endDate: end,
      status: "draft",
    });

    const populatedExam = await Exam.findById(exam._id)
      .populate("subject", "name code category");

    res.status(201).json({
      success: true,
      message: "Exam created successfully.",
      exam: populatedExam,
    });
  } catch (error) {
    console.error("Create exam error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to create exam.",
    });
  }
};

// ==========================================
// GET ONE EXAM WITH QUESTIONS
// ==========================================

const getTeacherExamDetails = async (req, res) => {
  try {
    const exam = await getTeacherExam(
      req.params.id,
      req.user._id
    );

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Exam not found.",
      });
    }

    const questions = await Question.find({
      exam: exam._id,
    }).sort({ order: 1, createdAt: 1 });

    res.status(200).json({
      success: true,
      exam,
      questions,
    });
  } catch (error) {
    console.error("Get exam details error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch exam details.",
    });
  }
};

// ==========================================
// UPDATE DRAFT EXAM
// ==========================================

const updateExam = async (req, res) => {
  try {
    const exam = await getTeacherExam(
      req.params.id,
      req.user._id
    );

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Exam not found.",
      });
    }

    if (exam.status !== "draft") {
      return res.status(400).json({
        success: false,
        message: "Only draft exams can be updated.",
      });
    }

    const {
      title,
      description,
      subject,
      duration,
      totalMarks,
      negativeMarking,
      startDate,
      endDate,
    } = req.body;

    const nextTitle = title !== undefined ? title.trim() : exam.title;
    const nextDuration =
      duration !== undefined ? Number(duration) : exam.duration;
    const nextMarks =
      totalMarks !== undefined ? Number(totalMarks) : exam.totalMarks;
    const nextNegative =
      negativeMarking !== undefined
        ? Number(negativeMarking)
        : exam.negativeMarking;
    const nextStart = startDate ? new Date(startDate) : exam.startDate;
    const nextEnd = endDate ? new Date(endDate) : exam.endDate;

    if (nextTitle.length < 3 || nextTitle.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Exam title must contain 3 to 100 characters.",
      });
    }

    if (
      !Number.isFinite(nextDuration) ||
      nextDuration < 1 ||
      !Number.isFinite(nextMarks) ||
      nextMarks < 1 ||
      !Number.isFinite(nextNegative) ||
      nextNegative < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter valid duration and marks.",
      });
    }

    if (
      Number.isNaN(nextStart.getTime()) ||
      Number.isNaN(nextEnd.getTime()) ||
      nextEnd <= nextStart
    ) {
      return res.status(400).json({
        success: false,
        message: "End date must be after start date.",
      });
    }

    if (subject !== undefined) {
      if (!isValidId(subject)) {
        return res.status(400).json({
          success: false,
          message: "Invalid subject.",
        });
      }

      const assignedSubject = await Subject.findOne({
        _id: subject,
        teacher: req.user._id,
      });

      if (!assignedSubject) {
        return res.status(403).json({
          success: false,
          message: "You are not assigned to this subject.",
        });
      }

      exam.subject = subject;
    }

    const questions = await Question.find({ exam: exam._id });
    const questionMarks = questions.reduce(
      (total, question) => total + question.marks,
      0
    );

    if (questionMarks > nextMarks) {
      return res.status(400).json({
        success: false,
        message: "Total exam marks cannot be less than the existing question marks.",
      });
    }

    exam.title = nextTitle;
    exam.description =
      description !== undefined ? description : exam.description;
    exam.duration = nextDuration;
    exam.totalMarks = nextMarks;
    exam.negativeMarking = nextNegative;
    exam.startDate = nextStart;
    exam.endDate = nextEnd;

    await exam.save();

    res.status(200).json({
      success: true,
      message: "Exam updated successfully.",
      exam,
    });
  } catch (error) {
    console.error("Update exam error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to update exam.",
    });
  }
};

// ==========================================
// DELETE DRAFT EXAM
// ==========================================

const deleteExam = async (req, res) => {
  try {
    const exam = await getTeacherExam(
      req.params.id,
      req.user._id
    );

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Exam not found.",
      });
    }

    if (exam.status !== "draft") {
      return res.status(400).json({
        success: false,
        message: "Only draft exams can be deleted.",
      });
    }

    await Question.deleteMany({ exam: exam._id });
    await Exam.findByIdAndDelete(exam._id);

    res.status(200).json({
      success: true,
      message: "Exam deleted successfully.",
    });
  } catch (error) {
    console.error("Delete exam error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to delete exam.",
    });
  }
};

// ==========================================
// ADD QUESTION
// ==========================================

const addQuestion = async (req, res) => {
  try {
    const exam = await getTeacherExam(
      req.params.id,
      req.user._id
    );

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Exam not found.",
      });
    }

    if (exam.status !== "draft") {
      return res.status(400).json({
        success: false,
        message: "Questions can only be added to draft exams.",
      });
    }

    const validationError = validateQuestion(req.body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const existingQuestions = await Question.find({
      exam: exam._id,
    });

    const currentMarks = existingQuestions.reduce(
      (total, question) => total + question.marks,
      0
    );

    const marks = Number(req.body.marks);

    if (currentMarks + marks > exam.totalMarks) {
      return res.status(400).json({
        success: false,
        message: "Question marks exceed the exam total marks.",
      });
    }

    const question = await Question.create({
      exam: exam._id,
      questionText: req.body.questionText.trim(),
      questionType: req.body.questionType,
      options: req.body.questionType === "mcq" ? req.body.options : [],
      correctAnswer: req.body.correctAnswer || "",
      marks,
      order: existingQuestions.length + 1,
    });

    res.status(201).json({
      success: true,
      message: "Question added successfully.",
      question,
    });
  } catch (error) {
    console.error("Add question error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to add question.",
    });
  }
};

// ==========================================
// UPDATE QUESTION
// ==========================================

const updateQuestion = async (req, res) => {
  try {
    const exam = await getTeacherExam(
      req.params.id,
      req.user._id
    );

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Exam not found.",
      });
    }

    if (exam.status !== "draft") {
      return res.status(400).json({
        success: false,
        message: "Only draft exam questions can be updated.",
      });
    }

    if (!isValidId(req.params.questionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid question ID.",
      });
    }

    const question = await Question.findOne({
      _id: req.params.questionId,
      exam: exam._id,
    });

    if (!question) {
      return res.status(404).json({
        success: false,
        message: "Question not found.",
      });
    }

    const data = {
      questionText:
        req.body.questionText !== undefined
          ? req.body.questionText
          : question.questionText,
      questionType:
        req.body.questionType !== undefined
          ? req.body.questionType
          : question.questionType,
      options:
        req.body.options !== undefined
          ? req.body.options
          : question.options,
      correctAnswer:
        req.body.correctAnswer !== undefined
          ? req.body.correctAnswer
          : question.correctAnswer,
      marks:
        req.body.marks !== undefined
          ? req.body.marks
          : question.marks,
    };

    const validationError = validateQuestion(data);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const otherQuestions = await Question.find({
      exam: exam._id,
      _id: { $ne: question._id },
    });

    const otherMarks = otherQuestions.reduce(
      (total, item) => total + item.marks,
      0
    );

    if (otherMarks + Number(data.marks) > exam.totalMarks) {
      return res.status(400).json({
        success: false,
        message: "Question marks exceed the exam total marks.",
      });
    }

    question.questionText = data.questionText.trim();
    question.questionType = data.questionType;
    question.options =
      data.questionType === "mcq" ? data.options : [];
    question.correctAnswer = data.correctAnswer || "";
    question.marks = Number(data.marks);

    await question.save();

    res.status(200).json({
      success: true,
      message: "Question updated successfully.",
      question,
    });
  } catch (error) {
    console.error("Update question error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to update question.",
    });
  }
};

// ==========================================
// DELETE QUESTION
// ==========================================

const deleteQuestion = async (req, res) => {
  try {
    const exam = await getTeacherExam(
      req.params.id,
      req.user._id
    );

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Exam not found.",
      });
    }

    if (exam.status !== "draft") {
      return res.status(400).json({
        success: false,
        message: "Only draft exam questions can be deleted.",
      });
    }

    if (!isValidId(req.params.questionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid question ID.",
      });
    }

    const question = await Question.findOneAndDelete({
      _id: req.params.questionId,
      exam: exam._id,
    });

    if (!question) {
      return res.status(404).json({
        success: false,
        message: "Question not found.",
      });
    }

    res.status(200).json({
      success: true,
      message: "Question deleted successfully.",
    });
  } catch (error) {
    console.error("Delete question error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to delete question.",
    });
  }
};

// ==========================================
// PUBLISH EXAM
// ==========================================

const publishExam = async (req, res) => {
  try {
    const exam = await getTeacherExam(
      req.params.id,
      req.user._id
    );

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Exam not found.",
      });
    }

    if (exam.status !== "draft") {
      return res.status(400).json({
        success: false,
        message: "Only draft exams can be published.",
      });
    }

    const questions = await Question.find({
      exam: exam._id,
    });

    if (!questions.length) {
      return res.status(400).json({
        success: false,
        message: "Add at least one question before publishing.",
      });
    }

    const questionMarks = questions.reduce(
      (total, question) => total + question.marks,
      0
    );

    if (questionMarks !== exam.totalMarks) {
      return res.status(400).json({
        success: false,
        message: `Question marks must add up to ${exam.totalMarks}. Current total: ${questionMarks}.`,
      });
    }

    if (new Date(exam.endDate) <= new Date()) {
      return res.status(400).json({
        success: false,
        message: "Cannot publish an exam whose end date has passed.",
      });
    }

    exam.status = "published";
    await exam.save();

    res.status(200).json({
      success: true,
      message: "Exam published successfully.",
      exam,
    });
  } catch (error) {
    console.error("Publish exam error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to publish exam.",
    });
  }
};

// ==========================================
// CLOSE EXAM
// ==========================================

const closeExam = async (req, res) => {
  try {
    const exam = await getTeacherExam(
      req.params.id,
      req.user._id
    );

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Exam not found.",
      });
    }

    if (exam.status !== "published") {
      return res.status(400).json({
        success: false,
        message: "Only published exams can be closed.",
      });
    }

    exam.status = "closed";
    await exam.save();

    res.status(200).json({
      success: true,
      message: "Exam closed successfully.",
      exam,
    });
  } catch (error) {
    console.error("Close exam error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to close exam.",
    });
  }
};

// ==========================================
// EXPORT
// ==========================================

module.exports = {
  getTeacherExams,
  createExam,
  getTeacherExamDetails,
  updateExam,
  deleteExam,
  addQuestion,
  updateQuestion,
  deleteQuestion,
  publishExam,
  closeExam,
};
