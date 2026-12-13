
const fs = require("fs");
const mongoose = require("mongoose");
const { PDFParse } = require("pdf-parse");

const Subject = require("../models/Subject");
const Roadmap = require("../models/Roadmap");

const { parseSyllabusText } = require("../utils/syllabusParser");

// ==========================================
// HELPER: VALIDATE AND CLEAN MODULES
// ==========================================

const validateModules = (modules) => {
  if (!Array.isArray(modules)) {
    throw new Error("Modules must be an array.");
  }

  return modules.map((module, moduleIndex) => {
    if (!module.title || !module.title.trim()) {
      throw new Error(
        `Module ${moduleIndex + 1} must have a title.`
      );
    }

    if (!Array.isArray(module.topics)) {
      throw new Error(
        `Topics must be an array in Module ${moduleIndex + 1}.`
      );
    }

    return {
      moduleNumber: Number(module.moduleNumber) || moduleIndex + 1,
      title: module.title.trim(),
      description: module.description || "",
      order: moduleIndex + 1,

      topics: module.topics.map((topic, topicIndex) => {
        if (!topic.title || !topic.title.trim()) {
          throw new Error(
            `Topic ${topicIndex + 1} in Module ${moduleIndex + 1} needs a title.`
          );
        }

        if (
          topic.subtopics !== undefined &&
          !Array.isArray(topic.subtopics)
        ) {
          throw new Error("Subtopics must be an array.");
        }

        return {
          title: topic.title.trim(),
          description: topic.description || "",
          isImportant: Boolean(topic.isImportant),
          order: topicIndex + 1,

          subtopics: (topic.subtopics || []).map((subtopic) => {
            if (!subtopic.title || !subtopic.title.trim()) {
              throw new Error("Every subtopic needs a title.");
            }

            return {
              title: subtopic.title.trim(),
              description: subtopic.description || ""
            };
          })
        };
      })
    };
  });
};

// ==========================================
// UPLOAD AND GENERATE ROADMAP FROM PDF
// ==========================================

const uploadSyllabus = async (req, res) => {
  let parser;

  try {
    const teacherId = req.user._id;
    const subjectId = req.params.subjectId;

    // TEMPORARY DEBUGGING
    console.log("UPLOAD REQUEST RECEIVED");
    console.log("MULTER FILE:", req.file);

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a syllabus PDF."
      });
    }

    if (!mongoose.Types.ObjectId.isValid(subjectId)) {
      fs.unlinkSync(req.file.path);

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
      fs.unlinkSync(req.file.path);

      return res.status(404).json({
        success: false,
        message: "Subject not found or not assigned to you."
      });
    }

    parser = new PDFParse({
      data: new Uint8Array(
        fs.readFileSync(req.file.path)
      )
    });

    const pdfData = await parser.getText();

    const extractedText = pdfData.text
      .replace(/\r/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    await parser.destroy();
    parser = null;

    if (!extractedText) {
      fs.unlinkSync(req.file.path);

      return res.status(422).json({
        success: false,
        message:
          "No readable text found. This PDF may be scanned and require OCR."
      });
    }

    const parsedModules = parseSyllabusText(extractedText);

    let roadmap = await Roadmap.findOne({
      subject: subjectId,
      teacher: teacherId
    });

    const previousFilePath =
      roadmap?.syllabusPdf?.filePath;

    if (!roadmap) {
      roadmap = new Roadmap({
        subject: subjectId,
        teacher: teacherId
      });
    }

    roadmap.syllabusPdf = {
      originalName: req.file.originalname,
      fileName: req.file.filename,
      filePath: req.file.path,
      uploadedAt: new Date()
    };

    roadmap.modules = parsedModules;
    roadmap.status = "draft";

    await roadmap.save();

    if (
      previousFilePath &&
      previousFilePath !== req.file.path &&
      fs.existsSync(previousFilePath)
    ) {
      fs.unlinkSync(previousFilePath);
    }

    return res.status(200).json({
      success: true,

      message: parsedModules.length
        ? "Syllabus uploaded and modules generated successfully."
        : "PDF uploaded, but module headings were not detected. Please review the syllabus format.",

      subject: {
        id: subject._id,
        name: subject.name,
        code: subject.code
      },

      roadmapId: roadmap._id,
      moduleCount: parsedModules.length,
      modules: parsedModules,
      extractedText,
      characterCount: extractedText.length,
      pageCount: pdfData.total,
      status: roadmap.status
    });

  } catch (error) {
    console.error("Syllabus upload error:", error);

    if (parser) {
      await parser.destroy().catch(() => {});
    }

    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    return res.status(500).json({
      success: false,
      message:
        "Server error while uploading or processing syllabus PDF."
    });
  }
};

