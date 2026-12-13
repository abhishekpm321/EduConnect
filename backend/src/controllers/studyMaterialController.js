
const mongoose = require("mongoose");

const Subject = require("../models/Subject");
const Enrollment = require("../models/Enrollment");
const StudyModule = require("../models/StudyModule");
const VideoProgress = require("../models/VideoProgress");

// ==========================================
// HELPERS
// ==========================================

const isValidId = (id) =>
  mongoose.isValidObjectId(id);

const isValidVideoUrl = (value) => {
  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      [
        "youtube.com",
        "www.youtube.com",
        "youtu.be",
        "vimeo.com",
        "www.vimeo.com",
        "player.vimeo.com"
      ].includes(url.hostname)
    );
  } catch {
    return false;
  }
};

const getTeacherSubject = async (subjectId, teacherId) => {
  return Subject.findOne({
    _id: subjectId,
    teacher: teacherId
  });
};

const getApprovedEnrollment = async (studentId, subjectId) => {
  return Enrollment.findOne({
    student: studentId,
    subject: subjectId,
    status: "approved"
  });
};

const getModuleVideosCompleted = async (studentId, module) => {
  if (!module.videos.length) {
    return false;
  }

  const completedCount = await VideoProgress.countDocuments({
    student: studentId,
    studyModule: module._id,
    isCompleted: true,
    isExpired: false
  });

  return completedCount === module.videos.length;
};

const isModuleUnlocked = async (
  studentId,
  modules,
  moduleIndex
) => {
  if (moduleIndex === 0) {
    return true;
  }

  for (let i = 0; i < moduleIndex; i++) {
    const completed = await getModuleVideosCompleted(
      studentId,
      modules[i]
    );

    if (!completed) {
      return false;
    }
  }

  return true;
};

const getStudentProgress = async (studentId, module) => {
  return VideoProgress.find({
    student: studentId,
    studyModule: module._id
  }).lean();
};

// ==========================================
// TEACHER: CREATE STUDY MODULE
// ==========================================

const createStudyModule = async (req, res) => {
  try {
    const { subjectId } = req.params;
    const teacherId = req.user._id;

    if (!isValidId(subjectId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject ID."
      });
    }

    const subject = await getTeacherSubject(
      subjectId,
      teacherId
    );

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: "Subject not found or not assigned to you."
      });
    }

    const { moduleNumber, title, description } = req.body;

    if (
      !Number.isInteger(Number(moduleNumber)) ||
      Number(moduleNumber) < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid module number."
      });
    }

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Module title is required."
      });
    }

    const existingModule = await StudyModule.findOne({
      subject: subjectId,
      moduleNumber: Number(moduleNumber)
    });

    if (existingModule) {
      return res.status(409).json({
        success: false,
        message: "This module number already exists."
      });
    }

    const studyModule = await StudyModule.create({
      subject: subjectId,
      teacher: teacherId,
      moduleNumber: Number(moduleNumber),
      title: title.trim(),
      description: description || "",
      order: Number(moduleNumber),
      videos: [],
      status: "draft"
    });

    return res.status(201).json({
      success: true,
      message: "Study module created successfully.",
      studyModule
    });

  } catch (error) {
    console.error("Create study module error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while creating study module."
    });
  }
};

// ==========================================
// TEACHER: GET STUDY MODULES
// ==========================================

const getTeacherStudyModules = async (req, res) => {
  try {
    const { subjectId } = req.params;
    const teacherId = req.user._id;

    if (!isValidId(subjectId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject ID."
      });
    }

    const subject = await getTeacherSubject(
      subjectId,
      teacherId
    );

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: "Subject not found or not assigned to you."
      });
    }

    const modules = await StudyModule.find({
      subject: subjectId,
      teacher: teacherId
    })
      .sort({ order: 1, moduleNumber: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      subject,
      modules
    });

  } catch (error) {
    console.error("Get teacher study modules error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching study modules."
    });
  }
};

// ==========================================
// TEACHER: ADD VIDEO TO MODULE
// ==========================================

