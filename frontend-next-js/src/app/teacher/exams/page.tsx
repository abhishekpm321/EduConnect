
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import api from "@/services/api";
import { z } from "zod";

import {
  Plus,
  Search,
  FileText,
  CheckCircle,
  XCircle,
  Edit,
  Trash2,
  Eye,
  Send,
  X,
  RefreshCw,
  ClipboardList,
  CircleHelp,
  CalendarDays,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { Calendar } from "@/components/ui/calendar";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { ScrollArea } from "@/components/ui/scroll-area";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// ==========================================
// TYPES
// ==========================================

interface Subject {
  _id: string;
  name: string;
  code?: string;
  category?: string;
}

type ExamStatus = "draft" | "published" | "closed";

type QuestionType =
  | "mcq"
  | "true_false"
  | "short_answer"
  | "descriptive";

interface Exam {
  _id: string;
  title: string;
  description?: string;
  subject: Subject | string;
  duration: number;
  totalMarks: number;
  negativeMarking: number;
  startDate: string;
  endDate: string;
  status: ExamStatus;
  createdAt?: string;
}

interface Question {
  _id: string;
  exam: string;
  questionText: string;
  questionType: QuestionType;
  options: string[];
  correctAnswer: string;
  marks: number;
  order: number;
}

interface ExamStats {
  totalExams: number;
  draftExams: number;
  publishedExams: number;
  closedExams: number;
}

interface ExamForm {
  title: string;
  description: string;
  subject: string;
  duration: string;
  totalMarks: string;
  negativeMarking: string;
  startDate: string;
  endDate: string;
}

interface QuestionForm {
  questionText: string;
  questionType: QuestionType;
  options: string[];
  correctAnswer: string;
  marks: string;
}

interface ConfirmAction {
  title: string;
  description: string;
  confirmText: string;
  destructive?: boolean;
  action: () => Promise<void>;
}

// ==========================================
// VALIDATION
// ==========================================

const examSchema = z
  .object({
    title: z.string().trim()
      .min(3, "Exam title must contain at least 3 characters.")
      .max(100, "Exam title cannot exceed 100 characters."),
    description: z.string()
      .max(500, "Description cannot exceed 500 characters."),
    subject: z.string().min(1, "Please select a subject."),
    duration: z.coerce.number()
      .min(1, "Duration must be at least 1 minute.")
      .max(1440, "Duration cannot exceed 1440 minutes."),
    totalMarks: z.coerce.number()
      .min(1, "Total marks must be at least 1.")
      .max(100000, "Total marks are too high."),
    negativeMarking: z.coerce.number()
      .min(0, "Negative marking cannot be negative."),
    startDate: z.string().min(1, "Please select the start date."),
    endDate: z.string().min(1, "Please select the end date."),
  })
  .refine(
    (data) => new Date(data.endDate) > new Date(data.startDate),
    {
      message: "End date must be after start date.",
      path: ["endDate"],
    }
  );

const questionSchema = z
  .object({
    questionText: z.string().trim()
      .min(3, "Question must contain at least 3 characters."),
    questionType: z.enum([
      "mcq",
      "true_false",
      "short_answer",
      "descriptive",
    ]),
    options: z.array(z.string()),
    correctAnswer: z.string(),
    marks: z.coerce.number()
      .min(0.01, "Marks must be greater than zero."),
  })
  .superRefine((data, ctx) => {
    if (data.questionType === "mcq") {
      const options = data.options
        .map((option) => option.trim())
        .filter(Boolean);

      if (options.length < 2) {
        ctx.addIssue({
          code: "custom",
          message: "Add at least two options.",
          path: ["options"],
        });
      }

      if (new Set(options).size !== options.length) {
        ctx.addIssue({
          code: "custom",
          message: "MCQ options must be different.",
          path: ["options"],
        });
      }

      if (
        !data.correctAnswer ||
        !options.includes(data.correctAnswer.trim())
      ) {
        ctx.addIssue({
          code: "custom",
          message: "Select a valid correct answer.",
          path: ["correctAnswer"],
        });
      }
    }

    if (
      data.questionType === "true_false" &&
      !["true", "false"].includes(data.correctAnswer)
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Select the correct answer.",
        path: ["correctAnswer"],
      });
    }
  });

// ==========================================
// INITIAL VALUES
// ==========================================

const emptyExamForm: ExamForm = {
  title: "",
  description: "",
  subject: "",
  duration: "60",
  totalMarks: "100",
  negativeMarking: "0",
  startDate: "",
  endDate: "",
};

const emptyQuestionForm: QuestionForm = {
  questionText: "",
  questionType: "mcq",
  options: ["", "", "", ""],
  correctAnswer: "",
  marks: "1",
};

// ==========================================
// HELPERS
// ==========================================

const getSubjectName = (subject: Subject | string) => {
  return typeof subject === "object" && subject !== null
    ? subject.name || "Unknown subject"
    : "Subject";
};

const getSubjectCode = (subject: Subject | string) => {
  return typeof subject === "object" && subject !== null
    ? subject.code || ""
    : "";
};

