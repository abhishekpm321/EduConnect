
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
  GraduationCap,
  BookOpen,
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

interface ChatTeacher {
  _id: string;
  id?: string;
  name: string;
  email: string;
  profileImage?: string;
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
  studentId?: string;
  name?: string;
  email?: string;
  role?: string;
  profileImage?: string;
  user?: any;
  student?: any;
}

interface Conversation {
  _id: string;
  type: "personal" | "group";
  name?: string;
  teacher?: ChatUser | string;
  student?: ChatUser | string;
  members?: ChatUser[];
  lastMessage?: string;
  lastMessageAt?: string;
  unreadCounts?: Record<string, number>;
  createdAt?: string;
}

interface ChatMessage {
  _id: string;
  conversation: string | { _id: string };
  sender: ChatUser | string;
  senderId?: string;
  content: string;
  messageType?: "text" | "file";
  createdAt: string;
}

interface TypingUpdate {
  conversationId: string;
  userId: string;
  name: string;
  isTyping: boolean;
}

interface ChatNotification {
  conversationId: string;
  message: ChatMessage;
}

type ChatTab = "personal" | "group";

const messageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Please enter a message.")
    .max(5000, "Message cannot exceed 5000 characters."),
});

function normalizeId(value: unknown): string {
  if (!value) return "";

  if (typeof value === "string" || typeof value === "number") {
    return String(value).trim().toLowerCase();
  }

  if (typeof value === "object") {
    const item = value as Record<string, any>;

    return normalizeId(
      item._id ??
        item.id ??
        item.userId ??
        item.studentId ??
        item.user?._id ??
        item.user?.id ??
        item.user?.userId ??
        item.student?._id ??
        item.student?.id ??
        item.student?.userId
    );
  }

  return "";
}

function getMessageSenderId(message: ChatMessage): string {
  return normalizeId(message.sender) || normalizeId(message.senderId);
}

function getConversationStudentId(
  conversation: Conversation
): string {
  return normalizeId(conversation.student);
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

function formatTime(value?: string | null) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateLabel(value?: string) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const today = new Date();
  const yesterday = new Date();

  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) {
    return "Today";
  }

  if (date.toDateString() === yesterday.toDateString()) {
    return "Yesterday";
  }

  return date.toLocaleDateString();
}

function getConversationTitle(conversation: Conversation) {
  if (conversation.type === "group") {
    return conversation.name || "Group conversation";
  }

  const teacher =
    typeof conversation.teacher === "object"
      ? conversation.teacher
      : null;

  return teacher?.name || "Teacher";
}

function getConversationId(message: ChatMessage) {
  return typeof message.conversation === "string"
    ? message.conversation
    : message.conversation?._id || "";
}

function getMessageSenderName(message: ChatMessage) {
  return typeof message.sender === "object"
    ? message.sender?.name || "Member"
    : "Member";
}

function getApiData<T>(response: any): T {
  return response?.data?.data ?? response?.data ?? response;
}

function getErrorMessage(error: unknown, fallback: string) {
  const err = error as {
    response?: {
      data?: {
        message?: string;
      };
    };
    message?: string;
  };

  return (
    err?.response?.data?.message ||
    err?.message ||
    fallback
  );
}

