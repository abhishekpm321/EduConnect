
const mongoose = require("mongoose");

const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const Enrollment = require("../models/Enrollment");
const Subject = require("../models/Subject");
const User = require("../models/User");

// ==========================================
// SHARED HELPERS
// ==========================================

// Check whether a student is enrolled in an active
// subject assigned to the specified teacher.
const isEligibleStudent = async (teacherId, studentId) => {
  const assignedSubjects = await Subject.find({
    teacher: teacherId,
    status: "active",
  }).distinct("_id");

  if (assignedSubjects.length === 0) {
    return false;
  }

  const enrollment = await Enrollment.findOne({
    student: studentId,
    subject: { $in: assignedSubjects },
    status: "approved",
  });

  return Boolean(enrollment);
};

// Check whether the logged-in user belongs to a conversation.
const getAccessibleConversation = async (conversationId, userId) => {
  return Conversation.findOne({
    _id: conversationId,
    $or: [
      { teacher: userId },
      { members: userId },
    ],
  });
};

// Emit an event to all users inside a conversation.
const emitToConversation = (req, conversationId, event, data) => {
  const io = req.app.get("io");

  if (io) {
    io.to(`conversation:${conversationId}`).emit(event, data);
  }
};

// Notify individual conversation members.
const notifyConversationMembers = (req, conversation, event, data) => {
  const io = req.app.get("io");

  if (!io) return;

  const memberIds = new Set([
    conversation.teacher.toString(),
    ...(conversation.members || []).map((member) =>
      member.toString()
    ),
  ]);

  memberIds.forEach((memberId) => {
    io.to(`user:${memberId}`).emit(event, data);
  });
};

// ==========================================
// TEACHER: GET ELIGIBLE CHAT STUDENTS
// ==========================================

const getChatStudents = async (req, res) => {
  try {
    const subjects = await Subject.find({
      teacher: req.user._id,
      status: "active",
    }).distinct("_id");

    const enrollments = await Enrollment.find({
      subject: { $in: subjects },
      status: "approved",
    })
      .populate("student", "name email")
      .populate("subject", "name code");

    const studentsMap = new Map();

    enrollments.forEach((enrollment) => {
      if (!enrollment.student || !enrollment.subject) return;

      const studentId = enrollment.student._id.toString();

      if (!studentsMap.has(studentId)) {
        studentsMap.set(studentId, {
          _id: studentId,
          name: enrollment.student.name,
          email: enrollment.student.email,
          subjects: [],
        });
      }

      studentsMap.get(studentId).subjects.push(enrollment.subject);
    });

    return res.status(200).json({
      success: true,
      students: Array.from(studentsMap.values()),
    });
  } catch (error) {
    console.error("Get chat students error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch chat students.",
    });
  }
};

// ==========================================
// TEACHER: GET CONVERSATIONS
// ==========================================

const getTeacherConversations = async (req, res) => {
  try {
    const conversations = await Conversation.find({
      teacher: req.user._id,
    })
      .populate("teacher", "name email")
      .populate("student", "name email")
      .populate("members", "name email role")
      .sort({ lastMessageAt: -1, updatedAt: -1 });

    return res.status(200).json({
      success: true,
      conversations,
    });
  } catch (error) {
    console.error("Get teacher conversations error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch conversations.",
    });
  }
};

// ==========================================
// STUDENT: GET ELIGIBLE CHAT TEACHERS
// ==========================================

const getStudentChatTeachers = async (req, res) => {
  try {
    const enrollments = await Enrollment.find({
      student: req.user._id,
      status: "approved",
    }).populate("subject", "name code status");

    const subjectIds = enrollments
      .filter(
        (enrollment) =>
          enrollment.subject &&
          enrollment.subject.status === "active"
      )
      .map((enrollment) => enrollment.subject._id);

    if (subjectIds.length === 0) {
      return res.status(200).json({
        success: true,
        teachers: [],
      });
    }

    const subjects = await Subject.find({
      _id: { $in: subjectIds },
      status: "active",
    }).populate("teacher", "name email role status");

    const teachersMap = new Map();

    subjects.forEach((subject) => {
      const teacher = subject.teacher;

      if (
        !teacher ||
        teacher.role !== "teacher" ||
        teacher.status !== "active"
      ) {
        return;
      }

      const teacherId = teacher._id.toString();

      if (!teachersMap.has(teacherId)) {
        teachersMap.set(teacherId, {
          _id: teacherId,
          name: teacher.name,
          email: teacher.email,
          subjects: [],
        });
      }

      teachersMap.get(teacherId).subjects.push({
        _id: subject._id,
        name: subject.name,
        code: subject.code,
      });
    });

    return res.status(200).json({
      success: true,
      teachers: Array.from(teachersMap.values()),
    });
  } catch (error) {
    console.error("Get student chat teachers error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch chat teachers.",
    });
  }
};