const formatDate = (date: string) => {
  if (!date) return "Not set";

  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const toDateTimeLocal = (date: string) => {
  if (!date) return "";

  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "";

  const localDate = new Date(
    parsed.getTime() - parsed.getTimezoneOffset() * 60000
  );

  return localDate.toISOString().slice(0, 16);
};

const datePart = (value: string) =>
  value ? value.slice(0, 10) : "";

const timePart = (value: string) =>
  value ? value.slice(11, 16) : "09:00";

const combineDateTime = (date: string, time: string) => {
  if (!date) return "";
  return `${date}T${time || "09:00"}`;
};

const dateFromValue = (value: string): Date | undefined => {
  if (!value) return undefined;

  const [year, month, day] = value.split("-").map(Number);

  if (!year || !month || !day) return undefined;

  return new Date(year, month - 1, day);
};

const getErrorMessage = (error: unknown, fallback: string) => {
  const axiosError = error as {
    response?: { data?: { message?: string } };
  };

  return axiosError?.response?.data?.message || fallback;
};

const timeOptions = Array.from({ length: 96 }, (_, index) => {
  const hours = Math.floor(index / 4);
  const minutes = (index % 4) * 15;

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
});

// ==========================================
// STATUS BADGE
// ==========================================

function StatusBadge({ status }: { status: ExamStatus }) {
  const styles: Record<ExamStatus, string> = {
    draft:
      "border-amber-200 bg-amber-100 text-amber-800 hover:bg-amber-100",
    published:
      "border-emerald-200 bg-emerald-100 text-emerald-800 hover:bg-emerald-100",
    closed:
      "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-100",
  };

  return (
    <Badge
      variant="outline"
      className={`px-3 py-1 font-semibold capitalize ${styles[status]}`}
    >
      {status}
    </Badge>
  );
}

// ==========================================
// DATE AND TIME PICKER
// ==========================================

function ExamDatePicker({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const selectedDate = dateFromValue(datePart(value));

  return (
    <div className="space-y-2">
      <Label>{label} *</Label>

      <div className="grid grid-cols-1 gap-2">
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className="w-full justify-start text-left font-normal border-slate-200 hover:border-blue-300 hover:bg-blue-50"
            >
              <CalendarDays className="mr-2 h-4 w-4 text-blue-600" />
              {selectedDate
                ? selectedDate.toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })
                : "Choose date"}
            </Button>
          </PopoverTrigger>

          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={(date) => {
                if (!date) return;

                const year = date.getFullYear();
                const month = String(date.getMonth() + 1).padStart(2, "0");
                const day = String(date.getDate()).padStart(2, "0");

                const selected = `${year}-${month}-${day}`;

                onChange(combineDateTime(selected, timePart(value)));
              }}
            />
          </PopoverContent>
        </Popover>

        <Select
          value={timePart(value)}
          onValueChange={(time) =>
            onChange(combineDateTime(datePart(value), time))
          }
        >
          <SelectTrigger className="w-full border-slate-200">
            <SelectValue placeholder="Select time" />
          </SelectTrigger>

          <SelectContent className="max-h-60">
            {timeOptions.map((time) => (
              <SelectItem key={time} value={time}>
                {time}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <p className="text-xs text-muted-foreground">
        Select a date and time in 15-minute intervals.
      </p>

      {error && (
        <p className="text-xs text-destructive">{error}</p>
      )}
    </div>
  );
}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function TeacherExamsPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  const [stats, setStats] = useState<ExamStats>({
    totalExams: 0,
    draftExams: 0,
    publishedExams: 0,
    closedExams: 0,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [detailsError, setDetailsError] = useState("");
  const [publishFromDetails, setPublishFromDetails] = useState(false);

  const [showExamForm, setShowExamForm] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [examForm, setExamForm] = useState<ExamForm>(emptyExamForm);
  const [examErrors, setExamErrors] = useState<Record<string, string>>({});

  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionsLoading, setQuestionsLoading] = useState(false);

  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [questionForm, setQuestionForm] =
    useState<QuestionForm>(emptyQuestionForm);
  const [questionErrors, setQuestionErrors] =
    useState<Record<string, string>>({});

  const [showExamDetails, setShowExamDetails] = useState(false);

  const [confirmAction, setConfirmAction] =
    useState<ConfirmAction | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // ==========================================
  // FETCH DATA
  // ==========================================

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [examResponse, subjectResponse] = await Promise.all([
        api.get("/teacher/exams"),
        api.get("/teacher/subjects"),
      ]);

      const examData = examResponse.data;

      setExams(examData.exams || []);
      setStats(examData.stats || {
        totalExams: 0,
        draftExams: 0,
        publishedExams: 0,
        closedExams: 0,
      });

      const subjectData = subjectResponse.data;

      setSubjects(
        subjectData.subjects ||
        subjectData.data ||
        []
      );
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to load exam management.")
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ==========================================
  // FILTER
  // ==========================================

  const filteredExams = useMemo(() => {
    return exams.filter((exam) => {
      const matchesSearch =
        exam.title.toLowerCase().includes(search.toLowerCase()) ||
        getSubjectName(exam.subject)
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === "all" || exam.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [exams, search, statusFilter]);

  // ==========================================
  // EXAM FORM
  // ==========================================

  const openCreateExam = () => {
    setEditingExam(null);
    setExamForm(emptyExamForm);
    setExamErrors({});
    setError("");
    setShowExamForm(true);
  };

  const openEditExam = (exam: Exam) => {
    setEditingExam(exam);

    setExamForm({
      title: exam.title,
      description: exam.description || "",
      subject: typeof exam.subject === "object"
        ? exam.subject._id
        : exam.subject,
      duration: String(exam.duration),
      totalMarks: String(exam.totalMarks),
      negativeMarking: String(exam.negativeMarking || 0),
      startDate: toDateTimeLocal(exam.startDate),
      endDate: toDateTimeLocal(exam.endDate),
    });

    setExamErrors({});
    setError("");
    setShowExamForm(true);
  };

  const handleExamFormChange = (
    field: keyof ExamForm,
    value: string
  ) => {
    setExamForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setExamErrors((previous) => ({
      ...previous,
      [field]: "",
    }));
  };

  const saveExam = async () => {
    setError("");
    setMessage("");

    const validation = examSchema.safeParse(examForm);

    if (!validation.success) {
      const errors: Record<string, string> = {};

      validation.error.issues.forEach((issue) => {
        errors[String(issue.path[0])] = issue.message;
      });

      setExamErrors(errors);
      return;
    }

    try {
      setSaving(true);

      const payload = {
        ...validation.data,
        duration: Number(validation.data.duration),
        totalMarks: Number(validation.data.totalMarks),
        negativeMarking: Number(validation.data.negativeMarking),
        startDate: new Date(validation.data.startDate).toISOString(),
        endDate: new Date(validation.data.endDate).toISOString(),
      };

      if (editingExam) {
        await api.put(`/teacher/exams/${editingExam._id}`, payload);
        setMessage("Exam updated successfully.");
      } else {
        await api.post("/teacher/exams", payload);
        setMessage("Exam created successfully.");
      }

      setShowExamForm(false);
      setEditingExam(null);
      setExamForm(emptyExamForm);
      setExamErrors({});

      await fetchData();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to save exam."));
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // QUESTION MANAGEMENT
  // ==========================================

  const closeExamDetails = () => {
    setShowExamDetails(false);
    setShowQuestionForm(false);
    setSelectedExam(null);
    setQuestions([]);
    setDetailsError("");
  };

  const loadQuestions = async (exam: Exam) => {
    try {
      setQuestionsLoading(true);
      setError("");
      setDetailsError("");

      const response = await api.get(`/teacher/exams/${exam._id}`);

      setSelectedExam(response.data.exam);
      setQuestions(response.data.questions || []);
      setShowExamDetails(true);
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to load exam questions.")
      );
    } finally {
      setQuestionsLoading(false);
    }
  };

  const openAddQuestion = () => {
    setEditingQuestion(null);
    setQuestionForm(emptyQuestionForm);
    setQuestionErrors({});
    setError("");
    setDetailsError("");
    setShowQuestionForm(true);
  };

  const openEditQuestion = (question: Question) => {
    setEditingQuestion(question);

    setQuestionForm({
      questionText: question.questionText,
      questionType: question.questionType,
      options: question.questionType === "mcq"
        ? [
            ...question.options,
            ...Array(Math.max(0, 4 - question.options.length)).fill(""),
          ].slice(0, 4)
        : ["", "", "", ""],
      correctAnswer: question.correctAnswer || "",
      marks: String(question.marks),
    });

    setQuestionErrors({});
    setError("");
    setDetailsError("");
    setShowQuestionForm(true);
  };

  const handleQuestionChange = (
    field: keyof QuestionForm,
    value: string | string[]
  ) => {
    setQuestionForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setQuestionErrors((previous) => ({
      ...previous,
      [field]: "",
    }));
  };

  const handleQuestionTypeChange = (value: QuestionType) => {
    setQuestionForm((previous) => ({
      ...previous,
      questionType: value,
      options: ["", "", "", ""],
      correctAnswer: "",
    }));

    setQuestionErrors({});
  };

  const handleOptionChange = (index: number, value: string) => {
    const updatedOptions = [...questionForm.options];
    const oldValue = updatedOptions[index];

    updatedOptions[index] = value;

    setQuestionForm((previous) => ({
      ...previous,
      options: updatedOptions,
      correctAnswer: previous.correctAnswer === oldValue
        ? ""
        : previous.correctAnswer,
    }));

    setQuestionErrors((previous) => ({
      ...previous,
      options: "",
      correctAnswer: "",
    }));
  };

  const saveQuestion = async () => {
    if (!selectedExam) return;

    setError("");
    setMessage("");

    const validation = questionSchema.safeParse({
      ...questionForm,
      marks: Number(questionForm.marks),
      options: questionForm.options
        .map((option) => option.trim())
        .filter(Boolean),
    });

    if (!validation.success) {
      const errors: Record<string, string> = {};

      validation.error.issues.forEach((issue) => {
        errors[String(issue.path[0])] = issue.message;
      });

      setQuestionErrors(errors);
      return;
    }

    const payload = {
      questionText: validation.data.questionText,
      questionType: validation.data.questionType,
      options: validation.data.questionType === "mcq"
        ? validation.data.options.map((option) => option.trim())
        : [],
      correctAnswer:
        validation.data.questionType === "mcq" ||
        validation.data.questionType === "true_false"
          ? validation.data.correctAnswer
          : "",
      marks: Number(validation.data.marks),
    };

    try {
      setSaving(true);

      if (editingQuestion) {
        await api.put(
          `/teacher/exams/${selectedExam._id}/questions/${editingQuestion._id}`,
          payload
        );
        setMessage("Question updated successfully.");
      } else {
        await api.post(
          `/teacher/exams/${selectedExam._id}/questions`,
          payload
        );
        setMessage("Question added successfully.");
      }

      setShowQuestionForm(false);
      setEditingQuestion(null);
      setQuestionForm(emptyQuestionForm);
      setQuestionErrors({});

      await loadQuestions(selectedExam);
      await fetchData();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to save question."));
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // CONFIRMATION ACTIONS
  // ==========================================

  const runConfirmedAction = async () => {
    if (!confirmAction) return;

    try {
      setConfirmLoading(true);
      setError("");
      setDetailsError("");
      setMessage("");

      await confirmAction.action();
      setConfirmAction(null);
    } catch (err) {
      const errorMessage = getErrorMessage(
        err,
        "The action could not be completed."
      );

      if (confirmAction.title === "Publish exam?" && publishFromDetails) {
        setDetailsError(errorMessage);
      } else {
        setError(errorMessage);
      }
      setConfirmAction(null);
    } finally {
      setPublishFromDetails(false);
      setConfirmLoading(false);
    }
  };

  const confirmDeleteExam = (exam: Exam) => {
    setConfirmAction({
      title: "Delete exam?",
      description:
        "This will permanently delete this draft exam and all its questions. This action cannot be undone.",
      confirmText: "Delete Exam",
      destructive: true,
      action: async () => {
        await api.delete(`/teacher/exams/${exam._id}`);
        setMessage("Exam deleted successfully.");
        await fetchData();
      },
    });
  };

  const confirmDeleteQuestion = (question: Question) => {
    if (!selectedExam) return;

    setConfirmAction({
      title: "Delete question?",
      description:
        "Are you sure you want to permanently delete this question?",
      confirmText: "Delete Question",
      destructive: true,
      action: async () => {
        await api.delete(
          `/teacher/exams/${selectedExam._id}/questions/${question._id}`
        );

        setMessage("Question deleted successfully.");
        await loadQuestions(selectedExam);
        await fetchData();
      },
    });
  };

  const confirmPublishExam = (exam: Exam, fromDetails = false) => {
    setPublishFromDetails(fromDetails);
    setDetailsError("");
    setConfirmAction({
      title: "Publish exam?",
      description:
        "Students will be able to access this exam according to its scheduled dates. Make sure all questions and marks are correct.",
      confirmText: "Publish Exam",
      action: async () => {
        await api.patch(`/teacher/exams/${exam._id}/publish`);
        setMessage("Exam published successfully.");

        await fetchData();

        if (selectedExam?._id === exam._id) {
          await loadQuestions(exam);
        }
      },
    });
  };

  const confirmCloseExam = (exam: Exam) => {
    setConfirmAction({
      title: "Close exam?",
      description:
        "This will change the exam status to closed. Students will no longer be able to access it as an active exam.",
      confirmText: "Close Exam",
      destructive: true,
      action: async () => {
        await api.patch(`/teacher/exams/${exam._id}/close`);
        setMessage("Exam closed successfully.");

        await fetchData();

        if (selectedExam?._id === exam._id) {
          await loadQuestions(exam);
        }
      },
    });
  };

  // ==========================================
  // QUESTION MARKS
  // ==========================================

  const questionMarks = questions.reduce(
    (total, question) => total + Number(question.marks),
    0
  );

  const remainingMarks = selectedExam
    ? Number(selectedExam.totalMarks) - questionMarks
    : 0;

  const questionTypeLabel = (type: QuestionType) => {
    const labels: Record<QuestionType, string> = {
      mcq: "Multiple Choice",
      true_false: "True / False",
      short_answer: "Short Answer",
      descriptive: "Descriptive",
    };

    return labels[type];
  };

  // ==========================================
  // LOADING
  // ==========================================

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center bg-slate-50/70">
        <Card className="w-full max-w-sm border-blue-100 shadow-md">
          <CardContent className="flex flex-col items-center gap-3 pt-6">
            <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
            <p className="text-sm text-muted-foreground">
              Loading exam management...
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ==========================================
  // MAIN UI
  // ==========================================

  return (
    <div className="min-h-full space-y-6 bg-slate-50/70 p-4 md:p-6">

      {/* HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="bg-gradient-to-r from-blue-700 to-indigo-600 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
            Exam Management
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create exams, manage questions and publish assessments.
          </p>
        </div>

        <Button
          onClick={openCreateExam}
          className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md transition-all hover:from-blue-700 hover:to-indigo-700 hover:shadow-lg"
        >
          <Plus className="mr-2 h-4 w-4" />
          Create Exam
        </Button>
      </div>

      {/* MESSAGES */}
      {message && (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900 [&>svg]:text-emerald-600">
          <CheckCircle className="h-4 w-4" />
          <AlertTitle>Success</AlertTitle>
          <AlertDescription className="flex items-center justify-between gap-3 text-emerald-800">
            <span>{message}</span>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-900"
              onClick={() => setMessage("")}
              aria-label="Dismiss success message"
            >
              <X className="h-4 w-4" />
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert
          variant="destructive"
          className="border-rose-200 bg-rose-50 text-rose-900"
        >
          <XCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-rose-700 hover:bg-rose-100 hover:text-rose-900"
              onClick={() => setError("")}
              aria-label="Dismiss error message"
            >
              <X className="h-4 w-4" />
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total Exams",
            value: stats.totalExams,
            icon: FileText,
            color: "text-blue-600",
            background: "bg-blue-100",
            border: "border-blue-200",
          },
          {
            label: "Draft Exams",
            value: stats.draftExams,
            icon: ClipboardList,
            color: "text-amber-600",
            background: "bg-amber-100",
            border: "border-amber-200",
          },
          {
            label: "Published Exams",
            value: stats.publishedExams,
            icon: CheckCircle,
            color: "text-emerald-600",
            background: "bg-emerald-100",
            border: "border-emerald-200",
          },
          {
            label: "Closed Exams",
            value: stats.closedExams,
            icon: XCircle,
            color: "text-rose-600",
            background: "bg-rose-100",
            border: "border-rose-200",
          },
        ].map((item) => {
          const Icon = item.icon;

          return (
            <Card
              key={item.label}
              className={`border ${item.border} shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md`}
            >
              <CardContent className="flex items-center justify-between pt-6">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    {item.label}
                  </p>
                  <p className={`mt-2 text-3xl font-bold ${item.color}`}>
                    {item.value}
                  </p>
                </div>

                <div className={`rounded-xl ${item.background} p-3 ${item.color}`}>
                  <Icon className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* SEARCH AND FILTER */}
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="flex flex-col gap-3 pt-6 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-500" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search exam or subject..."
              className="border-slate-200 bg-white pl-10 focus-visible:ring-blue-500"
            />
          </div>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full border-slate-200 bg-white md:w-[200px]">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* EXAM LIST */}
      <Card className="overflow-hidden border-slate-200 shadow-sm">
        <CardHeader className="border-b border-slate-100 bg-white">
          <CardTitle className="text-slate-800">Your Exams</CardTitle>
          <CardDescription>
            {filteredExams.length} exam(s) found
          </CardDescription>
        </CardHeader>

        <CardContent className="bg-white">
          {filteredExams.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="rounded-full bg-blue-100 p-4 text-blue-600">
                <FileText className="h-8 w-8" />
              </div>

              <h3 className="mt-4 font-semibold text-slate-800">
                No exams found
              </h3>

              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Create your first exam or change your search and filter.
              </p>

              {exams.length === 0 && (
                <Button
                  onClick={openCreateExam}
                  className="mt-5 bg-blue-600 text-white hover:bg-blue-700"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Create your first exam
                </Button>
              )}
            </div>
          ) : (
            <>
              {/* DESKTOP TABLE */}
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50 hover:bg-slate-50">
                      <TableHead>Exam</TableHead>
                      <TableHead>Subject</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead>Marks</TableHead>
                      <TableHead>Schedule</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {filteredExams.map((exam) => (
                      <TableRow
                        key={exam._id}
                        className="transition-colors hover:bg-blue-50/60"
                      >
                        <TableCell>
                          <p className="font-semibold text-slate-800">
                            {exam.title}
                          </p>
                          <p className="mt-1 max-w-[220px] truncate text-xs text-muted-foreground">
                            {exam.description || "No description"}
                          </p>
                        </TableCell>

                        <TableCell>
                          <p className="font-medium text-slate-700">
                            {getSubjectName(exam.subject)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {getSubjectCode(exam.subject)}
                          </p>
                        </TableCell>

                        <TableCell>{exam.duration} min</TableCell>

                        <TableCell className="font-medium text-blue-700">
                          {exam.totalMarks}
                        </TableCell>

                        <TableCell>
                          <p className="text-xs">
                            Start: {formatDate(exam.startDate)}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            End: {formatDate(exam.endDate)}
                          </p>
                        </TableCell>

                        <TableCell>
                          <StatusBadge status={exam.status} />
                        </TableCell>

                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              title="View questions"
                              className="text-blue-600 hover:bg-blue-100 hover:text-blue-700"
                              onClick={() => loadQuestions(exam)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>

                            {exam.status === "draft" && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title="Edit exam"
                                  className="text-amber-600 hover:bg-amber-100 hover:text-amber-700"
                                  onClick={() => openEditExam(exam)}
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>

                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title="Publish exam"
                                  className="text-green-600 hover:bg-green-100 hover:text-green-700"
                                  onClick={() => confirmPublishExam(exam)}
                                >
                                  <Send className="h-4 w-4" />
                                </Button>

                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title="Delete exam"
                                  className="text-rose-600 hover:bg-rose-100 hover:text-rose-700"
                                  onClick={() => confirmDeleteExam(exam)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </>
                            )}

                            {exam.status === "published" && (
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Close exam"
                                className="text-rose-600 hover:bg-rose-100 hover:text-rose-700"
                                onClick={() => confirmCloseExam(exam)}
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* MOBILE CARDS */}
              <div className="space-y-3 md:hidden">
                {filteredExams.map((exam) => (
                  <Card
                    key={exam._id}
                    className="border-slate-200 shadow-sm transition-all hover:border-blue-200 hover:shadow-md"
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <CardTitle className="text-base text-slate-800">
                            {exam.title}
                          </CardTitle>
                          <CardDescription className="mt-1">
                            {getSubjectName(exam.subject)}
                          </CardDescription>
                        </div>
                        <StatusBadge status={exam.status} />
                      </div>
                    </CardHeader>

                    <CardContent>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <p className="text-xs text-muted-foreground">
                            Duration
                          </p>
                          <p className="mt-1 font-medium">
                            {exam.duration} minutes
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-muted-foreground">
                            Total marks
                          </p>
                          <p className="mt-1 font-medium text-blue-700">
                            {exam.totalMarks}
                          </p>
                        </div>

                        <div className="col-span-2">
                          <p className="text-xs text-muted-foreground">
                            Start date
                          </p>
                          <p className="mt-1 font-medium">
                            {formatDate(exam.startDate)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2 border-t pt-3">
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-blue-200 text-blue-700 hover:bg-blue-50"
                          onClick={() => loadQuestions(exam)}
                        >
                          <Eye className="mr-1 h-3 w-3" />
                          View
                        </Button>

                        {exam.status === "draft" && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-amber-200 text-amber-700 hover:bg-amber-50"
                              onClick={() => openEditExam(exam)}
                            >
                              <Edit className="mr-1 h-3 w-3" />
                              Edit
                            </Button>

                            <Button
                              size="sm"
                              variant="outline"
                              className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                              onClick={() => confirmPublishExam(exam)}
                            >
                              <Send className="mr-1 h-3 w-3" />
                              Publish
                            </Button>

                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => confirmDeleteExam(exam)}
                            >
                              <Trash2 className="mr-1 h-3 w-3" />
                              Delete
                            </Button>
                          </>
                        )}

                        {exam.status === "published" && (
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => confirmCloseExam(exam)}
                          >
                            <XCircle className="mr-1 h-3 w-3" />
                            Close
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* CREATE / EDIT EXAM DIALOG */}
      <Dialog
        open={showExamForm}
        onOpenChange={(open) => {
          if (!open && !saving) {
            setShowExamForm(false);
          }
        }}
      >
        <DialogContent className="max-h-[92dvh] overflow-y-auto border-blue-100 sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl text-blue-700">
              {editingExam ? "Edit Exam" : "Create New Exam"}
            </DialogTitle>
            <DialogDescription>
              Enter the exam details below.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-2">
            <div className="space-y-2">
              <Label>Exam title *</Label>
              <Input
                value={examForm.title}
                onChange={(event) =>
                  handleExamFormChange("title", event.target.value)
                }
                placeholder="Enter exam title"
                maxLength={100}
              />
              {examErrors.title && (
                <p className="text-xs text-destructive">
                  {examErrors.title}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={examForm.description}
                onChange={(event) =>
                  handleExamFormChange("description", event.target.value)
                }
                placeholder="Enter exam instructions or description"
                rows={3}
                maxLength={500}
              />
              <p className="text-right text-xs text-muted-foreground">
                {examForm.description.length}/500
              </p>
              {examErrors.description && (
                <p className="text-xs text-destructive">
                  {examErrors.description}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Subject *</Label>
              <Select
                value={examForm.subject}
                onValueChange={(value) =>
                  handleExamFormChange("subject", value)
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select assigned subject" />
                </SelectTrigger>
                <SelectContent>
                  {subjects.map((subject) => (
                    <SelectItem key={subject._id} value={subject._id}>
                      {subject.name}
                      {subject.code ? ` (${subject.code})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {examErrors.subject && (
                <p className="text-xs text-destructive">
                  {examErrors.subject}
                </p>
              )}

              {subjects.length === 0 && (
                <Alert className="border-amber-200 bg-amber-50 text-amber-900">
                  <AlertDescription>
                    No assigned subjects were found.
                  </AlertDescription>
                </Alert>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>Duration (minutes) *</Label>
                <Input
                  type="number"
                  min="1"
                  max="1440"
                  value={examForm.duration}
                  onChange={(event) =>
                    handleExamFormChange("duration", event.target.value)
                  }
                />
                {examErrors.duration && (
                  <p className="text-xs text-destructive">
                    {examErrors.duration}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label>Total marks *</Label>
                <Input
                  type="number"
                  min="1"
                  value={examForm.totalMarks}
                  onChange={(event) =>
                    handleExamFormChange("totalMarks", event.target.value)
                  }
                />
                {examErrors.totalMarks && (
                  <p className="text-xs text-destructive">
                    {examErrors.totalMarks}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label>Negative marking</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.25"
                  value={examForm.negativeMarking}
                  onChange={(event) =>
                    handleExamFormChange(
                      "negativeMarking",
                      event.target.value
                    )
                  }
                />
                {examErrors.negativeMarking && (
                  <p className="text-xs text-destructive">
                    {examErrors.negativeMarking}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <ExamDatePicker
                label="Start date and time"
                value={examForm.startDate}
                onChange={(value) =>
                  handleExamFormChange("startDate", value)
                }
                error={examErrors.startDate}
              />

              <ExamDatePicker
                label="End date and time"
                value={examForm.endDate}
                onChange={(value) =>
                  handleExamFormChange("endDate", value)
                }
                error={examErrors.endDate}
              />
            </div>

            <Alert className="border-blue-200 bg-blue-50 text-blue-900 [&>svg]:text-blue-600">
              <CircleHelp className="h-4 w-4" />
              <AlertTitle>Important</AlertTitle>
              <AlertDescription className="text-blue-800">
                Exams are saved as drafts. Add questions and make sure their
                marks equal the total marks before publishing.
              </AlertDescription>
            </Alert>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowExamForm(false)}
              disabled={saving}
            >
              Cancel
            </Button>

            <Button
              onClick={saveExam}
              disabled={saving}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {saving && (
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              )}
              {editingExam ? "Save Changes" : "Create Exam"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* VIEW QUESTIONS DIALOG */}
      <Dialog
        open={showExamDetails}
        onOpenChange={(open) => {
          if (!open) closeExamDetails();
        }}
      >
        {selectedExam && (
          <DialogContent className="flex h-[90vh] max-h-[900px] w-[calc(100%-1rem)] max-w-5xl flex-col gap-0 overflow-hidden border-blue-100 p-0 sm:max-w-5xl">
            <DialogHeader className="shrink-0 border-b border-slate-200 bg-blue-50/60 px-5 py-4 pr-12 text-left sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="text-lg font-bold text-blue-800">
                  {selectedExam.title}
                </DialogTitle>
                <StatusBadge status={selectedExam.status} />
              </div>

              <DialogDescription>
                {getSubjectName(selectedExam.subject)} ·{" "}
                {selectedExam.duration} minutes ·{" "}
                {selectedExam.totalMarks} marks
              </DialogDescription>
            </DialogHeader>

            {detailsError && (
              <div className="mx-4 mt-4 flex items-start justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 sm:mx-6">
                <p className="min-w-0">{detailsError}</p>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="-mt-1 h-7 w-7 shrink-0 text-rose-700 hover:bg-rose-100 hover:text-rose-900"
                  onClick={() => setDetailsError("")}
                  aria-label="Dismiss error message"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            )}

            <ScrollArea className="min-h-0 flex-1">
              <div className="space-y-6 p-4 sm:p-6">

                {/* MARKS OVERVIEW */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[
                    {
                      label: "Total exam marks",
                      value: selectedExam.totalMarks,
                      icon: FileText,
                      color: "text-blue-600",
                      background: "bg-blue-100",
                      border: "border-blue-200",
                    },
                    {
                      label: "Question marks",
                      value: questionMarks,
                      icon: ClipboardList,
                      color: "text-indigo-600",
                      background: "bg-indigo-100",
                      border: "border-indigo-200",
                    },
                    {
                      label: "Remaining marks",
                      value: remainingMarks,
                      icon: CircleHelp,
                      color: remainingMarks < 0
                        ? "text-rose-600"
                        : remainingMarks === 0
                          ? "text-emerald-600"
                          : "text-amber-600",
                      background: remainingMarks < 0
                        ? "bg-rose-100"
                        : remainingMarks === 0
                          ? "bg-emerald-100"
                          : "bg-amber-100",
                      border: remainingMarks < 0
                        ? "border-rose-200"
                        : remainingMarks === 0
                          ? "border-emerald-200"
                          : "border-amber-200",
                    },
                  ].map((item) => {
                    const Icon = item.icon;

                    return (
                      <Card
                        key={item.label}
                        className={`border ${item.border} shadow-sm`}
                      >
                        <CardContent className="pt-5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-medium text-muted-foreground">
                              {item.label}
                            </p>
                            <div className={`rounded-lg ${item.background} p-2 ${item.color}`}>
                              <Icon className="h-4 w-4" />
                            </div>
                          </div>
                          <p className={`mt-2 text-2xl font-bold ${item.color}`}>
                            {item.value}
                          </p>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>

                {/* ADD QUESTION */}
                {selectedExam.status === "draft" && (
                  <Alert className="border-blue-200 bg-blue-50 text-blue-900 [&>svg]:text-blue-600">
                    <ClipboardList className="h-4 w-4" />
                    <AlertTitle>Build your exam</AlertTitle>
                    <AlertDescription className="flex flex-col justify-between gap-3 text-blue-800 sm:flex-row sm:items-center">
                      <span>
                        Add different question types. All question marks must
                        total {selectedExam.totalMarks}.
                      </span>
                      <Button
                        onClick={openAddQuestion}
                        className="shrink-0 bg-blue-600 text-white hover:bg-blue-700"
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        Add Question
                      </Button>
                    </AlertDescription>
                  </Alert>
                )}

                {/* QUESTIONS LIST */}
                <div className="space-y-3">
                  <div>
                    <h3 className="font-semibold text-slate-800">Questions</h3>
                    <p className="text-xs text-muted-foreground">
                      {questions.length} question(s) added
                    </p>
                  </div>

                  {questionsLoading ? (
                    <Card>
                      <CardContent className="flex flex-col items-center gap-3 py-12">
                        <RefreshCw className="h-7 w-7 animate-spin text-blue-600" />
                        <p className="text-sm text-muted-foreground">
                          Loading questions...
                        </p>
                      </CardContent>
                    </Card>
                  ) : questions.length === 0 ? (
                    <Card className="border-dashed border-blue-200">
                      <CardContent className="flex flex-col items-center py-12 text-center">
                        <div className="rounded-full bg-blue-100 p-3 text-blue-600">
                          <CircleHelp className="h-8 w-8" />
                        </div>
                        <p className="mt-4 font-semibold text-slate-800">
                          No questions added yet
                        </p>
                        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                          Add your first question to start building this exam.
                        </p>
                        {selectedExam.status === "draft" && (
                          <Button
                            onClick={openAddQuestion}
                            variant="outline"
                            className="mt-4 border-blue-200 text-blue-700 hover:bg-blue-50"
                          >
                            <Plus className="mr-2 h-4 w-4" />
                            Add First Question
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="space-y-4">
                      {questions.map((question, index) => (
                        <Card
                          key={question._id}
                          className="border-slate-200 shadow-sm"
                        >
                          <CardContent className="pt-5">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex min-w-0 gap-3">
                                <Badge
                                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-blue-200 bg-blue-100 text-sm text-blue-700 hover:bg-blue-100"
                                >
                                  {index + 1}
                                </Badge>

                                <div className="min-w-0 flex-1">
                                  <p className="whitespace-pre-wrap break-words text-sm font-semibold leading-6 text-slate-800">
                                    {question.questionText}
                                  </p>

                                  <div className="mt-3 flex flex-wrap items-center gap-2">
                                    <Badge className="border-indigo-200 bg-indigo-100 text-indigo-700 hover:bg-indigo-100">
                                      {questionTypeLabel(question.questionType)}
                                    </Badge>

                                    <Badge
                                      variant="outline"
                                      className="border-blue-200 bg-blue-50 text-blue-700"
                                    >
                                      {question.marks} marks
                                    </Badge>
                                  </div>
                                </div>
                              </div>

                              {selectedExam.status === "draft" && (
                                <div className="flex shrink-0 gap-1">
                                  <Button
                                    variant="outline"
                                    size="icon"
                                    title="Edit question"
                                    className="border-amber-200 text-amber-600 hover:bg-amber-50"
                                    onClick={() => openEditQuestion(question)}
                                  >
                                    <Edit className="h-4 w-4" />
                                  </Button>

                                  <Button
                                    variant="outline"
                                    size="icon"
                                    title="Delete question"
                                    className="border-rose-200 text-rose-600 hover:bg-rose-50"
                                    onClick={() => confirmDeleteQuestion(question)}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              )}
                            </div>

                            {question.questionType === "mcq" && (
                              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                                {question.options.map((option, optionIndex) => (
                                  <Card
                                    key={optionIndex}
                                    className={
                                      option === question.correctAnswer
                                        ? "border-emerald-300 bg-emerald-50"
                                        : "border-slate-200 bg-slate-50/70"
                                    }
                                  >
                                    <CardContent className="flex items-start gap-2 p-3 text-sm">
                                      <span className="font-semibold text-slate-600">
                                        {String.fromCharCode(65 + optionIndex)}.
                                      </span>

                                      <span className="min-w-0 flex-1 break-words text-slate-700">
                                        {option}
                                      </span>

                                      {option === question.correctAnswer && (
                                        <CheckCircle className="h-4 w-4 shrink-0 text-emerald-600" />
                                      )}
                                    </CardContent>
                                  </Card>
                                ))}
                              </div>
                            )}

                            {question.questionType === "true_false" && (
                              <Alert className="mt-4 border-emerald-200 bg-emerald-50 text-emerald-900">
                                <CheckCircle className="h-4 w-4 text-emerald-600" />
                                <AlertTitle>Correct answer</AlertTitle>
                                <AlertDescription className="capitalize text-emerald-800">
                                  {question.correctAnswer}
                                </AlertDescription>
                              </Alert>
                            )}

                            {(question.questionType === "short_answer" ||
                              question.questionType === "descriptive") && (
                              <Alert className="mt-4 border-amber-200 bg-amber-50 text-amber-900">
                                <AlertTitle>Manual evaluation</AlertTitle>
                                <AlertDescription className="text-amber-800">
                                  This question will be evaluated by the teacher.
                                </AlertDescription>
                              </Alert>
                            )}
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>

                {/* PUBLISH READINESS */}
                {selectedExam.status === "draft" && (
                  <Alert
                    variant={
                      remainingMarks === 0 && questions.length > 0
                        ? "default"
                        : "destructive"
                    }
                    className={
                      remainingMarks === 0 && questions.length > 0
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-rose-200 bg-rose-50 text-rose-900"
                    }
                  >
                    {remainingMarks === 0 && questions.length > 0 ? (
                      <CheckCircle className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <CircleHelp className="h-4 w-4 text-rose-600" />
                    )}

                    <AlertTitle>
                      {remainingMarks === 0 && questions.length > 0
                        ? "Marks are balanced"
                        : "Exam is not ready to publish"}
                    </AlertTitle>

                    <AlertDescription>
                      {questions.length === 0
                        ? "Add at least one question."
                        : remainingMarks > 0
                          ? `Add questions worth ${remainingMarks} more marks.`
                          : remainingMarks < 0
                            ? `Reduce question marks by ${Math.abs(remainingMarks)}.`
                            : "The question marks match the exam total."}
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            </ScrollArea>

            {/* FIXED FOOTER */}
            <DialogFooter className="shrink-0 flex-col gap-2 border-t border-slate-200 bg-white px-4 py-4 sm:flex-row sm:justify-between sm:px-6">
              <Button
                variant="outline"
                onClick={closeExamDetails}
                className="w-full sm:w-auto"
              >
                Close
              </Button>

              {selectedExam.status === "draft" && (
                <Button
                  onClick={() => confirmPublishExam(selectedExam, true)}
                  disabled={
                    questions.length === 0 ||
                    remainingMarks !== 0 ||
                    new Date(selectedExam.endDate) <= new Date()
                  }
                  className="w-full bg-emerald-600 text-white hover:bg-emerald-700 sm:w-auto"
                >
                  <Send className="mr-2 h-4 w-4" />
                  Publish Exam
                </Button>
              )}

              {selectedExam.status === "published" && (
                <Button
                  variant="destructive"
                  onClick={() => confirmCloseExam(selectedExam)}
                  className="w-full sm:w-auto"
                >
                  <XCircle className="mr-2 h-4 w-4" />
                  Close Exam
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* ADD / EDIT QUESTION DIALOG */}
      <Dialog
        open={showQuestionForm}
        onOpenChange={(open) => {
          if (!open && !saving) {
            setShowQuestionForm(false);
            setQuestionErrors({});
          }
        }}
      >
        <DialogContent className="flex h-[90dvh] max-h-[90dvh] min-h-0 w-[calc(100%-1rem)] max-w-xl flex-col gap-0 overflow-hidden border-blue-100 p-0">
          <DialogHeader className="shrink-0 border-b border-slate-200 bg-blue-50/60 px-5 py-4 text-left">
            <DialogTitle className="text-blue-800">
              {editingQuestion ? "Edit Question" : "Add Question"}
            </DialogTitle>
            <DialogDescription>
              {selectedExam?.title}
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="space-y-4 p-5">
              <div className="space-y-2">
                <Label>Question *</Label>
                <Textarea
                  rows={3}
                  value={questionForm.questionText}
                  onChange={(event) =>
                    handleQuestionChange("questionText", event.target.value)
                  }
                  placeholder="Enter your question"
                />
                {questionErrors.questionText && (
                  <p className="text-xs text-destructive">
                    {questionErrors.questionText}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Question type *</Label>
                  <Select
                    value={questionForm.questionType}
                    onValueChange={(value) =>
                      handleQuestionTypeChange(value as QuestionType)
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select question type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mcq">
                        Multiple Choice (MCQ)
                      </SelectItem>
                      <SelectItem value="true_false">
                        True / False
                      </SelectItem>
                      <SelectItem value="short_answer">
                        Short Answer
                      </SelectItem>
                      <SelectItem value="descriptive">
                        Descriptive
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Marks *</Label>
                  <Input
                    type="number"
                    min="0.01"
                    step="0.5"
                    value={questionForm.marks}
                    onChange={(event) =>
                      handleQuestionChange("marks", event.target.value)
                    }
                  />
                  {questionErrors.marks && (
                    <p className="text-xs text-destructive">
                      {questionErrors.marks}
                    </p>
                  )}
                </div>
              </div>

              {/* MCQ */}
              {questionForm.questionType === "mcq" && (
                <Card className="border-indigo-200">
                  <CardHeader className="bg-indigo-50/70">
                    <CardTitle className="text-base text-indigo-800">
                      Answer options
                    </CardTitle>
                    <CardDescription>
                      Enter at least two different options and select the correct answer.
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-3 pt-4">
                    {questionForm.options.map((option, index) => (
                      <div key={index} className="space-y-1">
                        <Label className="text-xs">
                          Option {String.fromCharCode(65 + index)}
                        </Label>
                        <Input
                          value={option}
                          onChange={(event) =>
                            handleOptionChange(index, event.target.value)
                          }
                          placeholder={`Enter option ${String.fromCharCode(65 + index)}`}
                        />
                      </div>
                    ))}

                    {questionErrors.options && (
                      <p className="text-xs text-destructive">
                        {questionErrors.options}
                      </p>
                    )}

                    <div className="space-y-2">
                      <Label>Correct answer *</Label>
                      <Select
                        value={questionForm.correctAnswer}
                        onValueChange={(value) =>
                          handleQuestionChange("correctAnswer", value)
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select correct option" />
                        </SelectTrigger>
                        <SelectContent>
                          {questionForm.options
                            .filter((option) => option.trim())
                            .map((option, index) => (
                              <SelectItem
                                key={`${index}-${option}`}
                                value={option.trim()}
                              >
                                {option.trim()}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>

                      {questionErrors.correctAnswer && (
                        <p className="text-xs text-destructive">
                          {questionErrors.correctAnswer}
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* TRUE / FALSE */}
              {questionForm.questionType === "true_false" && (
                <Card className="border-emerald-200">
                  <CardHeader className="bg-emerald-50/70">
                    <CardTitle className="text-base text-emerald-800">
                      Correct answer *
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="pt-4">
                    <Select
                      value={questionForm.correctAnswer}
                      onValueChange={(value) =>
                        handleQuestionChange("correctAnswer", value)
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select correct answer" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="true">True</SelectItem>
                        <SelectItem value="false">False</SelectItem>
                      </SelectContent>
                    </Select>

                    {questionErrors.correctAnswer && (
                      <p className="mt-2 text-xs text-destructive">
                        {questionErrors.correctAnswer}
                      </p>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* SHORT ANSWER */}
              {questionForm.questionType === "short_answer" && (
                <Alert className="border-blue-200 bg-blue-50 text-blue-900">
                  <AlertTitle>Short Answer Question</AlertTitle>
                  <AlertDescription className="text-blue-800">
                    Students will type a short written response. The teacher
                    can evaluate the answer manually.
                  </AlertDescription>
                </Alert>
              )}

              {/* DESCRIPTIVE */}
              {questionForm.questionType === "descriptive" && (
                <Alert className="border-purple-200 bg-purple-50 text-purple-900">
                  <AlertTitle>Descriptive Question</AlertTitle>
                  <AlertDescription className="text-purple-800">
                    Students will provide a detailed written response. The
                    teacher can evaluate the answer manually.
                  </AlertDescription>
                </Alert>
              )}

              <Alert className="border-blue-200 bg-blue-50 text-blue-900">
                <CircleHelp className="h-4 w-4 text-blue-600" />
                <AlertDescription className="text-blue-800">
                  Current question marks: <strong>{questionMarks}</strong> /{" "}
                  <strong>{selectedExam?.totalMarks}</strong>
                  <br />
                  Remaining marks after this question:{" "}
                  <strong>
                    {remainingMarks +
                      (editingQuestion ? Number(editingQuestion.marks) : 0) -
                      Number(questionForm.marks || 0)}
                  </strong>
                </AlertDescription>
              </Alert>
            </div>
          </div>

          <DialogFooter className="shrink-0 flex-row justify-end gap-3 border-t border-slate-200 bg-white px-5 py-4">
            <Button
              variant="outline"
              onClick={() => setShowQuestionForm(false)}
              disabled={saving}
            >
              Cancel
            </Button>

            <Button
              onClick={saveQuestion}
              disabled={saving}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {saving && (
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              )}
              {editingQuestion ? "Update Question" : "Add Question"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CONFIRMATION DIALOG */}
      <AlertDialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open && !confirmLoading) {
            setConfirmAction(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.title}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.description}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={confirmLoading}>
              Cancel
            </AlertDialogCancel>

            <AlertDialogAction
              disabled={confirmLoading}
              onClick={(event) => {
                event.preventDefault();
                runConfirmedAction();
              }}
              className={
                confirmAction?.destructive
                  ? "bg-rose-600 text-white hover:bg-rose-700"
                  : "bg-blue-600 text-white hover:bg-blue-700"
              }
            >
              {confirmLoading
                ? "Please wait..."
                : confirmAction?.confirmText}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