export default function StudentChatPage() {
  const [activeTab, setActiveTab] = useState<ChatTab>("personal");

  const [teachers, setTeachers] = useState<ChatTeacher[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [selectedConversation, setSelectedConversation] =
    useState<Conversation | null>(null);

  const [studentId, setStudentId] = useState("");

  const [search, setSearch] = useState("");
  const [teacherSearch, setTeacherSearch] = useState("");
  const [messageText, setMessageText] = useState("");

  const [loading, setLoading] = useState(true);
  const [teacherLoading, setTeacherLoading] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [creatingChat, setCreatingChat] = useState(false);

  const [showPersonalDialog, setShowPersonalDialog] = useState(false);

  const [error, setError] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [messageError, setMessageError] = useState("");

  const [socketConnected, setSocketConnected] = useState(false);
  const [typingUser, setTypingUser] = useState("");

  const socketRef = useRef<Socket | null>(null);
  const selectedConversationRef = useRef("");

  const studentIdRef = useRef("");

  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);

  const shouldAutoScrollRef = useRef(true);
  const isInitialMessageLoadRef = useRef(true);

  const updateStudentId = useCallback((id: unknown) => {
    const normalized = normalizeId(id);

    if (!normalized) return;

    studentIdRef.current = normalized;
    setStudentId(normalized);
  }, []);

  // Load teachers available to the student.
  const loadTeachers = useCallback(async () => {
    try {
      setTeacherLoading(true);

      const response = await api.get("/student/chat/teachers");
      const data = getApiData<any>(response);

      const list = Array.isArray(data)
        ? data
        : data?.teachers || [];

      setTeachers(list);
    } catch (err) {
      console.error("Failed to load teachers:", err);

      setDialogError(
        getErrorMessage(err, "Unable to load your teachers.")
      );
    } finally {
      setTeacherLoading(false);
    }
  }, []);

  // Load conversations and authenticated student ID.
  const loadConversations = useCallback(async () => {
    try {
      const response = await api.get(
        "/student/chat/conversations"
      );

      const data = getApiData<any>(response);

      // The backend returns req.user._id as currentUserId.
      if (data?.currentUserId) {
        updateStudentId(data.currentUserId);
      }

      const items: Conversation[] = Array.isArray(data)
        ? data
        : data?.conversations || [];

      const sorted = [...items].sort((a, b) => {
        const dateA = new Date(
          a.lastMessageAt || a.createdAt || 0
        ).getTime();

        const dateB = new Date(
          b.lastMessageAt || b.createdAt || 0
        ).getTime();

        return dateB - dateA;
      });

      setConversations(sorted);

      // Fallback for older API responses.
      const conversationStudentId = sorted
        .filter((conversation) => conversation.type === "personal")
        .map(getConversationStudentId)
        .find(Boolean);

      if (!studentIdRef.current && conversationStudentId) {
        updateStudentId(conversationStudentId);
      }

      return sorted;
    } catch (err) {
      console.error("Failed to load conversations:", err);

      setError(
        getErrorMessage(err, "Unable to load conversations.")
      );

      return [];
    }
  }, [updateStudentId]);

  // Initial page loading.
  const loadInitialData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      await Promise.all([
        loadTeachers(),
        loadConversations(),
      ]);
    } finally {
      setLoading(false);
    }
  }, [loadTeachers, loadConversations]);

  // Load messages and mark conversation as read.
  const loadMessages = useCallback(
    async (conversationId: string, showLoader = true) => {
      if (!conversationId) return;

      try {
        if (showLoader) {
          setMessagesLoading(true);
        }

        setMessageError("");

        const response = await api.get(
          `/student/chat/${conversationId}/messages`
        );

        const data = getApiData<any>(response);

        const list: ChatMessage[] = Array.isArray(data)
          ? data
          : data?.messages || [];

        const sortedMessages = [...list].sort(
          (a, b) =>
            new Date(a.createdAt).getTime() -
            new Date(b.createdAt).getTime()
        );

        setMessages(sortedMessages);

        await api.patch(
          `/student/chat/${conversationId}/read`
        );

        await loadConversations();
      } catch (err) {
        console.error("Failed to load messages:", err);

        setMessageError(
          getErrorMessage(err, "Unable to load messages.")
        );
      } finally {
        if (showLoader) {
          setMessagesLoading(false);
        }
      }
    },
    [loadConversations]
  );

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Socket.IO connection.
  useEffect(() => {
    let socket: Socket;

    try {
      socket = connectSocket("student");
      socketRef.current = socket;
    } catch (err) {
      console.error("Unable to initialize chat connection:", err);
      setError("Unable to initialize the real-time chat connection.");
      return;
    }

    const handleConnect = () => {
      setSocketConnected(true);

      const conversationId = selectedConversationRef.current;

      if (conversationId) {
        socket.emit("conversation:join", conversationId);
      }
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
      setTypingUser("");
    };

    const handleConnectError = (err: Error) => {
      console.error("Socket connection error:", err.message);
      setSocketConnected(false);
    };

    const handleNewMessage = (message: ChatMessage) => {
      const conversationId = getConversationId(message);

      if (!conversationId) return;

      const senderId = getMessageSenderId(message);
      const currentStudentId = studentIdRef.current;

      const isOwnMessage =
        Boolean(currentStudentId) &&
        Boolean(senderId) &&
        senderId === currentStudentId;

      setConversations((previous) => {
        const updated = previous.map((conversation) =>
          conversation._id === conversationId
            ? {
                ...conversation,
                lastMessage: message.content,
                lastMessageAt: message.createdAt,
              }
            : conversation
        );

        return updated.sort(
          (a, b) =>
            new Date(b.lastMessageAt || b.createdAt || 0).getTime() -
            new Date(a.lastMessageAt || a.createdAt || 0).getTime()
        );
      });

      if (conversationId === selectedConversationRef.current) {
        setMessages((previous) => {
          if (previous.some((item) => item._id === message._id)) {
            return previous;
          }

          shouldAutoScrollRef.current = true;

          return [...previous, message];
        });

        if (!isOwnMessage) {
          api
            .patch(`/student/chat/${conversationId}/read`)
            .catch((err) => {
              console.error("Unable to mark message as read:", err);
            });
        }
      }
    };

    const handleNewConversation = () => {
      loadConversations();
    };

    const handleChatNotification = (
      notification: ChatNotification
    ) => {
      if (!notification?.conversationId) return;

      const message = notification.message;

      if (!message) {
        loadConversations();
        return;
      }

      const senderId = getMessageSenderId(message);

      const isOwnMessage =
        Boolean(studentIdRef.current) &&
        Boolean(senderId) &&
        senderId === studentIdRef.current;

      if (isOwnMessage) return;

      if (
        notification.conversationId ===
        selectedConversationRef.current
      ) {
        return;
      }

      loadConversations();
    };

    const handleTyping = (data: TypingUpdate) => {
      if (
        !data ||
        data.conversationId !== selectedConversationRef.current ||
        normalizeId(data.userId) === studentIdRef.current
      ) {
        return;
      }

      setTypingUser(data.isTyping ? data.name : "");
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on("message:new", handleNewMessage);
    socket.on("conversation:new", handleNewConversation);
    socket.on("chat:notification", handleChatNotification);
    socket.on("typing:update", handleTyping);

    if (socket.connected) {
      setSocketConnected(true);
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.off("message:new", handleNewMessage);
      socket.off("conversation:new", handleNewConversation);
      socket.off("chat:notification", handleChatNotification);
      socket.off("typing:update", handleTyping);
    };
  }, [loadConversations]);

  // Join selected conversation and load messages.
  useEffect(() => {
    const conversationId = selectedConversation?._id || "";
    const previousConversationId = selectedConversationRef.current;

    if (
      previousConversationId &&
      previousConversationId !== conversationId
    ) {
      socketRef.current?.emit(
        "typing:stop",
        previousConversationId
      );

      socketRef.current?.emit(
        "conversation:leave",
        previousConversationId
      );
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    selectedConversationRef.current = conversationId;

    setTypingUser("");
    setMessageText("");
    setMessageError("");

    shouldAutoScrollRef.current = true;
    isInitialMessageLoadRef.current = true;

    if (conversationId && socketRef.current?.connected) {
      socketRef.current.emit(
        "conversation:join",
        conversationId
      );
    }

    if (conversationId) {
      setMessages([]);
      loadMessages(conversationId, true);
    } else {
      setMessages([]);
    }

    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
    };
  }, [selectedConversation?._id, loadMessages]);

  // Scroll to latest message.
  useEffect(() => {
    const container = messagesContainerRef.current;

    if (!container || messagesLoading) return;

    if (
      isInitialMessageLoadRef.current ||
      shouldAutoScrollRef.current
    ) {
      const behavior: ScrollBehavior =
        isInitialMessageLoadRef.current ? "instant" : "smooth";

      requestAnimationFrame(() => {
        const currentContainer = messagesContainerRef.current;

        if (!currentContainer) return;

        currentContainer.scrollTo({
          top: currentContainer.scrollHeight,
          behavior,
        });
      });

      isInitialMessageLoadRef.current = false;
      shouldAutoScrollRef.current = true;
    }
  }, [messages, typingUser, messagesLoading]);

  // Track whether the user is near the bottom.
  const handleMessagesScroll = () => {
    const container = messagesContainerRef.current;

    if (!container) return;

    const distanceFromBottom =
      container.scrollHeight -
      container.scrollTop -
      container.clientHeight;

    shouldAutoScrollRef.current = distanceFromBottom < 120;
  };

  // Filter conversations.
  const filteredConversations = useMemo(() => {
    const query = search.trim().toLowerCase();

    return conversations
      .filter(
        (conversation) => conversation.type === activeTab
      )
      .filter((conversation) =>
        getConversationTitle(conversation)
          .toLowerCase()
          .includes(query)
      )
      .sort((a, b) => {
        const dateA = new Date(
          a.lastMessageAt || a.createdAt || 0
        ).getTime();

        const dateB = new Date(
          b.lastMessageAt || b.createdAt || 0
        ).getTime();

        return dateB - dateA;
      });
  }, [conversations, activeTab, search]);

  // Filter teachers.
  const filteredTeachers = useMemo(() => {
    const query = teacherSearch.trim().toLowerCase();

    return teachers.filter(
      (teacher) =>
        teacher.name.toLowerCase().includes(query) ||
        teacher.email.toLowerCase().includes(query)
    );
  }, [teachers, teacherSearch]);

  // Unread message count.
  function unreadCount(conversation: Conversation) {
    if (!studentId) return 0;

    return Number(
      conversation.unreadCounts?.[studentId] || 0
    );
  }

  // Change between Personal and Group Chat.
  function openTab(tab: ChatTab) {
    setActiveTab(tab);
    setSearch("");
    setSelectedConversation(null);
    setMessages([]);
    setTypingUser("");
    setError("");
    setMessageError("");
  }

  // Open personal chat dialog.
  async function openPersonalDialog() {
    setDialogError("");
    setTeacherSearch("");
    setShowPersonalDialog(true);

    await loadTeachers();
  }

  // Start personal conversation.
  async function startPersonalChat(teacherId: string) {
    try {
      setCreatingChat(true);
      setDialogError("");

      const response = await api.post(
        "/student/chat/personal",
        { teacherId }
      );

      const data = getApiData<any>(response);
      const conversation = data?.conversation || data;

      if (!conversation?._id) {
        throw new Error("Conversation could not be created.");
      }

      await loadConversations();

      setShowPersonalDialog(false);
      setTeacherSearch("");
      setActiveTab("personal");
      setSelectedConversation(conversation);
    } catch (err) {
      setDialogError(
        getErrorMessage(err, "Unable to start this conversation.")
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
      setMessageError(
        validation.error.issues[0]?.message ||
          "Please enter a valid message."
      );
      return;
    }

    try {
      setSending(true);
      setMessageError("");

      const conversationId = selectedConversation._id;

      shouldAutoScrollRef.current = true;

      const response = await api.post(
        `/student/chat/${conversationId}/messages`,
        {
          content: validation.data.content,
        }
      );

      // Add the returned message immediately.
      const data = getApiData<any>(response);
      const sentMessage: ChatMessage | undefined =
        data?.data?._id
          ? data.data
          : data?._id
            ? data
            : undefined;

      if (sentMessage) {
        setMessages((previous) => {
          if (previous.some((item) => item._id === sentMessage._id)) {
            return previous;
          }

          return [...previous, sentMessage];
        });
      }

      setMessageText("");

      socketRef.current?.emit(
        "typing:stop",
        conversationId
      );

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }

      await loadMessages(conversationId, false);
    } catch (err) {
      setMessageError(
        getErrorMessage(err, "Unable to send your message.")
      );
    } finally {
      setSending(false);
    }
  }

  // Typing events.
  function handleMessageChange(value: string) {
    setMessageText(value);
    setMessageError("");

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
        typingTimeoutRef.current = null;
      }
    }
  }

  // Conversation list item.
  const renderConversation = (conversation: Conversation) => {
    const isSelected =
      selectedConversation?._id === conversation._id;

    const unread = unreadCount(conversation);

    return (
      <button
        key={conversation._id}
        type="button"
        onClick={() => {
          setSelectedConversation(conversation);
          setMessageError("");
        }}
        className={`flex w-full items-center gap-3 border-b p-4 text-left transition-colors hover:bg-muted/70 ${
          isSelected ? "bg-primary/5" : ""
        }`}
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">
          {conversation.type === "group" ? (
            <UsersRound className="h-5 w-5" />
          ) : (
            getInitials(getConversationTitle(conversation))
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-semibold">
              {getConversationTitle(conversation)}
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
  };

  if (loading) {
    return (
      <div className="flex min-h-[500px] items-center justify-center">
        <div className="flex items-center gap-3 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading Student Chat...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Student Chat
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Communicate with your teachers personally and participate in group discussions.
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

          {socketConnected
            ? "Real-time connected"
            : "Connecting..."}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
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

        <div className="grid h-[680px] min-h-0 grid-cols-1 grid-rows-1 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div
            className={`flex min-h-0 flex-col overflow-hidden border-b lg:border-b-0 lg:border-r ${
              selectedConversation ? "hidden lg:flex" : "flex"
            }`}
          >
            <div className="space-y-3 border-b p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-semibold">
                    {activeTab === "personal"
                      ? "Teacher Conversations"
                      : "Group Conversations"}
                  </h2>

                  <p className="text-xs text-muted-foreground">
                    {filteredConversations.length} conversation(s)
                  </p>
                </div>

                {activeTab === "personal" && (
                  <Button
                    size="icon"
                    onClick={openPersonalDialog}
                    title="Start personal chat"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                )}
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
                <div className="flex min-h-[250px] flex-col items-center justify-center px-5 text-center">
                  <div className="mb-3 rounded-full bg-muted p-4">
                    {activeTab === "personal" ? (
                      <User className="h-7 w-7 text-muted-foreground" />
                    ) : (
                      <UsersRound className="h-7 w-7 text-muted-foreground" />
                    )}
                  </div>

                  <p className="font-medium">
                    {activeTab === "personal"
                      ? "No personal chats yet"
                      : "No group chats yet"}
                  </p>

                  <p className="mt-1 text-xs text-muted-foreground">
                    {activeTab === "personal"
                      ? "Start a personal conversation with one of your teachers."
                      : "Group conversations you belong to will appear here."}
                  </p>

                  {activeTab === "personal" && (
                    <Button
                      size="sm"
                      className="mt-4 gap-2"
                      onClick={openPersonalDialog}
                    >
                      <Plus className="h-4 w-4" />
                      New Chat
                    </Button>
                  )}
                </div>
              ) : (
                filteredConversations.map(renderConversation)
              )}
            </div>
          </div>

          <div
            className={`flex h-full min-h-0 flex-col overflow-hidden bg-[#efeae2] dark:bg-[#151e23] ${
              !selectedConversation ? "hidden lg:flex" : "flex"
            }`}
          >
            {!selectedConversation ? (
              <div className="flex flex-1 flex-col items-center justify-center bg-muted/20 px-6 py-16 text-center">
                <div className="mb-5 rounded-full bg-primary/10 p-6">
                  <MessagesSquare className="h-10 w-10 text-primary" />
                </div>

                <h2 className="text-lg font-semibold">
                  Welcome to Student Chat
                </h2>

                <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                  Choose a teacher or group from the conversation list to view messages and start chatting.
                </p>
              </div>
            ) : (
              <>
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
                        getConversationTitle(selectedConversation)
                      )
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold">
                      {getConversationTitle(selectedConversation)}
                    </h2>

                    <p className="text-xs text-muted-foreground">
                      {selectedConversation.type === "group"
                        ? `${selectedConversation.members?.length || 0} members · Group Chat`
                        : "Personal conversation"}
                    </p>

                    {typingUser && (
                      <p className="mt-1 text-xs font-medium text-green-600">
                        {typingUser} is typing...
                      </p>
                    )}
                  </div>

                  <div className="hidden text-xs text-muted-foreground sm:block">
                    {socketConnected
                      ? "Online connection"
                      : "Connecting"}
                  </div>
                </div>

                <div
                  ref={messagesContainerRef}
                  onScroll={handleMessagesScroll}
                  className="min-h-0 flex-1 space-y-3 overflow-x-hidden overflow-y-auto px-3 py-5 sm:px-6"
                >
                  {messagesLoading ? (
                    <div className="flex justify-center py-10">
                      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    </div>
                  ) : messageError && messages.length === 0 ? (
                    <div className="flex min-h-[250px] flex-col items-center justify-center text-center">
                      <p className="text-sm text-destructive">
                        {messageError}
                      </p>

                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-3"
                        onClick={() =>
                          loadMessages(selectedConversation._id)
                        }
                      >
                        Try Again
                      </Button>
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
                      const senderId =
                        getMessageSenderId(message);

                      const currentStudentId =
                        studentIdRef.current ||
                        studentId ||
                        getConversationStudentId(
                          selectedConversation
                        );

                      const isOwnMessage =
                        Boolean(currentStudentId) &&
                        Boolean(senderId) &&
                        senderId === currentStudentId;

                      const previousMessage = messages[index - 1];

                      const previousSenderId = previousMessage
                        ? getMessageSenderId(previousMessage)
                        : "";

                      const showSender =
                        selectedConversation.type === "group" &&
                        !isOwnMessage &&
                        previousSenderId !== senderId;

                      const currentDate = new Date(
                        message.createdAt
                      );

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

                <div className="shrink-0 border-t bg-card p-3 sm:p-4">
                  {messageError && messages.length > 0 && (
                    <p className="mb-2 text-xs text-destructive">
                      {messageError}
                    </p>
                  )}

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

      <Dialog
        open={showPersonalDialog}
        onOpenChange={setShowPersonalDialog}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Start Personal Chat</DialogTitle>

            <DialogDescription>
              Select a teacher from your enrolled subjects to start a personal conversation.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

              <Input
                value={teacherSearch}
                onChange={(event) =>
                  setTeacherSearch(event.target.value)
                }
                placeholder="Search teachers..."
                className="pl-9"
              />
            </div>

            {teacherLoading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
                Loading your teachers...
              </div>
            ) : dialogError ? (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                {dialogError}
              </div>
            ) : filteredTeachers.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center">
                <GraduationCap className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />

                <p className="text-sm font-medium">
                  {teachers.length === 0
                    ? "No teachers found"
                    : "No matching teachers"}
                </p>

                <p className="mt-1 text-xs text-muted-foreground">
                  {teachers.length === 0
                    ? "Teachers assigned to your enrolled subjects will appear here."
                    : "Try searching with a different name or email."}
                </p>
              </div>
            ) : (
              <div className="max-h-[350px] space-y-2 overflow-y-auto">
                {filteredTeachers.map((teacher) => (
                  <Button
                    key={teacher._id}
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      startPersonalChat(teacher._id)
                    }
                    disabled={creatingChat}
                    className="h-auto w-full justify-start gap-3 rounded-lg border p-3 text-left"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                      {getInitials(teacher.name)}
                    </div>

                    <div className="min-w-0 flex-1 text-left">
                      <p className="truncate text-sm font-semibold">
                        {teacher.name}
                      </p>

                      <p className="truncate text-xs text-muted-foreground">
                        {teacher.email}
                      </p>

                      {teacher.subjects?.length ? (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {teacher.subjects.map((subject, index) => (
                            <span
                              key={subject._id || `${subject.name}-${index}`}
                              className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground"
                            >
                              <BookOpen className="h-3 w-3" />
                              {subject.name}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <MessageCircle className="h-5 w-5 shrink-0 text-primary" />
                  </Button>
                ))}
              </div>
            )}

            {dialogError && !teacherLoading && filteredTeachers.length > 0 && (
              <p className="text-sm text-destructive">
                {dialogError}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowPersonalDialog(false)}
              disabled={creatingChat}
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