// ==========================================
// STUDENT: GET CONVERSATIONS
// ==========================================

const getStudentConversations = async (req, res) => {
  try {
    const conversations = await Conversation.find({
      members: req.user._id,
    })
      .populate("teacher", "name email")
      .populate("student", "name email")
      .populate("members", "name email role")
      .sort({ lastMessageAt: -1, updatedAt: -1 });

    return res.status(200).json({
      success: true,
      conversations,
    });
  } catch (error) {
    console.error("Get student conversations error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch conversations.",
    });
  }
};

// ==========================================
// TEACHER: CREATE PERSONAL CHAT
// ==========================================

const createPersonalChat = async (req, res) => {
  try {
    const { studentId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({
        success: false,
        message: "Valid student ID is required.",
      });
    }

    const eligible = await isEligibleStudent(
      req.user._id,
      studentId
    );

    if (!eligible) {
      return res.status(403).json({
        success: false,
        message: "This student is not eligible for your chat.",
      });
    }

    let conversation = await Conversation.findOne({
      type: "personal",
      teacher: req.user._id,
      student: studentId,
    });

    let created = false;

    if (!conversation) {
      try {
        conversation = await Conversation.create({
          type: "personal",
          teacher: req.user._id,
          student: studentId,
          members: [req.user._id, studentId],
          createdBy: req.user._id,
        });

        created = true;
      } catch (error) {
        if (error.code !== 11000) throw error;

        conversation = await Conversation.findOne({
          type: "personal",
          teacher: req.user._id,
          student: studentId,
        });
      }
    }

    if (created) {
      notifyConversationMembers(
        req,
        conversation,
        "conversation:new",
        { conversation }
      );
    }

    await conversation.populate([
      { path: "teacher", select: "name email" },
      { path: "student", select: "name email" },
      { path: "members", select: "name email role" },
    ]);

    return res.status(200).json({
      success: true,
      message: "Personal conversation ready.",
      conversation,
    });
  } catch (error) {
    console.error("Create personal chat error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create personal chat.",
    });
  }
};

// ==========================================
// STUDENT: CREATE PERSONAL CHAT
// ==========================================

const createStudentPersonalChat = async (req, res) => {
  try {
    const { teacherId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(teacherId)) {
      return res.status(400).json({
        success: false,
        message: "Valid teacher ID is required.",
      });
    }

    const teacher = await User.findOne({
      _id: teacherId,
      role: "teacher",
      status: "active",
    });

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: "Active teacher not found.",
      });
    }

    const eligible = await isEligibleStudent(
      teacherId,
      req.user._id
    );

    if (!eligible) {
      return res.status(403).json({
        success: false,
        message: "You are not eligible to chat with this teacher.",
      });
    }

    let conversation = await Conversation.findOne({
      type: "personal",
      teacher: teacherId,
      student: req.user._id,
    });

    let created = false;

    if (!conversation) {
      try {
        conversation = await Conversation.create({
          type: "personal",
          teacher: teacherId,
          student: req.user._id,
          members: [teacherId, req.user._id],
          createdBy: req.user._id,
        });

        created = true;
      } catch (error) {
        if (error.code !== 11000) {
          throw error;
        }

        conversation = await Conversation.findOne({
          type: "personal",
          teacher: teacherId,
          student: req.user._id,
        });
      }
    }

    if (created) {
      notifyConversationMembers(
        req,
        conversation,
        "conversation:new",
        { conversation }
      );
    }

    await conversation.populate([
      { path: "teacher", select: "name email" },
      { path: "student", select: "name email" },
      { path: "members", select: "name email role" },
    ]);

    return res.status(200).json({
      success: true,
      message: "Personal conversation ready.",
      conversation,
    });
  } catch (error) {
    console.error("Create student personal chat error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create personal conversation.",
    });
  }
};

// ==========================================
// TEACHER: CREATE GROUP CHAT
// ==========================================