const addStudyVideo = async (req, res) => {
  try {
    const { subjectId, moduleId } = req.params;
    const teacherId = req.user._id;

    if (!isValidId(subjectId) || !isValidId(moduleId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject or module ID."
      });
    }

    const subject = await getTeacherSubject(
      subjectId,
      teacherId
    );

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: "Subject not found or not assigned to you."
      });
    }

    const studyModule = await StudyModule.findOne({
      _id: moduleId,
      subject: subjectId,
      teacher: teacherId
    });

    if (!studyModule) {
      return res.status(404).json({
        success: false,
        message: "Study module not found."
      });
    }

    const {
      title,
      description,
      videoUrl,
      durationSeconds,
      requiredWatchPercentage,
      expiryHours
    } = req.body;

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Video title is required."
      });
    }

    if (!isValidVideoUrl(videoUrl)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid HTTPS YouTube or Vimeo video URL."
      });
    }

    if (
      !Number.isFinite(Number(durationSeconds)) ||
      Number(durationSeconds) < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid video duration in seconds."
      });
    }

    const watchPercentage =
      requiredWatchPercentage === undefined
        ? 90
        : Number(requiredWatchPercentage);

    const expiry =
      expiryHours === undefined
        ? 48
        : Number(expiryHours);

    if (
      !Number.isFinite(watchPercentage) ||
      watchPercentage < 1 ||
      watchPercentage > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Watch percentage must be between 1 and 100."
      });
    }

    if (
      !Number.isFinite(expiry) ||
      expiry < 1 ||
      expiry > 720
    ) {
      return res.status(400).json({
        success: false,
        message: "Expiry must be between 1 and 720 hours."
      });
    }

    studyModule.videos.push({
      title: title.trim(),
      description: description || "",
      videoUrl: videoUrl.trim(),
      durationSeconds: Number(durationSeconds),
      requiredWatchPercentage: watchPercentage,
      expiryHours: expiry,
      order: studyModule.videos.length + 1
    });

    await studyModule.save();

    return res.status(201).json({
      success: true,
      message: "Video added successfully.",
      studyModule
    });

  } catch (error) {
    console.error("Add study video error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while adding video."
    });
  }
};

// ==========================================
// TEACHER: UPDATE VIDEO DETAILS
// ==========================================

const updateStudyVideo = async (req, res) => {
  try {
    const { subjectId, moduleId, videoId } = req.params;
    const teacherId = req.user._id;

    if (
      !isValidId(subjectId) ||
      !isValidId(moduleId) ||
      !isValidId(videoId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject, module or video ID."
      });
    }

    const subject = await getTeacherSubject(
      subjectId,
      teacherId
    );

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: "Subject not found or not assigned to you."
      });
    }

    const studyModule = await StudyModule.findOne({
      _id: moduleId,
      subject: subjectId,
      teacher: teacherId
    });

    if (!studyModule) {
      return res.status(404).json({
        success: false,
        message: "Study module not found."
      });
    }

    const video = studyModule.videos.id(videoId);

    if (!video) {
      return res.status(404).json({
        success: false,
        message: "Video not found."
      });
    }

    const {
      title,
      description,
      videoUrl,
      durationSeconds,
      requiredWatchPercentage,
      expiryHours
    } = req.body;

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Video title is required."
      });
    }

    if (!isValidVideoUrl(videoUrl)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid HTTPS YouTube or Vimeo URL."
      });
    }

    const duration = Number(durationSeconds);
    const watchPercentage = Number(requiredWatchPercentage);
    const expiry = Number(expiryHours);

    if (
      !Number.isFinite(duration) ||
      duration < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid video duration in seconds."
      });
    }

    if (
      !Number.isFinite(watchPercentage) ||
      watchPercentage < 1 ||
      watchPercentage > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Watch percentage must be between 1 and 100."
      });
    }

    if (
      !Number.isFinite(expiry) ||
      expiry < 1 ||
      expiry > 720
    ) {
      return res.status(400).json({
        success: false,
        message: "Expiry must be between 1 and 720 hours."
      });
    }

    video.title = title.trim();
    video.description = description || "";
    video.videoUrl = videoUrl.trim();
    video.durationSeconds = duration;
    video.requiredWatchPercentage = watchPercentage;
    video.expiryHours = expiry;

    await studyModule.save();

    return res.status(200).json({
      success: true,
      message: "Video updated successfully.",
      video
    });

  } catch (error) {
    console.error("Update study video error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while updating video."
    });
  }
};

// ==========================================
// TEACHER: UPDATE MODULE DETAILS
// ==========================================

