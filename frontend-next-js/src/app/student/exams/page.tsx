
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import api from "@/services/api";

import {
  Clock,
  FileText,
  BookOpen,
  CalendarDays,
  Play,
  Send,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  ArrowLeft,
  Timer,
  ClipboardList,
  XCircle,
  RotateCcw,
  Lock,
  Award,
  Trophy,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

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

type Availability = "upcoming" | "available" | "closed";

type AttemptStatus =
  | "not_attempted"
  | "in_progress"
  | "submitted"
  | "evaluated";

type QuestionType =
  | "mcq"
  | "true_false"
  | "short_answer"
  | "descriptive";

type PageView =
  | "list"
  | "attempts"
  | "results"
  | "details"
  | "attempt"
  | "submitted";

interface Subject {
  _id: string;
  name: string;
  code?: string;
}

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
  availability: Availability;
  questionCount?: number;
  attempted?: boolean;
  attemptStatus?: AttemptStatus;
  submittedAt?: string | null;
  totalMarksObtained?: number | null;
  evaluationStatus?: string;
}

interface Question {
  _id: string;
  exam: string;
  questionText: string;
  questionType: QuestionType;
  options: string[];
  marks: number;
  order: number;
}

interface Answer {
  [questionId: string]: string;
}

interface SavedAnswer {
  question: string | { _id: string };
  answer: string;
}

interface SubmissionResponse {
  success: boolean;
  message?: string;
  submissionId?: string;
  startedAt?: string;
  expiresAt?: string;
  questions?: Question[];
  answers?: SavedAnswer[];
  status?: string;
  submittedAt?: string;
}

interface SubmitResponse {
  success: boolean;
  message?: string;
  totalMarksObtained?: number;
  status?: string;
  submittedAt?: string;
  evaluationStatus?: string;
}

interface StudentResult {
  _id: string;
  exam:
    | Exam
    | {
        _id: string;
        title: string;
        subject: Subject | string;
        totalMarks: number;
      };
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  status: "pass" | "fail";
  published: boolean;
  publishedAt?: string | null;
}

// ==========================================
// HELPERS
// ==========================================

const getErrorMessage = (error: unknown, fallback: string) => {
  const axiosError = error as {
    response?: {
      data?: {
        message?: string;
      };
    };
  };

  return axiosError?.response?.data?.message || fallback;
};

const getSubjectName = (subject: Subject | string) => {
  return typeof subject === "object" && subject !== null
    ? subject.name
    : "Subject";
};

const formatDate = (date: string) => {
  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatTime = (seconds: number) => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  return [
    String(hours).padStart(2, "0"),
    String(minutes).padStart(2, "0"),
    String(remainingSeconds).padStart(2, "0"),
  ].join(":");
};

const getAttemptLabel = (status?: AttemptStatus) => {
  switch (status) {
    case "in_progress":
      return "In Progress";
    case "submitted":
      return "Submitted";
    case "evaluated":
      return "Evaluated";
    default:
      return "Not Attempted";
  }
};

const getAttemptStyle = (status?: AttemptStatus) => {
  switch (status) {
    case "in_progress":
      return "border-blue-200 bg-blue-100 text-blue-700";
    case "submitted":
      return "border-amber-200 bg-amber-100 text-amber-700";
    case "evaluated":
      return "border-emerald-200 bg-emerald-100 text-emerald-700";
    default:
      return "border-slate-200 bg-slate-100 text-slate-700";
  }
};

const getQuestionTypeLabel = (type: QuestionType) => {
  switch (type) {
    case "mcq":
      return "MCQ";
    case "true_false":
      return "True / False";
    case "short_answer":
      return "Short Answer";
    case "descriptive":
      return "Descriptive";
    default:
      return type;
  }
};

// ==========================================
// BADGES
// ==========================================

function AvailabilityBadge({
  availability,
}: {
  availability: Availability;
}) {
  const styles: Record<Availability, string> = {
    upcoming: "bg-blue-100 text-blue-700 border-blue-200",
    available: "bg-emerald-100 text-emerald-700 border-emerald-200",
    closed: "bg-slate-100 text-slate-700 border-slate-200",
  };

  return (
    <Badge
      variant="outline"
      className={`capitalize ${styles[availability]}`}
    >
      {availability}
    </Badge>
  );
}

function AttemptBadge({ status }: { status?: AttemptStatus }) {
  return (
    <Badge variant="outline" className={getAttemptStyle(status)}>
      {getAttemptLabel(status)}
    </Badge>
  );
}

