
const mongoose = require("mongoose");

const Roadmap = require("../models/Roadmap");
const Enrollment = require("../models/Enrollment");
const StudentProgress = require("../models/StudentProgress");

// ==========================================
// HELPER: CHECK VALID OBJECT ID
// ==========================================

const isValidId = (id) => mongoose.isValidObjectId(id);

// ==========================================
// HELPER: GET APPROVED ENROLLMENT
// ==========================================

const getApprovedEnrollment = async (studentId, subjectId) => {
  return Enrollment.findOne({
    student: studentId,
    subject: subjectId,
    status: "approved"
  });
};

// ==========================================
// HELPER: CHECK COMPLETION AND CALCULATE
// PROGRESS
// ==========================================

const synchronizeProgress = (roadmap, progress) => {
  const completedSubtopicIds = new Set(
    progress.completedSubtopics.map(String)
  );

  const completedTopicIds = new Set(
    progress.completedTopics.map(String)
  );

  const completedModuleIds = new Set();

  let totalItems = 0;
  let completedItems = 0;

  roadmap.modules.forEach((module) => {
    let moduleCompleted = true;

    module.topics.forEach((topic) => {
      let topicCompleted = true;

      if (topic.subtopics.length > 0) {
        topic.subtopics.forEach((subtopic) => {
          totalItems++;

          const completed = completedSubtopicIds.has(
            String(subtopic._id)
          );

          if (completed) {
            completedItems++;
          } else {
            topicCompleted = false;
          }
        });
      } else {
        // Topics without subtopics count as one item.
        totalItems++;

        topicCompleted = completedTopicIds.has(
          String(topic._id)
        );

        if (topicCompleted) {
          completedItems++;
        }
      }

      if (topicCompleted) {
        completedTopicIds.add(String(topic._id));
      } else {
        completedTopicIds.delete(String(topic._id));
        moduleCompleted = false;
      }
    });

    if (moduleCompleted && module.topics.length > 0) {
      completedModuleIds.add(String(module._id));
    }
  });

  progress.completedTopics = [
    ...completedTopicIds
  ];

  progress.completedModules = [
    ...completedModuleIds
  ];

  progress.overallPercentage =
    totalItems === 0
      ? 0
      : Math.round((completedItems / totalItems) * 100);

  progress.lastAccessedAt = new Date();
};

// ==========================================
// HELPER: CHECK WHETHER MODULE IS UNLOCKED
// ==========================================

const isModuleUnlocked = (modules, moduleIndex, progress) => {
  if (moduleIndex === 0) {
    return true;
  }

  const completedModules = new Set(
    progress.completedModules.map(String)
  );

  for (let i = 0; i < moduleIndex; i++) {
    if (!completedModules.has(String(modules[i]._id))) {
      return false;
    }
  }

  return true;
};

// ==========================================
// GET STUDENT ROADMAP AND PROGRESS
// ==========================================

const getStudentRoadmap = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { subjectId } = req.params;

    if (!isValidId(subjectId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject ID."
      });
    }

    const enrollment = await getApprovedEnrollment(
      studentId,
      subjectId
    );

    if (!enrollment) {
      return res.status(403).json({
        success: false,
        message: "You are not approved for this subject."
      });
    }

    const roadmap = await Roadmap.findOne({
      subject: subjectId,
      status: "published"
    })
      .populate("subject", "name code category")
      .lean();

    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message: "Published roadmap not found."
      });
    }

    let progress = await StudentProgress.findOne({
      student: studentId,
      subject: subjectId
    });

    if (!progress) {
      progress = new StudentProgress({
        student: studentId,
        subject: subjectId,
        roadmap: roadmap._id
      });
    } else if (
      String(progress.roadmap) !== String(roadmap._id)
    ) {
      // A newly created roadmap starts fresh progress.
      progress.roadmap = roadmap._id;
      progress.completedSubtopics = [];
      progress.completedTopics = [];
      progress.completedModules = [];
      progress.overallPercentage = 0;
    }

    synchronizeProgress(roadmap, progress);

    await progress.save();

    const modules = roadmap.modules.map((module, index) => {
      const unlocked = isModuleUnlocked(
        roadmap.modules,
        index,
        progress
      );

      const completed = progress.completedModules.some(
        (id) => String(id) === String(module._id)
      );

      return {
        ...module,
        isLocked: !unlocked,
        isUnlocked: unlocked,
        isCompleted: completed,
        topics: module.topics.map((topic) => ({
          ...topic,
          isCompleted: progress.completedTopics.some(
            (id) => String(id) === String(topic._id)
          ),
          subtopics: topic.subtopics.map((subtopic) => ({
            ...subtopic,
            isCompleted: progress.completedSubtopics.some(
              (id) => String(id) === String(subtopic._id)
            )
          }))
        }))
      };
    });

    return res.status(200).json({
      success: true,
      subject: roadmap.subject,
      roadmapId: roadmap._id,
      modules,
      progress: {
        completedSubtopics: progress.completedSubtopics,
        completedTopics: progress.completedTopics,
        completedModules: progress.completedModules,
        overallPercentage: progress.overallPercentage
      }
    });

  } catch (error) {
    console.error("Get student roadmap error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching student roadmap."
    });
  }
};

// ==========================================
// COMPLETE A SUBTOPIC
// ==========================================