const updateStudyModule = async (req, res) => {
  try {
    const { subjectId, moduleId } = req.params;
    const teacherId = req.user._id;

    if (!isValidId(subjectId) || !isValidId(moduleId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject or module ID."
      });
    }

    const subject = await getTeacherSubject(
      subjectId,
      teacherId
    );

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: "Subject not found or not assigned to you."
      });
    }

    const studyModule = await StudyModule.findOne({
      _id: moduleId,
      subject: subjectId,
      teacher: teacherId
    });

    if (!studyModule) {
      return res.status(404).json({
        success: false,
        message: "Study module not found."
      });
    }

    const { title, description, moduleNumber } = req.body;

    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim()) {
        return res.status(400).json({
          success: false,
          message: "Module title cannot be empty."
        });
      }

      studyModule.title = title.trim();
    }

    if (description !== undefined) {
      studyModule.description = description;
    }

    if (moduleNumber !== undefined) {
      const number = Number(moduleNumber);

      if (!Number.isInteger(number) || number < 1) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid module number."
        });
      }

      const duplicate = await StudyModule.findOne({
        subject: subjectId,
        moduleNumber: number,
        _id: { $ne: moduleId }
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "This module number already exists."
        });
      }

      studyModule.moduleNumber = number;
      studyModule.order = number;
    }

    await studyModule.save();

    return res.status(200).json({
      success: true,
      message: "Study module updated successfully.",
      studyModule
    });

  } catch (error) {
    console.error("Update study module error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while updating study module."
    });
  }
};

// ==========================================
// TEACHER: DELETE VIDEO
// ==========================================

const deleteStudyVideo = async (req, res) => {
  try {
    const { subjectId, moduleId, videoId } = req.params;
    const teacherId = req.user._id;

    if (
      !isValidId(subjectId) ||
      !isValidId(moduleId) ||
      !isValidId(videoId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid ID."
      });
    }

    const studyModule = await StudyModule.findOne({
      _id: moduleId,
      subject: subjectId,
      teacher: teacherId
    });

    if (!studyModule) {
      return res.status(404).json({
        success: false,
        message: "Study module not found."
      });
    }

    const video = studyModule.videos.id(videoId);

    if (!video) {
      return res.status(404).json({
        success: false,
        message: "Video not found."
      });
    }

    video.deleteOne();

    await studyModule.save();

    await VideoProgress.deleteMany({
      studyModule: moduleId,
      videoId
    });

    return res.status(200).json({
      success: true,
      message: "Video deleted successfully."
    });

  } catch (error) {
    console.error("Delete study video error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while deleting video."
    });
  }
};

// ==========================================
// TEACHER: DELETE STUDY MODULE
// ==========================================

const deleteStudyModule = async (req, res) => {
  try {
    const { subjectId, moduleId } = req.params;
    const teacherId = req.user._id;

    if (!isValidId(subjectId) || !isValidId(moduleId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject or module ID."
      });
    }

    const studyModule = await StudyModule.findOneAndDelete({
      _id: moduleId,
      subject: subjectId,
      teacher: teacherId
    });

    if (!studyModule) {
      return res.status(404).json({
        success: false,
        message: "Study module not found."
      });
    }

    await VideoProgress.deleteMany({
      studyModule: moduleId
    });

    return res.status(200).json({
      success: true,
      message: "Study module deleted successfully."
    });

  } catch (error) {
    console.error("Delete study module error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while deleting study module."
    });
  }
};

// ==========================================
// TEACHER: PUBLISH STUDY MODULE
// ==========================================

const publishStudyModule = async (req, res) => {
  try {
    const { subjectId, moduleId } = req.params;
    const teacherId = req.user._id;

    if (!isValidId(subjectId) || !isValidId(moduleId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject or module ID."
      });
    }

    const studyModule = await StudyModule.findOne({
      _id: moduleId,
      subject: subjectId,
      teacher: teacherId
    });

    if (!studyModule) {
      return res.status(404).json({
        success: false,
        message: "Study module not found."
      });
    }

    if (!studyModule.videos.length) {
      return res.status(400).json({
        success: false,
        message: "Add at least one video before publishing."
      });
    }

    studyModule.status = "published";

    await studyModule.save();

    return res.status(200).json({
      success: true,
      message: "Study module published successfully.",
      studyModule
    });

  } catch (error) {
    console.error("Publish study module error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while publishing study module."
    });
  }
};

// ==========================================
// STUDENT: GET PUBLISHED STUDY MATERIALS
// ==========================================

