
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import api from "@/services/api";
import { connectSocket } from "@/services/socket";
import type { Socket } from "socket.io-client";
import { z } from "zod";

import {
  Users,
  User,
  UsersRound,
  Search,
  Plus,
  Send,
  MessageCircle,
  Loader2,
  CheckCheck,
  MessagesSquare,
  Wifi,
  WifiOff,
  ArrowLeft,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

interface Student {
  _id: string;
  name: string;
  email: string;
  subjects?: {
    _id?: string;
    name: string;
    code?: string;
  }[];
}

interface ChatUser {
  _id?: string;
  id?: string;
  userId?: string;
  name: string;
  email?: string;
  role?: string;
}

interface Conversation {
  _id: string;
  type: "personal" | "group";
  name?: string;
  student?: ChatUser | string | null;
  members?: ChatUser[];
  lastMessage?: string;
  lastMessageAt?: string | null;
  unreadCounts?: Record<string, number>;
}

interface Message {
  _id: string;
  conversation: string | { _id: string };
  sender: ChatUser | string;
  content: string;
  messageType: "text" | "file";
  createdAt: string;
}

interface TypingUpdate {
  conversationId: string;
  userId: string;
  name: string;
  isTyping: boolean;
}

const messageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Please enter a message.")
    .max(5000, "Message cannot exceed 5000 characters."),
});

const groupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Group name must contain at least 3 characters.")
    .max(50, "Group name cannot exceed 50 characters."),
  studentIds: z
    .array(z.string())
    .min(2, "Select at least two students."),
});

type ChatTab = "personal" | "group";

function getErrorMessage(error: unknown, fallback: string) {
  const err = error as {
    response?: {
      data?: {
        message?: string;
      };
    };
  };

  return err?.response?.data?.message || fallback;
}

// Normalize IDs whether the API returns a string or populated user object.
function getId(
  value: ChatUser | string | null | undefined
): string {
  if (!value) return "";

  if (typeof value === "string") {
    return value.trim();
  }

  return String(
    value._id ||
    value.id ||
    value.userId ||
    ""
  ).trim();
}

// Determine whether a message was sent by the logged-in teacher.
function isTeacherMessage(
  message: Message,
  teacherId: string
): boolean {
  const sender = message.sender;

  if (typeof sender === "object" && sender !== null) {
    const senderRole = String(sender.role || "").toLowerCase();

    if (senderRole === "teacher") {
      return true;
    }
  }

  const senderId = getId(sender);
  const currentTeacherId = String(teacherId || "").trim();

  return Boolean(
    currentTeacherId &&
    senderId &&
    senderId === currentTeacherId
  );
}

function getInitials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function formatTime(date?: string | null) {
  if (!date) return "";

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) return "";

  return value.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateLabel(date?: string | null) {
  if (!date) return "";

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) return "";

  const today = new Date();
  const yesterday = new Date();

  yesterday.setDate(today.getDate() - 1);

  if (value.toDateString() === today.toDateString()) {
    return "Today";
  }

  if (value.toDateString() === yesterday.toDateString()) {
    return "Yesterday";
  }

  return value.toLocaleDateString();
}

function getConversationName(conversation: Conversation) {
  if (conversation.type === "group") {
    return conversation.name || "Unnamed Group";
  }

  if (
    conversation.student &&
    typeof conversation.student === "object"
  ) {
    return conversation.student.name || "Student";
  }

  return "Student";
}

function getMessageConversationId(message: Message) {
  return typeof message.conversation === "string"
    ? message.conversation
    : message.conversation?._id || "";
}

function getMessageSenderName(message: Message) {
  return typeof message.sender === "object"
    ? message.sender?.name || "Student"
    : "Student";
}