const completeSubtopic = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { subjectId, moduleId, topicId, subtopicId } = req.params;

    const ids = [subjectId, moduleId, topicId, subtopicId];

    if (!ids.every(isValidId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid roadmap ID."
      });
    }

    const enrollment = await getApprovedEnrollment(
      studentId,
      subjectId
    );

    if (!enrollment) {
      return res.status(403).json({
        success: false,
        message: "You are not approved for this subject."
      });
    }

    const roadmap = await Roadmap.findOne({
      subject: subjectId,
      status: "published"
    });

    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message: "Published roadmap not found."
      });
    }

    const moduleIndex = roadmap.modules.findIndex(
      (module) => String(module._id) === moduleId
    );

    if (moduleIndex === -1) {
      return res.status(404).json({
        success: false,
        message: "Module not found."
      });
    }

    let progress = await StudentProgress.findOne({
      student: studentId,
      subject: subjectId
    });

    if (
      progress &&
      String(progress.roadmap) !== String(roadmap._id)
    ) {
      progress.completedSubtopics = [];
      progress.completedTopics = [];
      progress.completedModules = [];
      progress.overallPercentage = 0;
      progress.roadmap = roadmap._id;
    }

    if (!progress) {
      progress = new StudentProgress({
        student: studentId,
        subject: subjectId,
        roadmap: roadmap._id
      });
    }

    synchronizeProgress(roadmap, progress);

    if (
      !isModuleUnlocked(
        roadmap.modules,
        moduleIndex,
        progress
      )
    ) {
      return res.status(403).json({
        success: false,
        message: "Complete the previous module to unlock this module."
      });
    }

    const module = roadmap.modules[moduleIndex];

    const topic = module.topics.find(
      (item) => String(item._id) === topicId
    );

    if (!topic) {
      return res.status(404).json({
        success: false,
        message: "Topic not found."
      });
    }

    const subtopic = topic.subtopics.find(
      (item) => String(item._id) === subtopicId
    );

    if (!subtopic) {
      return res.status(404).json({
        success: false,
        message: "Subtopic not found."
      });
    }

    const alreadyCompleted = progress.completedSubtopics.some(
      (id) => String(id) === subtopicId
    );

    if (!alreadyCompleted) {
      progress.completedSubtopics.push(subtopic._id);
    }

    synchronizeProgress(roadmap, progress);

    await progress.save();

    return res.status(200).json({
      success: true,
      message: "Subtopic completed successfully.",
      progress: {
        completedSubtopics: progress.completedSubtopics,
        completedTopics: progress.completedTopics,
        completedModules: progress.completedModules,
        overallPercentage: progress.overallPercentage
      },
      moduleCompleted: progress.completedModules.some(
        (id) => String(id) === moduleId
      )
    });

  } catch (error) {
    console.error("Complete subtopic error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while updating learning progress."
    });
  }
};

// ==========================================
// COMPLETE TOPIC WITHOUT SUBTOPICS
// ==========================================

const completeTopic = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { subjectId, moduleId, topicId } = req.params;

    const ids = [subjectId, moduleId, topicId];

    if (!ids.every(isValidId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid roadmap ID."
      });
    }

    const enrollment = await getApprovedEnrollment(
      studentId,
      subjectId
    );

    if (!enrollment) {
      return res.status(403).json({
        success: false,
        message: "You are not approved for this subject."
      });
    }

    const roadmap = await Roadmap.findOne({
      subject: subjectId,
      status: "published"
    });

    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message: "Published roadmap not found."
      });
    }

    const moduleIndex = roadmap.modules.findIndex(
      (module) => String(module._id) === moduleId
    );

    if (moduleIndex === -1) {
      return res.status(404).json({
        success: false,
        message: "Module not found."
      });
    }

    let progress = await StudentProgress.findOne({
      student: studentId,
      subject: subjectId
    });

    if (
      progress &&
      String(progress.roadmap) !== String(roadmap._id)
    ) {
      progress.completedSubtopics = [];
      progress.completedTopics = [];
      progress.completedModules = [];
      progress.overallPercentage = 0;
      progress.roadmap = roadmap._id;
    }

    if (!progress) {
      progress = new StudentProgress({
        student: studentId,
        subject: subjectId,
        roadmap: roadmap._id
      });
    }

    synchronizeProgress(roadmap, progress);

    if (
      !isModuleUnlocked(
        roadmap.modules,
        moduleIndex,
        progress
      )
    ) {
      return res.status(403).json({
        success: false,
        message: "Complete the previous module to unlock this module."
      });
    }

    const module = roadmap.modules[moduleIndex];

    const topic = module.topics.find(
      (item) => String(item._id) === topicId
    );

    if (!topic) {
      return res.status(404).json({
        success: false,
        message: "Topic not found."
      });
    }

    if (topic.subtopics.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Complete all subtopics to finish this topic."
      });
    }

    if (
      !progress.completedTopics.some(
        (id) => String(id) === topicId
      )
    ) {
      progress.completedTopics.push(topic._id);
    }

    synchronizeProgress(roadmap, progress);

    await progress.save();

    return res.status(200).json({
      success: true,
      message: "Topic completed successfully.",
      progress: {
        completedTopics: progress.completedTopics,
        completedModules: progress.completedModules,
        overallPercentage: progress.overallPercentage
      }
    });

  } catch (error) {
    console.error("Complete topic error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while updating topic progress."
    });
  }
};

module.exports = {
  getStudentRoadmap,
  completeSubtopic,
  completeTopic
};