const getStudentStudyMaterials = async (req, res) => {
  try {
    const { subjectId } = req.params;
    const studentId = req.user._id;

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

    const modules = await StudyModule.find({
      subject: subjectId,
      status: "published"
    })
      .sort({ order: 1, moduleNumber: 1 })
      .lean();

    const result = [];

    for (let index = 0; index < modules.length; index++) {
      const module = modules[index];

      const unlocked = await isModuleUnlocked(
        studentId,
        modules,
        index
      );

      const progressRecords = await getStudentProgress(
        studentId,
        module
      );

      const progressMap = new Map(
        progressRecords.map((item) => [
          String(item.videoId),
          item
        ])
      );

      const videos = module.videos.map((video) => {
        const progress = progressMap.get(
          String(video._id)
        );

        const expired = progress
          ? (
              progress.isExpired ||
              (
                !progress.isCompleted &&
                progress.expiresAt &&
                new Date(progress.expiresAt) <= new Date()
              )
            )
          : false;

        const completed = Boolean(
          progress?.isCompleted && !expired
        );

        return {
          _id: video._id,
          title: video.title,
          description: video.description,
          durationSeconds: video.durationSeconds,
          requiredWatchPercentage: video.requiredWatchPercentage,
          expiryHours: video.expiryHours,
          order: video.order,
          videoUrl: unlocked ? video.videoUrl : null,
          isCompleted: completed,
          isExpired: Boolean(expired),
          watchedSeconds: progress?.watchedSeconds || 0,
          completionPercentage: progress?.completionPercentage || 0,
          startedAt: progress?.startedAt || null,
          expiresAt: progress?.expiresAt || null
        };
      });

      const moduleCompleted =
        videos.length > 0 &&
        videos.every((video) => video.isCompleted);

      result.push({
        _id: module._id,
        moduleNumber: module.moduleNumber,
        title: module.title,
        description: module.description,
        order: module.order,
        isUnlocked: unlocked,
        isLocked: !unlocked,
        isCompleted: moduleCompleted,
        videos
      });
    }

    return res.status(200).json({
      success: true,
      modules: result
    });

  } catch (error) {
    console.error("Get student study materials error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching study materials."
    });
  }
};

// ==========================================
// STUDENT: OPEN VIDEO AND START EXPIRY
// ==========================================