function QuestionTypeBadge({ type }: { type: QuestionType }) {
  return (
    <Badge
      variant="outline"
      className="border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700"
    >
      {getQuestionTypeLabel(type)}
    </Badge>
  );
}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function StudentExamsPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);

  const [results, setResults] = useState<StudentResult[]>([]);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [resultsError, setResultsError] = useState("");

  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Answer>({});

  const [view, setView] = useState<PageView>("list");

  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savingQuestion, setSavingQuestion] = useState<string | null>(null);

  const [submissionId, setSubmissionId] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  const [submitResult, setSubmitResult] =
    useState<SubmitResponse | null>(null);

  const [showSubmitDialog, setShowSubmitDialog] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const autoSubmitRef = useRef(false);
  const submittingRef = useRef(false);
  const savingRequestsRef = useRef(new Map<string, number>());
  const latestAnswersRef = useRef<Answer>({});

  // ==========================================
  // FETCH EXAMS
  // ==========================================

  const fetchExams = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/student/exams");

      setExams(response.data.exams || []);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load your exams."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchExams();
  }, [fetchExams]);

  // ==========================================
  // FETCH PUBLISHED RESULTS
  // ==========================================

  const fetchResults = useCallback(async () => {
    try {
      setResultsLoading(true);
      setResultsError("");

      const response = await api.get("/student/results");

      const resultData =
        response.data.results ??
        response.data.data ??
        [];

      if (!Array.isArray(resultData)) {
        throw new Error("Invalid results response from server.");
      }

      setResults(
        resultData.filter(
          (result: StudentResult) => result.published === true
        )
      );
    } catch (err) {
      setResultsError(
        getErrorMessage(err, "Unable to load your published results.")
      );
    } finally {
      setResultsLoading(false);
    }
  }, []);

  // ==========================================
  // LOAD EXAM DETAILS
  // ==========================================

  const openExam = async (exam: Exam) => {
    try {
      setError("");
      setMessage("");
      setSubmitResult(null);

      const response = await api.get(`/student/exams/${exam._id}`);

      const data = response.data;

      const updatedExam: Exam = {
        ...exam,
        ...(data.exam || {}),
        attempted: data.attempted,
        attemptStatus: data.attemptStatus,
        submittedAt: data.submittedAt,
        totalMarksObtained: data.totalMarksObtained,
        evaluationStatus: data.evaluationStatus,
      };

      setSelectedExam(updatedExam);
      setQuestions(data.questions || []);

      const restoredAnswers: Answer = {};

      if (Array.isArray(data.answers)) {
        data.answers.forEach((item: SavedAnswer) => {
          const questionId =
            typeof item.question === "object"
              ? item.question._id
              : item.question;

          if (questionId) {
            restoredAnswers[questionId] = item.answer || "";
          }
        });
      }

      setAnswers(restoredAnswers);
      latestAnswersRef.current = restoredAnswers;

      setSubmissionId("");
      setExpiresAt("");

      if (
        data.attemptStatus === "submitted" ||
        data.attemptStatus === "evaluated"
      ) {
        setMessage(
          "You have already submitted this exam. Another attempt is not allowed."
        );
      }

      setView("details");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load exam details."));
    }
  };

  // ==========================================
  // START OR RESUME EXAM
  // ==========================================

  const startExam = async () => {
    if (!selectedExam) return;

    try {
      setStarting(true);
      setError("");

      const response = await api.post<SubmissionResponse>(
        `/student/exams/${selectedExam._id}/start`
      );

      const data = response.data;

      if (data.status === "submitted" || data.status === "evaluated") {
        setMessage("You have already submitted this exam.");
        await fetchExams();
        setView("details");
        return;
      }

      if (!data.submissionId || !data.expiresAt) {
        throw new Error(
          data.message ||
            "The server did not return valid exam attempt details."
        );
      }

      setSubmissionId(data.submissionId);
      setExpiresAt(data.expiresAt);

      if (data.questions?.length) {
        setQuestions(data.questions);
      }

      const restoredAnswers: Answer = {};

      if (Array.isArray(data.answers)) {
        data.answers.forEach((item) => {
          const questionId =
            typeof item.question === "object"
              ? item.question._id
              : item.question;

          if (questionId) {
            restoredAnswers[questionId] = item.answer || "";
          }
        });
      }

      setAnswers(restoredAnswers);
      latestAnswersRef.current = restoredAnswers;

      setRemainingSeconds(
        Math.max(
          0,
          Math.floor(
            (new Date(data.expiresAt).getTime() - Date.now()) / 1000
          )
        )
      );

      autoSubmitRef.current = false;
      submittingRef.current = false;

      setMessage(data.message || "Your exam attempt is ready.");
      setView("attempt");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to start the exam."));
    } finally {
      setStarting(false);
    }
  };

  // ==========================================
  // SAVE ANSWER
  // ==========================================

  const saveAnswer = async (questionId: string, answer: string) => {
    if (!selectedExam || !submissionId || submittingRef.current) {
      return;
    }

    const requests = savingRequestsRef.current;
    const requestNumber = (requests.get(questionId) || 0) + 1;

    requests.set(questionId, requestNumber);
    setSavingQuestion(questionId);

    try {
      await api.put(
        `/student/exams/${selectedExam._id}/questions/${questionId}/answer`,
        { answer }
      );
    } catch (err) {
      if (requests.get(questionId) === requestNumber) {
        setError(getErrorMessage(err, "Unable to save your answer."));
      }
    } finally {
      if (requests.get(questionId) === requestNumber) {
        requests.delete(questionId);
        setSavingQuestion(null);
      }
    }
  };

  const handleAnswerChange = (questionId: string, answer: string) => {
    const updatedAnswers = {
      ...latestAnswersRef.current,
      [questionId]: answer,
    };

    latestAnswersRef.current = updatedAnswers;
    setAnswers(updatedAnswers);
  };

  // ==========================================
  // SUBMIT EXAM
  // ==========================================

  const submitExam = useCallback(async () => {
    if (!selectedExam || !submissionId || submittingRef.current) {
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    try {
      setError("");

      const latestAnswers = latestAnswersRef.current;

      for (const [questionId, answer] of Object.entries(latestAnswers)) {
        await api.put(
          `/student/exams/${selectedExam._id}/questions/${questionId}/answer`,
          { answer }
        );
      }

      const response = await api.post<SubmitResponse>(
        `/student/exams/${selectedExam._id}/submit`
      );

      setSubmitResult(response.data);
      setShowSubmitDialog(false);
      setView("submitted");
      setRemainingSeconds(0);

      await fetchExams();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to submit the exam."));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [selectedExam, submissionId, fetchExams]);

  // ==========================================
  // COUNTDOWN TIMER
  // ==========================================

  useEffect(() => {
    if (view !== "attempt" || !expiresAt) return;

    const updateTimer = () => {
      const remaining = Math.max(
        0,
        Math.floor(
          (new Date(expiresAt).getTime() - Date.now()) / 1000
        )
      );

      setRemainingSeconds(remaining);

      if (remaining <= 0 && !autoSubmitRef.current) {
        autoSubmitRef.current = true;
        void submitExam();
      }
    };

    updateTimer();

    const interval = window.setInterval(updateTimer, 1000);

    return () => window.clearInterval(interval);
  }, [view, expiresAt, submitExam]);

  // ==========================================
  // NAVIGATION
  // ==========================================

  const backToList = () => {
    setSelectedExam(null);
    setQuestions([]);
    setAnswers({});
    latestAnswersRef.current = {};
    setSubmissionId("");
    setExpiresAt("");
    setSubmitResult(null);
    setError("");
    setMessage("");
    setShowSubmitDialog(false);
    setView("list");

    void fetchExams();
  };

  const answeredCount = Object.values(answers).filter(
    (answer) => answer.trim().length > 0
  ).length;

  const unansweredCount = questions.length - answeredCount;

  // ==========================================
  // RESULT SUMMARY
  // ==========================================

  const passedCount = results.filter(
    (result) => result.status === "pass"
  ).length;

  const failedCount = results.filter(
    (result) => result.status === "fail"
  ).length;

  const averagePercentage =
    results.length > 0
      ? results.reduce(
          (total, result) => total + Number(result.percentage || 0),
          0
        ) / results.length
      : 0;

  // ==========================================
  // LOADING
  // ==========================================

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Card className="w-full max-w-sm">
          <CardContent className="flex flex-col items-center gap-3 pt-6">
            <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
            <p className="text-sm text-muted-foreground">
              Loading your exams...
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

      {view !== "attempt" && (
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-blue-700">
              {view === "submitted"
                ? "Exam Submitted"
                : view === "attempts"
                  ? "My Attempts"
                  : view === "results"
                    ? "My Results"
                    : view === "details"
                      ? "Exam Details"
                      : "Exams & Results"}
            </h1>

            <p className="mt-1 text-sm text-muted-foreground">
              {view === "list"
                ? "Manage your exams, attempts and published results."
                : view === "attempts"
                  ? "Track your exam attempts and submission status."
                  : view === "results"
                    ? "View your published examination results."
                    : view === "submitted"
                      ? "Your exam submission has been recorded."
                      : "Review the exam details before starting."}
            </p>
          </div>

          {view !== "list" && (
            <Button variant="outline" onClick={backToList}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Exams
            </Button>
          )}
        </div>
      )}

      {/* ERROR MESSAGE */}

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* SUCCESS MESSAGE */}

      {message && view !== "attempt" && (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-800">
          <CheckCircle className="h-4 w-4" />
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      {/* ======================================
          MAIN NAVIGATION
      ====================================== */}

      {view === "list" && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Button
              variant="default"
              onClick={() => setView("list")}
              className="h-12 bg-blue-600 hover:bg-blue-700"
            >
              <BookOpen className="mr-2 h-4 w-4" />
              Available Exams
            </Button>

            <Button
              variant="outline"
              onClick={() => {
                setView("attempts");
                void fetchExams();
              }}
              className="h-12"
            >
              <ClipboardList className="mr-2 h-4 w-4" />
              My Attempts
            </Button>

            <Button
              variant="outline"
              onClick={() => {
                setView("results");
                void fetchResults();
              }}
              className="h-12"
            >
              <Award className="mr-2 h-4 w-4" />
              My Results
            </Button>
          </div>

          {/* EXAM STATISTICS */}

          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="border-blue-200">
              <CardContent className="flex items-center justify-between pt-6">
                <div>
                  <p className="text-sm text-muted-foreground">Total Exams</p>
                  <p className="mt-2 text-3xl font-bold text-blue-700">
                    {exams.length}
                  </p>
                </div>
                <FileText className="h-8 w-8 text-blue-600" />
              </CardContent>
            </Card>

            <Card className="border-emerald-200">
              <CardContent className="flex items-center justify-between pt-6">
                <div>
                  <p className="text-sm text-muted-foreground">Available</p>
                  <p className="mt-2 text-3xl font-bold text-emerald-700">
                    {
                      exams.filter(
                        (exam) =>
                          exam.availability === "available" &&
                          exam.attemptStatus !== "submitted" &&
                          exam.attemptStatus !== "evaluated"
                      ).length
                    }
                  </p>
                </div>
                <CheckCircle className="h-8 w-8 text-emerald-600" />
              </CardContent>
            </Card>

            <Card className="border-amber-200">
              <CardContent className="flex items-center justify-between pt-6">
                <div>
                  <p className="text-sm text-muted-foreground">Upcoming</p>
                  <p className="mt-2 text-3xl font-bold text-amber-700">
                    {exams.filter((exam) => exam.availability === "upcoming").length}
                  </p>
                </div>
                <CalendarDays className="h-8 w-8 text-amber-600" />
              </CardContent>
            </Card>
          </div>

          <div>
            <h2 className="font-semibold text-slate-800">
              Available Exams
            </h2>
            <p className="text-sm text-muted-foreground">
              Exams assigned to your enrolled subjects.
            </p>
          </div>

          {exams.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center py-14 text-center">
                <div className="rounded-full bg-blue-100 p-4">
                  <ClipboardList className="h-8 w-8 text-blue-600" />
                </div>

                <h3 className="mt-4 font-semibold text-slate-800">
                  No exams available
                </h3>

                <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                  Published exams for your approved subjects will appear here.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {exams.map((exam) => (
                <Card
                  key={exam._id}
                  className="overflow-hidden border-slate-200 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md"
                >
                  <div className="h-1.5 bg-gradient-to-r from-blue-600 to-indigo-500" />

                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <CardTitle className="text-lg text-slate-800">
                          {exam.title}
                        </CardTitle>
                        <CardDescription className="mt-1">
                          {getSubjectName(exam.subject)}
                        </CardDescription>
                      </div>

                      <AvailabilityBadge availability={exam.availability} />
                    </div>

                    <div className="pt-2">
                      <AttemptBadge status={exam.attemptStatus} />
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">
                      {exam.description || "No additional instructions provided."}
                    </p>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-lg bg-blue-50 p-3">
                        <div className="flex items-center gap-2 text-xs text-blue-700">
                          <Clock className="h-4 w-4" />
                          Duration
                        </div>
                        <p className="mt-1 font-semibold text-slate-800">
                          {exam.duration} minutes
                        </p>
                      </div>

                      <div className="rounded-lg bg-indigo-50 p-3">
                        <div className="flex items-center gap-2 text-xs text-indigo-700">
                          <FileText className="h-4 w-4" />
                          Total Marks
                        </div>
                        <p className="mt-1 font-semibold text-slate-800">
                          {exam.totalMarks}
                        </p>
                      </div>

                      <div className="rounded-lg bg-slate-50 p-3">
                        <div className="flex items-center gap-2 text-xs text-slate-600">
                          <ClipboardList className="h-4 w-4" />
                          Questions
                        </div>
                        <p className="mt-1 font-semibold text-slate-800">
                          {exam.questionCount ?? "View details"}
                        </p>
                      </div>

                      <div className="rounded-lg bg-amber-50 p-3">
                        <div className="flex items-center gap-2 text-xs text-amber-700">
                          <CalendarDays className="h-4 w-4" />
                          Negative Marking
                        </div>
                        <p className="mt-1 font-semibold text-slate-800">
                          {exam.negativeMarking || 0}
                        </p>
                      </div>
                    </div>

                    {exam.attemptStatus === "evaluated" &&
                      exam.totalMarksObtained !== null &&
                      exam.totalMarksObtained !== undefined && (
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                          <p className="text-xs text-emerald-700">
                            Evaluation completed
                          </p>
                          <p className="mt-1 font-semibold text-emerald-800">
                            {exam.totalMarksObtained} / {exam.totalMarks}
                          </p>
                        </div>
                      )}

                    {exam.attemptStatus === "submitted" && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                        Submitted. Awaiting teacher evaluation.
                      </div>
                    )}

                    <div className="space-y-2 border-t pt-3 text-xs">
                      <p className="text-muted-foreground">
                        <strong className="text-slate-700">Starts:</strong>{" "}
                        {formatDate(exam.startDate)}
                      </p>
                      <p className="text-muted-foreground">
                        <strong className="text-slate-700">Ends:</strong>{" "}
                        {formatDate(exam.endDate)}
                      </p>
                    </div>

                    <Button
                      className="w-full bg-blue-600 text-white hover:bg-blue-700"
                      onClick={() => openExam(exam)}
                    >
                      <BookOpen className="mr-2 h-4 w-4" />
                      View Exam
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {/* ======================================
          MY ATTEMPTS
      ====================================== */}

      {view === "attempts" && (
        <>
          <div>
            <h2 className="font-semibold text-slate-800">
              My Exam Attempts
            </h2>
            <p className="text-sm text-muted-foreground">
              Track your exam attempts and submission status.
            </p>
          </div>

          {exams.filter(
            (exam) =>
              exam.attemptStatus &&
              exam.attemptStatus !== "not_attempted"
          ).length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center py-14 text-center">
                <ClipboardList className="h-10 w-10 text-muted-foreground" />
                <h3 className="mt-3 font-semibold">No attempts yet</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Your exam attempts will appear here after you start an exam.
                </p>
                <Button className="mt-4" onClick={() => setView("list")}>
                  Browse Exams
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {exams
                .filter(
                  (exam) =>
                    exam.attemptStatus &&
                    exam.attemptStatus !== "not_attempted"
                )
                .map((exam) => (
                  <Card key={exam._id}>
                    <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                      <div>
                        <h3 className="font-semibold">{exam.title}</h3>
                        <p className="text-sm text-muted-foreground">
                          {getSubjectName(exam.subject)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {exam.submittedAt
                            ? `Submitted: ${formatDate(exam.submittedAt)}`
                            : "Attempt started"}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <AttemptBadge status={exam.attemptStatus} />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openExam(exam)}
                        >
                          View
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
            </div>
          )}
        </>
      )}

      {/* ======================================
          MY RESULTS
      ====================================== */}

      {view === "results" && (
        <div className="space-y-5">
          <div>
            <h2 className="text-xl font-bold text-slate-800">
              Published Results
            </h2>
            <p className="text-sm text-muted-foreground">
              View your marks and examination performance.
            </p>
          </div>

          {resultsError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Unable to load results</AlertTitle>
              <AlertDescription>{resultsError}</AlertDescription>
            </Alert>
          )}

          {resultsLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center gap-3 py-12">
                <RefreshCw className="h-5 w-5 animate-spin text-blue-600" />
                <p className="text-sm text-muted-foreground">
                  Loading published results...
                </p>
              </CardContent>
            </Card>
          ) : results.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center py-14 text-center">
                <div className="rounded-full bg-blue-100 p-4">
                  <FileText className="h-8 w-8 text-blue-600" />
                </div>

                <h3 className="mt-4 font-semibold text-slate-800">
                  No published results yet
                </h3>

                <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                  Once your teacher completes the evaluation and publishes
                  your results, they will appear here.
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Card>
                  <CardContent className="flex items-center justify-between pt-5">
                    <div>
                      <p className="text-sm text-muted-foreground">
                        Published Results
                      </p>
                      <p className="mt-2 text-3xl font-bold text-blue-700">
                        {results.length}
                      </p>
                    </div>
                    <FileText className="h-8 w-8 text-blue-600" />
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="flex items-center justify-between pt-5">
                    <div>
                      <p className="text-sm text-muted-foreground">Passed</p>
                      <p className="mt-2 text-3xl font-bold text-emerald-600">
                        {passedCount}
                      </p>
                    </div>
                    <Trophy className="h-8 w-8 text-emerald-600" />
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="flex items-center justify-between pt-5">
                    <div>
                      <p className="text-sm text-muted-foreground">Failed</p>
                      <p className="mt-2 text-3xl font-bold text-rose-600">
                        {failedCount}
                      </p>
                    </div>
                    <XCircle className="h-8 w-8 text-rose-600" />
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="flex items-center justify-between pt-5">
                    <div>
                      <p className="text-sm text-muted-foreground">
                        Average Percentage
                      </p>
                      <p className="mt-2 text-3xl font-bold text-indigo-700">
                        {averagePercentage.toFixed(1)}%
                      </p>
                    </div>
                    <Award className="h-8 w-8 text-indigo-600" />
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-4">
                {results.map((result) => {
                  const exam =
                    typeof result.exam === "object"
                      ? result.exam
                      : null;

                  const percentage = Math.min(
                    100,
                    Math.max(0, Number(result.percentage) || 0)
                  );

                  return (
                    <Card key={result._id} className="overflow-hidden">
                      <CardContent className="space-y-4 p-5">
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                          <div>
                            <h3 className="font-semibold text-slate-800">
                              {exam?.title || "Examination"}
                            </h3>
                            <p className="text-sm text-muted-foreground">
                              {exam?.subject
                                ? getSubjectName(exam.subject)
                                : "Subject"}
                            </p>
                          </div>

                          <Badge
                            variant="outline"
                            className={
                              result.status === "pass"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : "border-rose-200 bg-rose-50 text-rose-700"
                            }
                          >
                            {result.status === "pass" ? "Pass" : "Fail"}
                          </Badge>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                          <div className="rounded-lg bg-slate-50 p-3">
                            <p className="text-xs text-muted-foreground">
                              Marks Obtained
                            </p>
                            <p className="mt-1 text-lg font-bold">
                              {result.obtainedMarks} / {result.totalMarks}
                            </p>
                          </div>

                          <div className="rounded-lg bg-slate-50 p-3">
                            <p className="text-xs text-muted-foreground">
                              Percentage
                            </p>
                            <p className="mt-1 text-lg font-bold text-blue-700">
                              {Number(result.percentage).toFixed(1)}%
                            </p>
                          </div>

                          <div className="rounded-lg bg-slate-50 p-3">
                            <p className="text-xs text-muted-foreground">
                              Published Date
                            </p>
                            <p className="mt-1 text-sm font-semibold">
                              {result.publishedAt
                                ? formatDate(result.publishedAt)
                                : "—"}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full transition-all ${
                                result.status === "pass"
                                  ? "bg-emerald-500"
                                  : "bg-rose-500"
                              }`}
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Passing percentage: 50%
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ======================================
          EXAM DETAILS
      ====================================== */}

      {view === "details" && selectedExam && (
        <div className="mx-auto max-w-4xl space-y-5">
          <Button
            variant="ghost"
            onClick={() => setView("list")}
            className="text-blue-700"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Exams
          </Button>

          <Card className="overflow-hidden border-blue-200 shadow-sm">
            <div className="h-2 bg-gradient-to-r from-blue-600 to-indigo-600" />

            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-xl text-blue-800">
                    {selectedExam.title}
                  </CardTitle>
                  <CardDescription className="mt-2">
                    {getSubjectName(selectedExam.subject)}
                  </CardDescription>
                </div>

                <AvailabilityBadge availability={selectedExam.availability} />
              </div>

              <div className="pt-2">
                <AttemptBadge status={selectedExam.attemptStatus} />
              </div>
            </CardHeader>

            <CardContent className="space-y-6">
              <div>
                <h3 className="mb-2 font-semibold">Instructions</h3>
                <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                  {selectedExam.description || "No additional instructions provided."}
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border p-4">
                  <Clock className="mb-2 h-5 w-5 text-blue-600" />
                  <p className="text-xs text-muted-foreground">Exam Duration</p>
                  <p className="text-lg font-semibold">
                    {selectedExam.duration} minutes
                  </p>
                </div>

                <div className="rounded-lg border p-4">
                  <FileText className="mb-2 h-5 w-5 text-indigo-600" />
                  <p className="text-xs text-muted-foreground">Total Marks</p>
                  <p className="text-lg font-semibold">
                    {selectedExam.totalMarks}
                  </p>
                </div>

                <div className="rounded-lg border p-4">
                  <ClipboardList className="mb-2 h-5 w-5 text-emerald-600" />
                  <p className="text-xs text-muted-foreground">Total Questions</p>
                  <p className="text-lg font-semibold">{questions.length}</p>
                </div>

                <div className="rounded-lg border p-4">
                  <Timer className="mb-2 h-5 w-5 text-amber-600" />
                  <p className="text-xs text-muted-foreground">Negative Marking</p>
                  <p className="text-lg font-semibold">
                    {selectedExam.negativeMarking || 0}
                  </p>
                </div>
              </div>

              <div className="space-y-2 border-t pt-4">
                <p className="text-sm">
                  <strong>Start:</strong> {formatDate(selectedExam.startDate)}
                </p>
                <p className="text-sm">
                  <strong>End:</strong> {formatDate(selectedExam.endDate)}
                </p>
              </div>

              <Alert className="border-blue-200 bg-blue-50 text-blue-900">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>How evaluation works</AlertTitle>
                <AlertDescription className="space-y-1 text-blue-800">
                  <p>MCQ and True/False questions are evaluated automatically.</p>
                  <p>Short-answer and descriptive questions are evaluated by your teacher.</p>
                  <p>Final results become visible after your teacher publishes them.</p>
                </AlertDescription>
              </Alert>

              {selectedExam.attemptStatus === "in_progress" && (
                <Alert className="border-blue-200 bg-blue-50 text-blue-900">
                  <RotateCcw className="h-4 w-4" />
                  <AlertTitle>Unfinished attempt found</AlertTitle>
                  <AlertDescription>
                    You already started this exam. Continue your existing attempt to restore your saved answers.
                  </AlertDescription>
                </Alert>
              )}

              {selectedExam.attemptStatus === "submitted" && (
                <Alert className="border-amber-200 bg-amber-50 text-amber-900">
                  <Lock className="h-4 w-4" />
                  <AlertTitle>Exam already submitted</AlertTitle>
                  <AlertDescription>
                    Your attempt has been submitted. You cannot start another attempt. Your teacher may still need to evaluate written questions.
                  </AlertDescription>
                </Alert>
              )}

              {selectedExam.attemptStatus === "evaluated" && (
                <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
                  <CheckCircle className="h-4 w-4" />
                  <AlertTitle>Evaluation completed</AlertTitle>
                  <AlertDescription>
                    Your teacher has evaluated your exam. Check My Results for the published result.
                  </AlertDescription>
                </Alert>
              )}

              {selectedExam.availability === "upcoming" &&
                selectedExam.attemptStatus !== "in_progress" && (
                  <Alert className="border-blue-200 bg-blue-50 text-blue-900">
                    <CalendarDays className="h-4 w-4" />
                    <AlertTitle>Exam not started yet</AlertTitle>
                    <AlertDescription>
                      You can start this exam after {formatDate(selectedExam.startDate)}.
                    </AlertDescription>
                  </Alert>
                )}

              {selectedExam.availability === "closed" &&
                selectedExam.attemptStatus !== "in_progress" && (
                  <Alert variant="destructive">
                    <XCircle className="h-4 w-4" />
                    <AlertTitle>Exam closed</AlertTitle>
                    <AlertDescription>
                      This exam is no longer available for starting.
                    </AlertDescription>
                  </Alert>
                )}

              {selectedExam.attemptStatus !== "submitted" &&
                selectedExam.attemptStatus !== "evaluated" &&
                (selectedExam.availability === "available" ||
                  selectedExam.attemptStatus === "in_progress") && (
                  <Button
                    onClick={startExam}
                    disabled={starting || questions.length === 0}
                    className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    {starting ? (
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    ) : selectedExam.attemptStatus === "in_progress" ? (
                      <RotateCcw className="mr-2 h-4 w-4" />
                    ) : (
                      <Play className="mr-2 h-4 w-4" />
                    )}

                    {starting
                      ? "Opening Exam..."
                      : selectedExam.attemptStatus === "in_progress"
                        ? "Resume Exam"
                        : "Start Exam"}
                  </Button>
                )}

              {questions.length === 0 && (
                <p className="text-center text-sm text-muted-foreground">
                  No questions are available for this exam.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ======================================
          EXAM ATTEMPT
      ====================================== */}

      {view === "attempt" && selectedExam && (
        <div className="mx-auto max-w-4xl space-y-5">
          <div className="sticky top-0 z-30 -mx-4 space-y-3 border-b border-slate-200 bg-slate-50/95 px-4 py-3 shadow-sm backdrop-blur-md md:-mx-6 md:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-600">
                  Exam in progress
                </p>

                <h2 className="truncate text-base font-bold text-slate-800">
                  {selectedExam.title}
                </h2>

                <p className="text-xs text-muted-foreground">
                  {getSubjectName(selectedExam.subject)}
                </p>
              </div>

              <Badge className="shrink-0 bg-blue-100 text-blue-700 hover:bg-blue-100">
                {answeredCount}/{questions.length} Answered
              </Badge>
            </div>

            <div
              className={`flex items-center justify-between rounded-lg border px-4 py-2 ${
                remainingSeconds <= 300
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-blue-200 bg-blue-50 text-blue-700"
              }`}
            >
              <div className="flex items-center gap-2">
                <Timer className="h-4 w-4" />
                <span className="text-xs font-medium">Time Remaining</span>
              </div>

              <span className="text-lg font-bold tabular-nums">
                {formatTime(remainingSeconds)}
              </span>
            </div>
          </div>

          <Card>
            <CardContent className="space-y-3 pt-5">
              <div className="flex justify-between text-sm">
                <span className="font-medium">Answer progress</span>
                <span className="text-muted-foreground">
                  {answeredCount} / {questions.length} answered
                </span>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all"
                  style={{
                    width: `${
                      questions.length
                        ? (answeredCount / questions.length) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>
            </CardContent>
          </Card>

          {questions.map((question, index) => (
            <Card key={question._id} className="border-slate-200 shadow-sm">
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <Badge className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700 hover:bg-blue-100">
                      {index + 1}
                    </Badge>

                    <div className="min-w-0 space-y-2">
                      <QuestionTypeBadge type={question.questionType} />
                      <CardTitle className="text-base leading-6 text-slate-800">
                        {question.questionText}
                      </CardTitle>
                    </div>
                  </div>

                  <Badge variant="outline" className="shrink-0">
                    {question.marks} marks
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {question.questionType === "mcq" && (
                  <div className="space-y-3">
                    {question.options.map((option, optionIndex) => (
                      <Button
                        key={optionIndex}
                        type="button"
                        variant="outline"
                        disabled={submitting}
                        onClick={() => {
                          handleAnswerChange(question._id, option);
                          void saveAnswer(question._id, option);
                        }}
                        className={`h-auto min-h-12 w-full justify-start whitespace-normal p-4 text-left ${
                          answers[question._id] === option
                            ? "border-blue-600 bg-blue-50 text-blue-800"
                            : "border-slate-200"
                        }`}
                      >
                        <span className="mr-2 font-semibold">
                          {String.fromCharCode(65 + optionIndex)}.
                        </span>
                        {option}
                      </Button>
                    ))}
                  </div>
                )}

                {question.questionType === "true_false" && (
                  <div className="grid grid-cols-2 gap-3">
                    {["true", "false"].map((option) => (
                      <Button
                        key={option}
                        type="button"
                        variant="outline"
                        disabled={submitting}
                        onClick={() => {
                          handleAnswerChange(question._id, option);
                          void saveAnswer(question._id, option);
                        }}
                        className={`h-12 capitalize ${
                          answers[question._id] === option
                            ? "border-blue-600 bg-blue-50 text-blue-800"
                            : "border-slate-200"
                        }`}
                      >
                        {option}
                      </Button>
                    ))}
                  </div>
                )}

                {(question.questionType === "short_answer" ||
                  question.questionType === "descriptive") && (
                  <div className="space-y-2">
                    <Label>Your answer</Label>

                    <Textarea
                      rows={question.questionType === "descriptive" ? 6 : 3}
                      disabled={submitting}
                      value={answers[question._id] || ""}
                      onChange={(event) =>
                        handleAnswerChange(question._id, event.target.value)
                      }
                      onBlur={(event) =>
                        void saveAnswer(question._id, event.target.value)
                      }
                      placeholder="Type your answer here..."
                    />

                    <p className="text-xs text-muted-foreground">
                      Your written answer is saved when you leave this field.
                    </p>
                  </div>
                )}

                {savingQuestion === question._id && (
                  <p className="flex items-center gap-2 text-xs text-blue-600">
                    <RefreshCw className="h-3 w-3 animate-spin" />
                    Saving answer...
                  </p>
                )}
              </CardContent>
            </Card>
          ))}

          <Card className="border-blue-200">
            <CardContent className="space-y-4 pt-5">
              <div className="flex flex-wrap justify-between gap-3 text-sm">
                <span>
                  Answered:{" "}
                  <strong className="text-emerald-700">{answeredCount}</strong>
                </span>

                <span>
                  Unanswered:{" "}
                  <strong className="text-rose-600">{unansweredCount}</strong>
                </span>
              </div>

              <Button
                onClick={() => setShowSubmitDialog(true)}
                disabled={submitting || questions.length === 0}
                className="w-full bg-blue-600 text-white hover:bg-blue-700"
              >
                {submitting ? (
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Send className="mr-2 h-4 w-4" />
                )}

                {submitting ? "Submitting..." : "Finish Exam"}
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ======================================
          SUBMISSION SUCCESS
      ====================================== */}

      {view === "submitted" && (
        <Card className="mx-auto max-w-xl border-emerald-200 shadow-md">
          <CardContent className="flex flex-col items-center py-12 text-center">
            <div className="rounded-full bg-emerald-100 p-5">
              <CheckCircle className="h-12 w-12 text-emerald-600" />
            </div>

            <h2 className="mt-5 text-2xl font-bold text-slate-800">
              Exam Submitted Successfully!
            </h2>

            <p className="mt-2 text-sm text-muted-foreground">
              Your answers have been submitted. Your teacher will evaluate
              written questions where required.
            </p>

            <div className="mt-6 w-full rounded-lg bg-slate-50 p-4 text-left">
              <p className="text-sm">
                <strong>Exam:</strong> {selectedExam?.title}
              </p>

              <p className="mt-2 text-sm">
                <strong>Submission status:</strong>{" "}
                {submitResult?.status || "Submitted"}
              </p>

              {submitResult?.submittedAt && (
                <p className="mt-2 text-sm">
                  <strong>Submitted at:</strong>{" "}
                  {formatDate(submitResult.submittedAt)}
                </p>
              )}

              {submitResult?.evaluationStatus ===
                "pending_teacher_evaluation" && (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="font-semibold text-amber-800">
                    Awaiting teacher evaluation
                  </p>
                  <p className="mt-1 text-sm text-amber-700">
                    Your short-answer and descriptive questions need manual
                    evaluation. Final marks will be available after results
                    are published.
                  </p>
                </div>
              )}

              {submitResult?.evaluationStatus ===
                "automatically_evaluated" && (
                <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3">
                  <p className="font-semibold text-blue-800">
                    Automatic evaluation completed
                  </p>
                  <p className="mt-1 text-sm text-blue-700">
                    Your objective questions have been evaluated. Check My
                    Results after your teacher publishes the results.
                  </p>
                </div>
              )}
            </div>

            <Button
              onClick={backToList}
              className="mt-6 w-full bg-blue-600 text-white hover:bg-blue-700"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Exams & Results
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ======================================
          SUBMIT CONFIRMATION DIALOG
      ====================================== */}

      <AlertDialog
        open={showSubmitDialog}
        onOpenChange={setShowSubmitDialog}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Finish your exam?</AlertDialogTitle>

            <AlertDialogDescription>
              You have answered {answeredCount} out of {questions.length}{" "}
              questions.{" "}
              {unansweredCount > 0
                ? `${unansweredCount} question(s) are unanswered.`
                : "All questions have been answered."}{" "}
              You cannot change your answers after submission.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>
              Continue Exam
            </AlertDialogCancel>

            <AlertDialogAction
              disabled={submitting}
              onClick={(event) => {
                event.preventDefault();
                void submitExam();
              }}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {submitting ? "Submitting..." : "Confirm Submission"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