// ==========================================
// GET ROADMAP FOR TEACHER SUBJECT
// ==========================================

const getTeacherRoadmap = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const subjectId = req.params.subjectId;

    if (!mongoose.Types.ObjectId.isValid(subjectId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject ID."
      });
    }

    const subject = await Subject.findOne({
      _id: subjectId,
      teacher: teacherId
    }).select("name code category description");

    if (!subject) {
      return res.status(404).json({
        success: false,
        message:
          "Subject not found or not assigned to you."
      });
    }

    const roadmap = await Roadmap.findOne({
      subject: subjectId,
      teacher: teacherId
    }).lean();

    return res.status(200).json({
      success: true,
      subject,
      roadmap
    });

  } catch (error) {
    console.error("Get teacher roadmap error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching roadmap."
    });
  }
};

// ==========================================
// SAVE / EDIT ROADMAP MODULES AND TOPICS
// ==========================================

const updateTeacherRoadmap = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const subjectId = req.params.subjectId;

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
      return res.status(404).json({
        success: false,
        message:
          "Subject not found or not assigned to you."
      });
    }

    const { modules } = req.body;

    let cleanedModules;

    try {
      cleanedModules = validateModules(modules);
    } catch (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError.message
      });
    }

    let roadmap = await Roadmap.findOne({
      subject: subjectId,
      teacher: teacherId
    });

    if (!roadmap) {
      roadmap = new Roadmap({
        subject: subjectId,
        teacher: teacherId
      });
    }

    roadmap.modules = cleanedModules;
    roadmap.status = "draft";

    await roadmap.save();

    return res.status(200).json({
      success: true,
      message: "Learning roadmap saved successfully.",
      roadmap
    });

  } catch (error) {
    console.error("Update teacher roadmap error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while saving roadmap."
    });
  }
};

// ==========================================
// PUBLISH LEARNING ROADMAP
// ==========================================

const publishTeacherRoadmap = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const subjectId = req.params.subjectId;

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
      return res.status(404).json({
        success: false,
        message:
          "Subject not found or not assigned to you."
      });
    }

    const roadmap = await Roadmap.findOne({
      subject: subjectId,
      teacher: teacherId
    });

    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message:
          "Please create a roadmap before publishing."
      });
    }

    if (
      !roadmap.modules ||
      roadmap.modules.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Add at least one module before publishing."
      });
    }

    const hasInvalidModule = roadmap.modules.some(
      (module) =>
        !module.title.trim() ||
        !module.topics ||
        module.topics.length === 0 ||
        module.topics.some(
          (topic) => !topic.title.trim()
        )
    );

    if (hasInvalidModule) {
      return res.status(400).json({
        success: false,
        message:
          "Every module must have a title and at least one valid topic."
      });
    }

    roadmap.status = "published";

    await roadmap.save();

    return res.status(200).json({
      success: true,
      message:
        "Learning roadmap published successfully.",
      roadmap
    });

  } catch (error) {
    console.error("Publish roadmap error:", error);

    return res.status(500).json({
      success: false,
      message:
        "Server error while publishing roadmap."
    });
  }
};

// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
  uploadSyllabus,
  getTeacherRoadmap,
  updateTeacherRoadmap,
  publishTeacherRoadmap
};