const openStudyVideo = async (req, res) => {
  try {
    const { subjectId, moduleId, videoId } = req.params;
    const studentId = req.user._id;

    if (
      !isValidId(subjectId) ||
      !isValidId(moduleId) ||
      !isValidId(videoId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject, module or video ID."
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

    const modules = await StudyModule.find({
      subject: subjectId,
      status: "published"
    }).sort({ order: 1, moduleNumber: 1 });

    const moduleIndex = modules.findIndex(
      (item) => String(item._id) === moduleId
    );

    if (moduleIndex === -1) {
      return res.status(404).json({
        success: false,
        message: "Published study module not found."
      });
    }

    const unlocked = await isModuleUnlocked(
      studentId,
      modules,
      moduleIndex
    );

    if (!unlocked) {
      return res.status(403).json({
        success: false,
        message: "Complete the previous module to unlock this module."
      });
    }

    const studyModule = modules[moduleIndex];
    const video = studyModule.videos.id(videoId);

    if (!video) {
      return res.status(404).json({
        success: false,
        message: "Video not found."
      });
    }

    let progress = await VideoProgress.findOne({
      student: studentId,
      videoId
    });

    if (!progress) {
      const now = new Date();

      progress = await VideoProgress.create({
        student: studentId,
        subject: subjectId,
        studyModule: moduleId,
        videoId,
        startedAt: now,
        expiresAt: new Date(
          now.getTime() + video.expiryHours * 60 * 60 * 1000
        ),
        requiredWatchPercentage: video.requiredWatchPercentage
      });
    }

    if (
      !progress.isCompleted &&
      progress.expiresAt &&
      new Date(progress.expiresAt) <= new Date()
    ) {
      progress.isExpired = true;
      await progress.save();

      return res.status(410).json({
        success: false,
        message: "This video has expired. Please contact your teacher."
      });
    }

    if (progress.isExpired) {
      return res.status(410).json({
        success: false,
        message: "This video has expired. Please contact your teacher."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Video opened successfully.",
      video: {
        _id: video._id,
        title: video.title,
        description: video.description,
        videoUrl: video.videoUrl,
        durationSeconds: video.durationSeconds,
        requiredWatchPercentage: video.requiredWatchPercentage
      },
      progress: {
        startedAt: progress.startedAt,
        expiresAt: progress.expiresAt,
        watchedSeconds: progress.watchedSeconds,
        lastPositionSeconds: progress.lastPositionSeconds,
        completionPercentage: progress.completionPercentage,
        isCompleted: progress.isCompleted,
        isExpired: progress.isExpired
      }
    });

  } catch (error) {
    console.error("Open study video error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while opening video."
    });
  }
};

// ==========================================
// STUDENT: UPDATE VIDEO WATCH PROGRESS
// ==========================================

const updateVideoProgress = async (req, res) => {
  try {
    const { subjectId, moduleId, videoId } = req.params;
    const studentId = req.user._id;

    if (
      !isValidId(subjectId) ||
      !isValidId(moduleId) ||
      !isValidId(videoId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid ID."
      });
    }

    const currentTime = Number(req.body.currentTime);

    if (
      !Number.isFinite(currentTime) ||
      currentTime < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid playback position."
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

    const studyModule = await StudyModule.findOne({
      _id: moduleId,
      subject: subjectId,
      status: "published"
    });

    if (!studyModule) {
      return res.status(404).json({
        success: false,
        message: "Study module not found."
      });
    }

    const video = studyModule.videos.id(videoId);

    if (!video) {
      return res.status(404).json({
        success: false,
        message: "Video not found."
      });
    }

    const modules = await StudyModule.find({
      subject: subjectId,
      status: "published"
    }).sort({ order: 1, moduleNumber: 1 });

    const moduleIndex = modules.findIndex(
      (item) => String(item._id) === moduleId
    );

    const unlocked = await isModuleUnlocked(
      studentId,
      modules,
      moduleIndex
    );

    if (!unlocked) {
      return res.status(403).json({
        success: false,
        message: "This module is locked."
      });
    }

    const progress = await VideoProgress.findOne({
      student: studentId,
      subject: subjectId,
      studyModule: moduleId,
      videoId
    });

    if (!progress) {
      return res.status(400).json({
        success: false,
        message: "Open the video before updating progress."
      });
    }

    if (progress.isCompleted) {
      return res.status(200).json({
        success: true,
        message: "Video is already completed.",
        progress
      });
    }

    if (
      progress.isExpired ||
      !progress.expiresAt ||
      new Date(progress.expiresAt) <= new Date()
    ) {
      progress.isExpired = true;
      await progress.save();

      return res.status(410).json({
        success: false,
        message: "Video expired before completion."
      });
    }

    if (currentTime > video.durationSeconds + 2) {
      return res.status(400).json({
        success: false,
        message: "Playback position exceeds video duration."
      });
    }

    const now = new Date();

    const elapsedSeconds = Math.max(
      0,
      (now.getTime() - progress.updatedAt.getTime()) / 1000
    );

    const previousPosition = progress.lastPositionSeconds || 0;

    const forwardDifference = Math.max(
      0,
      currentTime - previousPosition
    );

    const maximumAllowedJump = elapsedSeconds * 1.5 + 3;

    if (forwardDifference > maximumAllowedJump) {
      return res.status(400).json({
        success: false,
        message: "Unusually large playback jump detected. Continue watching normally."
      });
    }

    progress.watchedSeconds = Math.min(
      video.durationSeconds,
      progress.watchedSeconds + forwardDifference
    );

    progress.lastPositionSeconds = Math.max(
      previousPosition,
      Math.min(currentTime, video.durationSeconds)
    );

    const requiredSeconds =
      video.durationSeconds *
      (video.requiredWatchPercentage / 100);

    progress.completionPercentage = Math.min(
      100,
      Math.round(
        (progress.watchedSeconds / video.durationSeconds) * 100
      )
    );

    if (progress.watchedSeconds >= requiredSeconds) {
      progress.isCompleted = true;
      progress.completedAt = now;
      progress.completionPercentage = 100;
    }

    await progress.save();

    const moduleCompleted = await getModuleVideosCompleted(
      studentId,
      studyModule
    );

    return res.status(200).json({
      success: true,
      message: progress.isCompleted
        ? "Video completed successfully."
        : "Video progress updated.",
      progress: {
        watchedSeconds: progress.watchedSeconds,
        lastPositionSeconds: progress.lastPositionSeconds,
        completionPercentage: progress.completionPercentage,
        requiredWatchPercentage: video.requiredWatchPercentage,
        isCompleted: progress.isCompleted,
        expiresAt: progress.expiresAt
      },
      moduleCompleted
    });

  } catch (error) {
    console.error("Update video progress error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while updating video progress."
    });
  }
};

// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
  createStudyModule,
  getTeacherStudyModules,
  addStudyVideo,
  updateStudyVideo,
  updateStudyModule,
  deleteStudyVideo,
  deleteStudyModule,
  publishStudyModule,
  getStudentStudyMaterials,
  openStudyVideo,
  updateVideoProgress
};