const createGroupChat = async (req, res) => {
  try {
    const { name, studentIds } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.trim().length < 3 ||
      name.trim().length > 50
    ) {
      return res.status(400).json({
        success: false,
        message: "Group name must contain 3 to 50 characters.",
      });
    }

    if (!Array.isArray(studentIds) || studentIds.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Select at least two students for a group.",
      });
    }

    const uniqueStudentIds = [
      ...new Set(studentIds.map(String)),
    ];

    if (
      uniqueStudentIds.length < 2 ||
      uniqueStudentIds.some(
        (id) => !mongoose.Types.ObjectId.isValid(id)
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Select at least two valid students.",
      });
    }

    const eligibleResults = await Promise.all(
      uniqueStudentIds.map((studentId) =>
        isEligibleStudent(req.user._id, studentId)
      )
    );

    if (eligibleResults.some((eligible) => !eligible)) {
      return res.status(403).json({
        success: false,
        message: "One or more students are not eligible for this group.",
      });
    }

    const conversation = await Conversation.create({
      type: "group",
      name: name.trim(),
      teacher: req.user._id,
      student: null,
      members: [req.user._id, ...uniqueStudentIds],
      createdBy: req.user._id,
    });

    notifyConversationMembers(
      req,
      conversation,
      "conversation:new",
      { conversation }
    );

    await conversation.populate([
      { path: "teacher", select: "name email" },
      { path: "members", select: "name email role" },
    ]);

    return res.status(201).json({
      success: true,
      message: "Group created successfully.",
      conversation,
    });
  } catch (error) {
    console.error("Create group chat error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create group chat.",
    });
  }
};

// ==========================================
// TEACHER & STUDENT: GET MESSAGES
// ==========================================

const getConversationMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    const conversation = await getAccessibleConversation(
      conversationId,
      req.user._id
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const messages = await Message.find({
      conversation: conversationId,
    })
      .populate("sender", "name email role")
      .sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      messages,
    });
  } catch (error) {
    console.error("Get messages error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch messages.",
    });
  }
};

// ==========================================
// TEACHER & STUDENT: SEND MESSAGE
// ==========================================

const sendMessage = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { content } = req.body;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    if (
      typeof content !== "string" ||
      !content.trim() ||
      content.trim().length > 5000
    ) {
      return res.status(400).json({
        success: false,
        message: "Message must contain 1 to 5000 characters.",
      });
    }

    const conversation = await getAccessibleConversation(
      conversationId,
      req.user._id
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const message = await Message.create({
      conversation: conversationId,
      sender: req.user._id,
      content: content.trim(),
      messageType: "text",
      readBy: [
        {
          user: req.user._id,
          readAt: new Date(),
        },
      ],
    });

    conversation.lastMessage = content.trim();
    conversation.lastMessageAt = new Date();

    const unreadCounts = conversation.unreadCounts || new Map();
    const senderId = req.user._id.toString();

    (conversation.members || []).forEach((memberId) => {
      const member = memberId.toString();

      if (member !== senderId) {
        unreadCounts.set(
          member,
          (unreadCounts.get(member) || 0) + 1
        );
      }
    });

    conversation.unreadCounts = unreadCounts;

    await conversation.save();

    await message.populate("sender", "name email role");

    emitToConversation(
      req,
      conversationId,
      "message:new",
      message
    );

    notifyConversationMembers(
      req,
      conversation,
      "chat:notification",
      {
        conversationId,
        message,
      }
    );

    return res.status(201).json({
      success: true,
      message: "Message sent successfully.",
      data: message,
    });
  } catch (error) {
    console.error("Send message error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to send message.",
    });
  }
};

// ==========================================
// TEACHER & STUDENT: MARK CONVERSATION READ
// ==========================================

const markConversationRead = async (req, res) => {
  try {
    const { conversationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    const conversation = await getAccessibleConversation(
      conversationId,
      req.user._id
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const readAt = new Date();

    const result = await Message.updateMany(
      {
        conversation: conversationId,
        sender: { $ne: req.user._id },
        "readBy.user": { $ne: req.user._id },
      },
      {
        $push: {
          readBy: {
            user: req.user._id,
            readAt,
          },
        },
      }
    );

    const unreadCounts = conversation.unreadCounts || new Map();

    unreadCounts.set(req.user._id.toString(), 0);

    conversation.unreadCounts = unreadCounts;

    await conversation.save();

    const readData = {
      conversationId,
      userId: req.user._id.toString(),
      readAt,
    };

    emitToConversation(
      req,
      conversationId,
      "conversation:read",
      readData
    );

    return res.status(200).json({
      success: true,
      message: "Conversation marked as read.",
      modifiedMessages: result.modifiedCount,
    });
  } catch (error) {
    console.error("Mark conversation read error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to mark conversation as read.",
    });
  }
};

// ==========================================
// EXPORTS
// ==========================================

module.exports = {
  getChatStudents,
  getTeacherConversations,
  getStudentChatTeachers,
  getStudentConversations,
  createPersonalChat,
  createStudentPersonalChat,
  createGroupChat,
  getConversationMessages,
  sendMessage,
  markConversationRead,
};
