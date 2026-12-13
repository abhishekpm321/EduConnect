
const mongoose = require("mongoose");

const Result = require("../models/Result");

// ==========================================
// GET ALL PUBLISHED RESULTS FOR STUDENT
// ==========================================

const getStudentResults = async (req, res) => {
  try {
    const results = await Result.find({
      student: req.user._id,
      published: true,
    })
      .populate({
        path: "exam",
        select: "title description totalMarks subject startDate endDate",
        populate: {
          path: "subject",
          select: "name code category",
        },
      })
      .sort({ publishedAt: -1 })
      .lean();

    const validResults = results.filter(
      (result) => result.exam
    );

    const stats = {
      totalExams: validResults.length,
      passed: validResults.filter(
        (result) => result.status === "pass"
      ).length,
      failed: validResults.filter(
        (result) => result.status === "fail"
      ).length,
      averagePercentage: validResults.length
        ? Number(
            (
              validResults.reduce(
                (total, result) => total + result.percentage,
                0
              ) / validResults.length
            ).toFixed(2)
          )
        : 0,
    };

    res.status(200).json({
      success: true,
      stats,
      count: validResults.length,
      results: validResults,
    });
  } catch (error) {
    console.error("Get student results error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while fetching your results.",
    });
  }
};

// ==========================================
// GET ONE PUBLISHED RESULT
// ==========================================

const getStudentResultDetails = async (req, res) => {
  try {
    const { resultId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(resultId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid result ID.",
      });
    }

    const result = await Result.findOne({
      _id: resultId,
      student: req.user._id,
      published: true,
    })
      .populate({
        path: "exam",
        select: "title description totalMarks subject startDate endDate",
        populate: {
          path: "subject",
          select: "name code category",
        },
      })
      .populate({
        path: "submission",
        select: "answers submittedAt",
        populate: {
          path: "answers.question",
          select: "questionText questionType options marks order",
        },
      });

    if (!result || !result.exam) {
      return res.status(404).json({
        success: false,
        message: "Published result not found.",
      });
    }

    res.status(200).json({
      success: true,
      result,
    });
  } catch (error) {
    console.error("Get student result details error:", error);

    res.status(500).json({
      success: false,
      message: "Server error while fetching result details.",
    });
  }
};

// ==========================================
// EXPORT
// ==========================================

module.exports = {
  getStudentResults,
  getStudentResultDetails,
};