export default function TeacherChatPage() {
  const [activeTab, setActiveTab] = useState<ChatTab>("personal");

  const [students, setStudents] = useState<Student[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);

  const [selectedConversation, setSelectedConversation] =
    useState<Conversation | null>(null);

  const [teacherId, setTeacherId] = useState("");

  const [search, setSearch] = useState("");
  const [messageText, setMessageText] = useState("");

  const [loading, setLoading] = useState(true);
  const [studentLoading, setStudentLoading] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [creatingChat, setCreatingChat] = useState(false);

  const [showPersonalDialog, setShowPersonalDialog] = useState(false);
  const [showGroupDialog, setShowGroupDialog] = useState(false);

  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [groupName, setGroupName] = useState("");

  const [error, setError] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [studentError, setStudentError] = useState("");

  const [socketConnected, setSocketConnected] = useState(false);
  const [typingUser, setTypingUser] = useState("");

  const socketRef = useRef<Socket | null>(null);
  const selectedConversationRef = useRef<Conversation | null>(null);

  const messageContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const shouldAutoScrollRef = useRef(true);
  const initialMessageLoadRef = useRef(false);

  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  // Get logged-in teacher ID.
  useEffect(() => {
    try {
      const user = JSON.parse(
        localStorage.getItem("user") || "{}"
      );

      const loggedInTeacherId = String(
        user._id || user.id || user.userId || ""
      ).trim();

      setTeacherId(loggedInTeacherId);
    } catch {
      setTeacherId("");
    }
  }, []);

  useEffect(() => {
    selectedConversationRef.current = selectedConversation;
  }, [selectedConversation]);

  // Fetch eligible students.
  const loadStudents = useCallback(async () => {
    try {
      setStudentLoading(true);
      setStudentError("");

      const response = await api.get("/teacher/chat/students");
      const data = response.data;

      const studentList = Array.isArray(data)
        ? data
        : data.students || data.data?.students || [];

      const normalizedStudents: Student[] = studentList
        .map((item: any) => {
          const student = item.student || item;

          return {
            _id: String(student._id || student.id || ""),
            name: student.name || "",
            email: student.email || "",
            subjects: item.subjects || [],
          };
        })
        .filter(
          (student: Student) => student._id && student.name
        );

      setStudents(normalizedStudents);
    } catch (err) {
      setStudentError(
        getErrorMessage(err, "Unable to load eligible students.")
      );
      setStudents([]);
    } finally {
      setStudentLoading(false);
    }
  }, []);

  // Fetch conversations.
  const loadConversations = useCallback(async () => {
    const response = await api.get("/teacher/chat/conversations");
    const data = response.data;

    const list = Array.isArray(data)
      ? data
      : data.conversations || [];

    setConversations(list);

    return list as Conversation[];
  }, []);

  // Initial page loading.
  const loadInitialData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      await Promise.all([
        loadStudents(),
        loadConversations(),
      ]);
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to load chat information.")
      );
    } finally {
      setLoading(false);
    }
  }, [loadStudents, loadConversations]);

  // Fetch messages and mark conversation as read.
  const loadMessages = useCallback(
    async (conversationId: string, showLoader = false) => {
      try {
        if (showLoader) {
          setMessagesLoading(true);
        }

        const response = await api.get(
          `/teacher/chat/${conversationId}/messages`
        );

        const data = response.data;
        const list: Message[] = Array.isArray(data)
          ? data
          : data.messages || [];

        const sortedMessages = [...list].sort(
          (a, b) =>
            new Date(a.createdAt).getTime() -
            new Date(b.createdAt).getTime()
        );

        if (
          selectedConversationRef.current?._id !== conversationId
        ) {
          return;
        }

        setMessages(sortedMessages);

        await api.patch(
          `/teacher/chat/${conversationId}/read`
        );

        setConversations((previous) =>
          previous.map((conversation) =>
            conversation._id === conversationId
              ? {
                  ...conversation,
                  unreadCounts: {
                    ...(conversation.unreadCounts || {}),
                    [teacherId]: 0,
                  },
                }
              : conversation
          )
        );
      } catch (err) {
        setError(
          getErrorMessage(err, "Unable to load messages.")
        );
      } finally {
        if (showLoader) {
          setMessagesLoading(false);
        }
      }
    },
    [teacherId]
  );

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Socket connection.
  useEffect(() => {
    let socket: Socket;

    try {
      socket = connectSocket("teacher");
      socketRef.current = socket;
    } catch (err) {
      console.error("Unable to initialize chat connection:", err);
      setError("Unable to initialize the real-time chat connection.");
      return;
    }

    const handleConnect = () => {
      setSocketConnected(true);

      const currentConversation =
        selectedConversationRef.current;

      if (currentConversation) {
        socket.emit("conversation:join", currentConversation._id);
      }
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
      setTypingUser("");
    };

    const handleConnectError = (err: Error) => {
      setSocketConnected(false);
      console.error("Socket connection error:", err.message);
    };

    const handleNewMessage = (message: Message) => {
      const conversationId = getMessageConversationId(message);

      if (!conversationId) return;

      const isFromTeacher = isTeacherMessage(message, teacherId);

      setConversations((previous) =>
        previous.map((conversation) =>
          conversation._id === conversationId
            ? {
                ...conversation,
                lastMessage: message.content,
                lastMessageAt: message.createdAt,
              }
            : conversation
        )
      );

      if (
        selectedConversationRef.current?._id === conversationId
      ) {
        setMessages((previous) => {
          if (
            previous.some(
              (existingMessage) =>
                existingMessage._id === message._id
            )
          ) {
            return previous;
          }

          return [...previous, message].sort(
            (a, b) =>
              new Date(a.createdAt).getTime() -
              new Date(b.createdAt).getTime()
          );
        });

        if (!isFromTeacher) {
          api.patch(
            `/teacher/chat/${conversationId}/read`
          ).catch((err) => {
            console.error("Unable to update read status:", err);
          });
        }
      } else if (!isFromTeacher) {
        setConversations((previous) =>
          previous.map((conversation) =>
            conversation._id === conversationId
              ? {
                  ...conversation,
                  unreadCounts: {
                    ...(conversation.unreadCounts || {}),
                    [teacherId]:
                      Number(
                        conversation.unreadCounts?.[teacherId] || 0
                      ) + 1,
                  },
                }
              : conversation
          )
        );
      }
    };

    const handleNewConversation = (data: {
      conversation: Conversation;
    }) => {
      if (!data?.conversation?._id) return;

      setConversations((previous) => {
        const exists = previous.some(
          (item) => item._id === data.conversation._id
        );

        if (exists) {
          return previous.map((item) =>
            item._id === data.conversation._id
              ? data.conversation
              : item
          );
        }

        return [data.conversation, ...previous];
      });
    };

    const handleTyping = (data: TypingUpdate) => {
      if (
        selectedConversationRef.current?._id !==
          data.conversationId ||
        data.userId === teacherId
      ) {
        return;
      }

      setTypingUser(data.isTyping ? data.name : "");
    };

    const handleConversationError = (data: {
      message?: string;
    }) => {
      setError(
        data.message || "Unable to join this conversation."
      );
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on("message:new", handleNewMessage);
    socket.on("conversation:new", handleNewConversation);
    socket.on("typing:update", handleTyping);
    socket.on("conversation:error", handleConversationError);

    if (socket.connected) {
      setSocketConnected(true);
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.off("message:new", handleNewMessage);
      socket.off("conversation:new", handleNewConversation);
      socket.off("typing:update", handleTyping);
      socket.off("conversation:error", handleConversationError);
    };
  }, [teacherId]);

  // Join selected conversation and load messages.
  useEffect(() => {
    if (!selectedConversation) {
      setMessages([]);
      setTypingUser("");
      setMessagesLoading(false);
      initialMessageLoadRef.current = false;
      return;
    }

    const conversationId = selectedConversation._id;
    const socket = socketRef.current;

    initialMessageLoadRef.current = true;
    shouldAutoScrollRef.current = true;

    setMessages([]);
    setTypingUser("");
    setError("");

    if (socket?.connected) {
      socket.emit("conversation:join", conversationId);
    }

    loadMessages(conversationId, true);

    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      socketRef.current?.emit("typing:stop", conversationId);
      socketRef.current?.emit("conversation:leave", conversationId);
    };
  }, [selectedConversation, loadMessages]);

  // Scroll to the latest message.
  useEffect(() => {
    if (messagesLoading) return;

    if (
      !initialMessageLoadRef.current &&
      !shouldAutoScrollRef.current
    ) {
      return;
    }

    const animationFrame = requestAnimationFrame(() => {
      const container = messageContainerRef.current;

      if (container) {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: initialMessageLoadRef.current
            ? "auto"
            : "smooth",
        });
      }

      initialMessageLoadRef.current = false;
      shouldAutoScrollRef.current = false;
    });

    return () => cancelAnimationFrame(animationFrame);
  }, [messages, messagesLoading, typingUser]);

  function handleMessageScroll() {
    const container = messageContainerRef.current;

    if (!container) return;

    const distanceFromBottom =
      container.scrollHeight -
      container.scrollTop -
      container.clientHeight;

    shouldAutoScrollRef.current = distanceFromBottom < 120;
  }

  // Filter conversations.
  const filteredConversations = useMemo(() => {
    return conversations
      .filter(
        (conversation) => conversation.type === activeTab
      )
      .filter((conversation) =>
        getConversationName(conversation)
          .toLowerCase()
          .includes(search.toLowerCase())
      )
      .sort((a, b) => {
        const dateA = a.lastMessageAt
          ? new Date(a.lastMessageAt).getTime()
          : 0;

        const dateB = b.lastMessageAt
          ? new Date(b.lastMessageAt).getTime()
          : 0;

        return dateB - dateA;
      });
  }, [conversations, activeTab, search]);

  // Filter eligible students.
  const filteredStudents = useMemo(() => {
    const query = studentSearch.trim().toLowerCase();

    return students.filter((student) => {
      return (
        student.name.toLowerCase().includes(query) ||
        student.email.toLowerCase().includes(query)
      );
    });
  }, [students, studentSearch]);

  function unreadCount(conversation: Conversation) {
    if (!teacherId) return 0;

    return Number(
      conversation.unreadCounts?.[teacherId] || 0
    );
  }

  function openTab(tab: ChatTab) {
    setActiveTab(tab);
    setSearch("");
    setSelectedConversation(null);
    setMessages([]);
    setError("");
  }

  async function openPersonalDialog() {
    setDialogError("");
    setStudentError("");
    setStudentSearch("");
    setShowPersonalDialog(true);

    await loadStudents();
  }

  async function openGroupDialog() {
    setDialogError("");
    setStudentError("");
    setStudentSearch("");
    setGroupName("");
    setSelectedStudents([]);
    setShowGroupDialog(true);

    await loadStudents();
  }

  // Create personal conversation.
  async function createPersonalChat(studentId: string) {
    try {
      setCreatingChat(true);
      setDialogError("");

      const response = await api.post(
        "/teacher/chat/personal",
        { studentId }
      );

      const conversation =
        response.data.conversation || response.data;

      await loadConversations();

      setShowPersonalDialog(false);
      setStudentSearch("");
      setActiveTab("personal");
      setSelectedConversation(conversation);
    } catch (err) {
      setDialogError(
        getErrorMessage(err, "Unable to create personal chat.")
      );
    } finally {
      setCreatingChat(false);
    }
  }

  function toggleStudent(studentId: string, checked: boolean) {
    setSelectedStudents((previous) =>
      checked
        ? [...previous, studentId]
        : previous.filter((id) => id !== studentId)
    );
  }

  // Create group conversation.
  async function createGroupChat() {
    const validation = groupSchema.safeParse({
      name: groupName,
      studentIds: selectedStudents,
    });

    if (!validation.success) {
      setDialogError(validation.error.issues[0].message);
      return;
    }

    try {
      setCreatingChat(true);
      setDialogError("");

      const response = await api.post("/teacher/chat/group", {
        name: validation.data.name,
        studentIds: validation.data.studentIds,
      });

      const conversation =
        response.data.conversation || response.data;

      await loadConversations();

      setShowGroupDialog(false);
      setGroupName("");
      setSelectedStudents([]);
      setStudentSearch("");
      setActiveTab("group");
      setSelectedConversation(conversation);
    } catch (err) {
      setDialogError(
        getErrorMessage(err, "Unable to create group chat.")
      );
    } finally {
      setCreatingChat(false);
    }
  }

  // Send a message.
  async function sendMessage() {
    if (!selectedConversation || sending) return;

    const validation = messageSchema.safeParse({
      content: messageText,
    });

    if (!validation.success) {
      setError(validation.error.issues[0].message);
      return;
    }

    try {
      setSending(true);
      setError("");

      const conversationId = selectedConversation._id;

      shouldAutoScrollRef.current = true;

      await api.post(
        `/teacher/chat/${conversationId}/messages`,
        {
          content: validation.data.content,
        }
      );

      setMessageText("");

      socketRef.current?.emit(
        "typing:stop",
        conversationId
      );

      await loadConversations();
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to send your message.")
      );
    } finally {
      setSending(false);
    }
  }

  // Typing events.
  function handleMessageChange(value: string) {
    setMessageText(value);

    const conversationId = selectedConversation?._id;
    const socket = socketRef.current;

    if (!conversationId || !socket?.connected) return;

    if (value.trim()) {
      socket.emit("typing:start", conversationId);

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      typingTimeoutRef.current = setTimeout(() => {
        socket.emit("typing:stop", conversationId);
      }, 1500);
    } else {
      socket.emit("typing:stop", conversationId);

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[500px] items-center justify-center">
        <div className="flex items-center gap-3 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading Teacher Chat...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-6">
      {/* PAGE HEADING */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Teacher Chat
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Communicate with your students personally or in groups.
          </p>
        </div>

        <div
          className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${
            socketConnected
              ? "border-green-500/30 bg-green-500/10 text-green-600"
              : "border-muted bg-muted text-muted-foreground"
          }`}
        >
          {socketConnected ? (
            <Wifi className="h-3.5 w-3.5" />
          ) : (
            <WifiOff className="h-3.5 w-3.5" />
          )}

          {socketConnected ? "Real-time connected" : "Connecting..."}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* CHAT CONTAINER */}
      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        {/* CHAT TABS */}
        <div className="grid grid-cols-2 border-b">
          <Button
            variant="ghost"
            onClick={() => openTab("personal")}
            className={`h-auto justify-center gap-2 rounded-none border-b-2 py-4 ${
              activeTab === "personal"
                ? "border-primary bg-primary/5 text-primary"
                : "border-transparent text-muted-foreground"
            }`}
          >
            <User className="h-5 w-5" />
            Personal Chat
          </Button>

          <Button
            variant="ghost"
            onClick={() => openTab("group")}
            className={`h-auto justify-center gap-2 rounded-none border-b-2 py-4 ${
              activeTab === "group"
                ? "border-primary bg-primary/5 text-primary"
                : "border-transparent text-muted-foreground"
            }`}
          >
            <UsersRound className="h-5 w-5" />
            Group Chat
          </Button>
        </div>

        <div className="grid h-[680px] min-h-0 grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)]">
          {/* CONVERSATION SIDEBAR */}
          <div
            className={`min-h-0 flex-col border-b lg:border-b-0 lg:border-r ${
              selectedConversation ? "hidden lg:flex" : "flex"
            }`}
          >
            <div className="shrink-0 space-y-3 border-b p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-semibold">
                    {activeTab === "personal"
                      ? "Student Conversations"
                      : "Group Conversations"}
                  </h2>

                  <p className="text-xs text-muted-foreground">
                    {filteredConversations.length} conversation(s)
                  </p>
                </div>

                <Button
                  size="icon"
                  onClick={
                    activeTab === "personal"
                      ? openPersonalDialog
                      : openGroupDialog
                  }
                  title={
                    activeTab === "personal"
                      ? "Start personal chat"
                      : "Create group"
                  }
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                <Input
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="Search conversations..."
                  className="pl-9"
                />
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {filteredConversations.length === 0 ? (
                <div className="flex min-h-[220px] flex-col items-center justify-center px-5 text-center">
                  <div className="mb-3 rounded-full bg-muted p-4">
                    {activeTab === "personal" ? (
                      <User className="h-7 w-7 text-muted-foreground" />
                    ) : (
                      <UsersRound className="h-7 w-7 text-muted-foreground" />
                    )}
                  </div>

                  <p className="font-medium">
                    No conversations yet
                  </p>

                  <p className="mt-1 text-xs text-muted-foreground">
                    {activeTab === "personal"
                      ? "Start a personal conversation with an eligible student."
                      : "Create a group and add at least two eligible students."}
                  </p>

                  <Button
                    size="sm"
                    className="mt-4 gap-2"
                    onClick={
                      activeTab === "personal"
                        ? openPersonalDialog
                        : openGroupDialog
                    }
                  >
                    <Plus className="h-4 w-4" />
                    {activeTab === "personal"
                      ? "New Chat"
                      : "Create Group"}
                  </Button>
                </div>
              ) : (
                filteredConversations.map((conversation) => {
                  const isSelected =
                    selectedConversation?._id === conversation._id;

                  const unread = unreadCount(conversation);

                  return (
                    <button
                      key={conversation._id}
                      type="button"
                      onClick={() =>
                        setSelectedConversation(conversation)
                      }
                      className={`flex w-full items-center gap-3 border-b p-4 text-left transition-colors hover:bg-muted/70 ${
                        isSelected ? "bg-primary/5" : ""
                      }`}
                    >
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">
                        {conversation.type === "group" ? (
                          <UsersRound className="h-5 w-5" />
                        ) : (
                          getInitials(
                            getConversationName(conversation)
                          )
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold">
                            {getConversationName(conversation)}
                          </p>

                          <span className="shrink-0 text-[10px] text-muted-foreground">
                            {formatTime(conversation.lastMessageAt)}
                          </span>
                        </div>

                        <div className="mt-1 flex items-center justify-between gap-2">
                          <p className="truncate text-xs text-muted-foreground">
                            {conversation.lastMessage || "No messages yet"}
                          </p>

                          {unread > 0 && (
                            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-green-600 px-1.5 text-[10px] font-bold text-white">
                              {unread}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* CHAT WINDOW */}
          <div
            className={`h-[680px] min-h-0 flex-col overflow-hidden bg-[#efeae2] dark:bg-[#151e23] ${
              !selectedConversation ? "hidden lg:flex" : "flex"
            }`}
          >
            {!selectedConversation ? (
              <div className="flex flex-1 flex-col items-center justify-center bg-muted/20 px-6 py-16 text-center">
                <div className="mb-5 rounded-full bg-primary/10 p-6">
                  <MessagesSquare className="h-10 w-10 text-primary" />
                </div>

                <h2 className="text-lg font-semibold">
                  Select a conversation
                </h2>

                <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                  Choose a student or group from the list to view
                  messages and start chatting.
                </p>
              </div>
            ) : (
              <>
                {/* CHAT HEADER */}
                <div className="flex shrink-0 items-center gap-3 border-b bg-card px-3 py-3 sm:px-5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="lg:hidden"
                    onClick={() =>
                      setSelectedConversation(null)
                    }
                    title="Back to conversations"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </Button>

                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">
                    {selectedConversation.type === "group" ? (
                      <UsersRound className="h-5 w-5" />
                    ) : (
                      getInitials(
                        getConversationName(selectedConversation)
                      )
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold">
                      {getConversationName(selectedConversation)}
                    </h2>

                    <p className="text-xs text-muted-foreground">
                      {selectedConversation.type === "group"
                        ? `${selectedConversation.members?.length || 0} members`
                        : "Personal conversation"}
                    </p>

                    {typingUser && (
                      <p className="mt-1 text-xs font-medium text-green-600">
                        {typingUser} is typing...
                      </p>
                    )}
                  </div>

                  <div className="hidden text-xs text-muted-foreground sm:block">
                    {socketConnected ? "Online connection" : "Connecting"}
                  </div>
                </div>

                {/* MESSAGE HISTORY */}
                <div
                  ref={messageContainerRef}
                  onScroll={handleMessageScroll}
                  className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 py-5 sm:px-6"
                >
                  {messagesLoading ? (
                    <div className="flex justify-center py-10">
                      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="flex h-full min-h-[250px] flex-col items-center justify-center text-center">
                      <MessageCircle className="mb-3 h-10 w-10 text-muted-foreground/50" />

                      <p className="font-medium">
                        No messages yet
                      </p>

                      <p className="mt-1 text-xs text-muted-foreground">
                        Send the first message to start this conversation.
                      </p>
                    </div>
                  ) : (
                    messages.map((message, index) => {
                      const senderId = getId(message.sender);

                      // Determine whether this message belongs to the teacher.
                      const isOwnMessage = isTeacherMessage(
                        message,
                        teacherId
                      );

                      const previousMessage = messages[index - 1];

                      const previousSenderId = previousMessage
                        ? getId(previousMessage.sender)
                        : "";

                      const showSender =
                        selectedConversation.type === "group" &&
                        !isOwnMessage &&
                        previousSenderId !== senderId;

                      const currentDate = new Date(message.createdAt);

                      const previousDate = previousMessage
                        ? new Date(previousMessage.createdAt)
                        : null;

                      const dateChanged =
                        !previousDate ||
                        currentDate.toDateString() !==
                          previousDate.toDateString();

                      return (
                        <div key={message._id}>
                          {dateChanged && (
                            <div className="my-4 flex justify-center">
                              <span className="rounded-full border bg-card/90 px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-sm">
                                {formatDateLabel(message.createdAt)}
                              </span>
                            </div>
                          )}

                          <div
                            className={`flex w-full items-end gap-2 ${
                              isOwnMessage
                                ? "justify-end"
                                : "justify-start"
                            }`}
                          >
                            {!isOwnMessage && (
                              <div className="mb-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-bold text-slate-700 shadow-sm dark:bg-slate-700 dark:text-white">
                                {getInitials(
                                  getMessageSenderName(message)
                                )}
                              </div>
                            )}

                            <div
                              className={`max-w-[88%] rounded-2xl px-3 py-2 shadow-sm sm:max-w-[72%] ${
                                isOwnMessage
                                  ? "rounded-br-sm bg-[#d9fdd3] text-[#173b24] dark:bg-[#075e54] dark:text-white"
                                  : "rounded-bl-sm bg-white text-slate-800 dark:bg-[#202c33] dark:text-slate-100"
                              }`}
                            >
                              {showSender && (
                                <p className="mb-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                                  {getMessageSenderName(message)}
                                </p>
                              )}

                              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                                {message.content}
                              </p>

                              <div
                                className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                                  isOwnMessage
                                    ? "text-emerald-800/70 dark:text-white/70"
                                    : "text-slate-500 dark:text-slate-400"
                                }`}
                              >
                                {formatTime(message.createdAt)}

                                {isOwnMessage && (
                                  <CheckCheck className="h-3.5 w-3.5" />
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}

                  {typingUser && (
                    <div className="flex items-center gap-2 pl-10 text-xs text-muted-foreground">
                      <span className="flex gap-1">
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-current" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-current [animation-delay:150ms]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-current [animation-delay:300ms]" />
                      </span>
                      {typingUser} is typing
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* MESSAGE INPUT */}
                <div className="shrink-0 border-t bg-card p-3 sm:p-4">
                  <div className="flex items-end gap-2">
                    <Textarea
                      value={messageText}
                      onChange={(event) =>
                        handleMessageChange(event.target.value)
                      }
                      placeholder="Type a message..."
                      rows={1}
                      maxLength={5000}
                      className="max-h-32 min-h-11 resize-none rounded-xl"
                      onKeyDown={(event) => {
                        if (
                          event.key === "Enter" &&
                          !event.shiftKey
                        ) {
                          event.preventDefault();
                          sendMessage();
                        }
                      }}
                    />

                    <Button
                      size="icon"
                      className="h-11 w-11 shrink-0 rounded-full bg-green-600 text-white hover:bg-green-700"
                      onClick={sendMessage}
                      disabled={sending || !messageText.trim()}
                      title="Send message"
                    >
                      {sending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                    </Button>
                  </div>

                  <p className="mt-2 text-[10px] text-muted-foreground">
                    Press Enter to send. Shift + Enter for a new line.
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* PERSONAL CHAT DIALOG */}
      <Dialog
        open={showPersonalDialog}
        onOpenChange={setShowPersonalDialog}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Start Personal Chat</DialogTitle>

            <DialogDescription>
              Select a student enrolled in one of your assigned subjects.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

              <Input
                value={studentSearch}
                onChange={(event) =>
                  setStudentSearch(event.target.value)
                }
                placeholder="Search students..."
                className="pl-9"
              />
            </div>

            {studentLoading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
                Loading eligible students...
              </div>
            ) : studentError ? (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                {studentError}
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center">
                <Users className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />

                <p className="text-sm font-medium">
                  {students.length === 0
                    ? "No eligible students found"
                    : "No matching students"}
                </p>

                <p className="mt-1 text-xs text-muted-foreground">
                  {students.length === 0
                    ? "Students need an approved enrollment in your assigned subjects."
                    : "Try searching with a different name or email."}
                </p>
              </div>
            ) : (
              <div className="max-h-[350px] space-y-2 overflow-y-auto">
                {filteredStudents.map((student) => (
                  <Button
                    key={student._id}
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      createPersonalChat(student._id)
                    }
                    disabled={creatingChat}
                    className="h-auto w-full justify-start gap-3 rounded-lg border p-3 text-left"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                      {getInitials(student.name)}
                    </div>

                    <div className="min-w-0 flex-1 text-left">
                      <p className="truncate text-sm font-semibold">
                        {student.name}
                      </p>

                      <p className="truncate text-xs text-muted-foreground">
                        {student.email}
                      </p>
                    </div>

                    <MessageCircle className="h-5 w-5 text-primary" />
                  </Button>
                ))}
              </div>
            )}

            {dialogError && (
              <p className="text-sm text-destructive">
                {dialogError}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowPersonalDialog(false)}
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* GROUP CHAT DIALOG */}
      <Dialog
        open={showGroupDialog}
        onOpenChange={setShowGroupDialog}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Create Group Chat</DialogTitle>

            <DialogDescription>
              Give your group a name and select at least two students.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-sm font-medium">
                Group Name
              </p>

              <Input
                value={groupName}
                onChange={(event) =>
                  setGroupName(event.target.value)
                }
                placeholder="Example: Java Programming - Batch A"
                maxLength={50}
              />
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">
                Select Students ({selectedStudents.length} selected)
              </p>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                <Input
                  value={studentSearch}
                  onChange={(event) =>
                    setStudentSearch(event.target.value)
                  }
                  placeholder="Search students..."
                  className="pl-9"
                />
              </div>

              {studentLoading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Loading eligible students...
                </div>
              ) : studentError ? (
                <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                  {studentError}
                </div>
              ) : filteredStudents.length === 0 ? (
                <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                  {students.length === 0
                    ? "No eligible students found."
                    : "No matching students found."}
                </div>
              ) : (
                <div className="max-h-[300px] space-y-2 overflow-y-auto rounded-lg border p-2">
                  {filteredStudents.map((student) => {
                    const checked = selectedStudents.includes(
                      student._id
                    );

                    return (
                      <div
                        key={student._id}
                        className={`flex items-center gap-3 rounded-lg p-3 transition ${
                          checked ? "bg-primary/5" : "hover:bg-muted"
                        }`}
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(value) =>
                            toggleStudent(
                              student._id,
                              value === true
                            )
                          }
                          aria-label={`Select ${student.name}`}
                        />

                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                          {getInitials(student.name)}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {student.name}
                          </p>

                          <p className="truncate text-xs text-muted-foreground">
                            {student.email}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {dialogError && (
              <p className="text-sm text-destructive">
                {dialogError}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowGroupDialog(false)}
              disabled={creatingChat}
            >
              Cancel
            </Button>

            <Button
              onClick={createGroupChat}
              disabled={creatingChat}
              className="gap-2"
            >
              {creatingChat ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UsersRound className="h-4 w-4" />
              )}

              Create Group
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
