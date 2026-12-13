
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import api from "@/services/api";

import {
  Search,
  RefreshCw,
  FileText,
  Users,
  CheckCircle,
  Clock,
  Eye,
  ClipboardCheck,
  Send,
  X,
  Award,
  AlertCircle,
  Check,
  BookOpen,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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
}

interface Exam {
  _id: string;
  title: string;
  subject: Subject | string;
  totalMarks: number;
  status: "draft" | "published" | "closed";
  resultsPublished?: boolean;
}

interface Student {
  _id: string;
  name: string;
  email: string;
}

interface Question {
  _id: string;
  questionText: string;
  questionType: "mcq" | "true_false" | "short_answer" | "descriptive";
  options?: string[];
  correctAnswer?: string;
  marks: number;
  order: number;
}

interface Answer {
  question: Question | string;
  answer: string;
  marksObtained: number;
}

interface Submission {
  _id: string;
  student: Student;
  answers: Answer[];
  status: "in_progress" | "submitted" | "evaluated";
  submittedAt?: string;
  totalMarksObtained?: number;
}

interface Result {
  _id: string;
  student: Student;
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  status: "pass" | "fail";
  published: boolean;
}

interface AllExamResult extends Result {
  examId: string;
  examTitle: string;
  subjectName: string;
}

interface ExamSubmissionStats {
  totalSubmissions: number;
  pendingEvaluation: number;
  evaluated: number;
}

interface ExamResultStats {
  totalResults: number;
  passed: number;
  failed: number;
  averagePercentage: number;
}

// ==========================================
// HELPERS
// ==========================================

const getErrorMessage = (error: unknown, fallback: string) => {
  const axiosError = error as {
    response?: { data?: { message?: string } };
  };

  return axiosError?.response?.data?.message || fallback;
};

const getSubjectName = (subject: Subject | string) => {
  return typeof subject === "object" && subject !== null
    ? subject.name || "Unknown subject"
    : "Subject";
};

const formatDate = (date?: string) => {
  if (!date) return "Not available";

  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getQuestion = (answer: Answer): Question | null => {
  return typeof answer.question === "object" && answer.question !== null
    ? answer.question
    : null;
};

const getQuestionTypeLabel = (type: Question["questionType"]) => {
  switch (type) {
    case "mcq":
      return "Multiple Choice";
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
// STATUS BADGES
// ==========================================

function SubmissionBadge({
  status,
}: {
  status: Submission["status"];
}) {
  const styles = {
    in_progress: "border-amber-200 bg-amber-100 text-amber-800",
    submitted: "border-blue-200 bg-blue-100 text-blue-800",
    evaluated: "border-emerald-200 bg-emerald-100 text-emerald-800",
  };

  const labels = {
    in_progress: "In Progress",
    submitted: "Pending Evaluation",
    evaluated: "Evaluated",
  };

  return (
    <Badge
      variant="outline"
      className={`capitalize ${styles[status]}`}
    >
      {labels[status]}
    </Badge>
  );
}

function ResultBadge({ status }: { status: "pass" | "fail" }) {
  return (
    <Badge
      variant="outline"
      className={
        status === "pass"
          ? "border-emerald-200 bg-emerald-100 text-emerald-800"
          : "border-rose-200 bg-rose-100 text-rose-800"
      }
    >
      {status.toUpperCase()}
    </Badge>
  );
}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function TeacherResultsPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);

  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [examQuestions, setExamQuestions] = useState<Question[]>([]);
  const [results, setResults] = useState<Result[]>([]);

  // All exam results shown on the main page
  const [allExamResults, setAllExamResults] = useState<AllExamResult[]>([]);
  const [allResultsLoading, setAllResultsLoading] = useState(false);
  const [resultsSearch, setResultsSearch] = useState("");
  const [resultsFilter, setResultsFilter] = useState("all");

  const [submissionStats, setSubmissionStats] =
    useState<ExamSubmissionStats>({
      totalSubmissions: 0,
      pendingEvaluation: 0,
      evaluated: 0,
    });

  const [resultStats, setResultStats] = useState<ExamResultStats>({
    totalResults: 0,
    passed: 0,
    failed: 0,
    averagePercentage: 0,
  });

  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [examFilter, setExamFilter] = useState("all");

  const [activeTab, setActiveTab] = useState<"submissions" | "results">(
    "submissions"
  );

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [showSubmissions, setShowSubmissions] = useState(false);

  const [selectedSubmission, setSelectedSubmission] =
    useState<Submission | null>(null);

  const [readOnlyReview, setReadOnlyReview] = useState(true);

  const [evaluationMarks, setEvaluationMarks] = useState<
    Record<string, string>
  >({});

  const [confirmPublish, setConfirmPublish] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // ==========================================
  // FETCH ALL EXAM RESULTS
  // ==========================================

  const fetchAllExamResults = useCallback(async (examList: Exam[]) => {
    try {
      setAllResultsLoading(true);

      const responses = await Promise.all(
        examList.map(async (exam) => {
          try {
            const response = await api.get(
              `/teacher/exams/${exam._id}/results`
            );

            const examResults: Result[] = response.data.results || [];

            return examResults.map((result) => ({
              ...result,
              examId: exam._id,
              examTitle: exam.title,
              subjectName: getSubjectName(exam.subject),
            }));
          } catch (err) {
            console.error(
              `Unable to load results for ${exam.title}:`,
              err
            );

            return [];
          }
        })
      );

      setAllExamResults(responses.flat());
    } catch (err) {
      console.error("Unable to load all exam results:", err);
      setAllExamResults([]);
    } finally {
      setAllResultsLoading(false);
    }
  }, []);

  // ==========================================
  // FETCH EXAMS
  // ==========================================

  const fetchExams = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/teacher/exams");

      const examList: Exam[] = response.data.exams || [];

      setExams(examList);

      // Fetch results belonging to every exam
      await fetchAllExamResults(examList);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load your exams."));
    } finally {
      setLoading(false);
    }
  }, [fetchAllExamResults]);

  useEffect(() => {
    fetchExams();
  }, [fetchExams]);

  // ==========================================
  // FILTER EXAMS
  // ==========================================

  const filteredExams = useMemo(() => {
    return exams.filter((exam) => {
      const matchesSearch =
        exam.title.toLowerCase().includes(search.toLowerCase()) ||
        getSubjectName(exam.subject)
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchesStatus =
        examFilter === "all" || exam.status === examFilter;

      return matchesSearch && matchesStatus;
    });
  }, [exams, search, examFilter]);

  // ==========================================
  // FILTER ALL RESULTS
  // ==========================================

  const filteredAllResults = useMemo(() => {
    return allExamResults.filter((result) => {
      const searchValue = resultsSearch.toLowerCase();

      const matchesSearch =
        result.student?.name?.toLowerCase().includes(searchValue) ||
        result.student?.email?.toLowerCase().includes(searchValue) ||
        result.examTitle.toLowerCase().includes(searchValue) ||
        result.subjectName.toLowerCase().includes(searchValue);

      const matchesStatus =
        resultsFilter === "all" ||
        result.status === resultsFilter;

      return matchesSearch && matchesStatus;
    });
  }, [allExamResults, resultsSearch, resultsFilter]);

  // ==========================================
  // FETCH SUBMISSIONS AND RESULTS FOR ONE EXAM
  // ==========================================

  const loadExamData = async (exam: Exam) => {
    try {
      setDetailsLoading(true);
      setError("");
      setMessage("");

      setSelectedExam(exam);
      setActiveTab("submissions");
      setShowSubmissions(true);
      setSelectedSubmission(null);

      const [submissionResponse, resultResponse] = await Promise.all([
        api.get(`/teacher/exams/${exam._id}/submissions`),
        api.get(`/teacher/exams/${exam._id}/results`),
      ]);

      setSubmissions(submissionResponse.data.submissions || []);
      setExamQuestions(submissionResponse.data.questions || []);

      setSubmissionStats(
        submissionResponse.data.stats || {
          totalSubmissions: 0,
          pendingEvaluation: 0,
          evaluated: 0,
        }
      );

      setResults(resultResponse.data.results || []);

      setResultStats(
        resultResponse.data.stats || {
          totalResults: 0,
          passed: 0,
          failed: 0,
          averagePercentage: 0,
        }
      );

      if (resultResponse.data.exam) {
        setSelectedExam(resultResponse.data.exam);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load exam submissions."));
    } finally {
      setDetailsLoading(false);
    }
  };

  const refreshExamData = async () => {
    if (!selectedExam) return;

    await loadExamData(selectedExam);
    await fetchExams();
  };

  // ==========================================
  // OPEN ANSWER REVIEW / EVALUATION
  // ==========================================

  const openSubmissionReview = (
    submission: Submission,
    readOnly: boolean
  ) => {
    const normalizedAnswers = submission.answers.map((answer) => {
      const questionId =
        typeof answer.question === "object" && answer.question !== null
          ? answer.question._id
          : answer.question;

      const questionFromList = examQuestions.find(
        (item) => item._id === String(questionId)
      );

      const question = questionFromList || getQuestion(answer);

      return {
        ...answer,
        question: question || answer.question,
      };
    });

    setSelectedSubmission({
      ...submission,
      answers: normalizedAnswers,
    });

    setReadOnlyReview(readOnly);

    const initialMarks: Record<string, string> = {};

    normalizedAnswers.forEach((answer) => {
      const question = getQuestion(answer);

      if (
        question &&
        (question.questionType === "short_answer" ||
          question.questionType === "descriptive")
      ) {
        initialMarks[question._id] = String(
          answer.marksObtained ?? 0
        );
      }
    });

    setEvaluationMarks(initialMarks);
    setError("");
  };

  // ==========================================
  // MANUAL QUESTIONS
  // ==========================================

  const manualQuestions = useMemo(() => {
    if (!selectedSubmission) return [];

    return selectedSubmission.answers
      .map((answer) => ({
        answer,
        question: getQuestion(answer),
      }))
      .filter(
        (
          item
        ): item is {
          answer: Answer;
          question: Question;
        } =>
          Boolean(
            item.question &&
              (item.question.questionType === "short_answer" ||
                item.question.questionType === "descriptive")
          )
      );
  }, [selectedSubmission]);

  // ==========================================
  // SAVE EVALUATION
  // ==========================================

  const saveEvaluation = async () => {
    if (!selectedExam || !selectedSubmission) return;

    setError("");
    setMessage("");

    for (const item of manualQuestions) {
      const value = evaluationMarks[item.question._id];

      if (value === undefined || value.trim() === "") {
        setError(
          `Enter marks for question ${item.question.order}.`
        );
        return;
      }

      const marks = Number(value);

      if (
        !Number.isFinite(marks) ||
        marks < 0 ||
        marks > item.question.marks
      ) {
        setError(
          `Marks for question ${item.question.order} must be between 0 and ${item.question.marks}.`
        );
        return;
      }
    }

    const answers = manualQuestions.map((item) => ({
      questionId: item.question._id,
      marksObtained: Number(evaluationMarks[item.question._id]),
    }));

    try {
      setSaving(true);

      await api.patch(
        `/teacher/exams/${selectedExam._id}/submissions/${selectedSubmission._id}/evaluate`,
        { answers }
      );

      setMessage("Submission evaluated successfully.");
      setSelectedSubmission(null);

      await loadExamData(selectedExam);
      await fetchExams();
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to evaluate submission.")
      );
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // PUBLISH RESULTS
  // ==========================================

  const publishResults = async () => {
    if (!selectedExam) return;

    try {
      setPublishing(true);
      setError("");
      setMessage("");

      await api.patch(
        `/teacher/exams/${selectedExam._id}/results/publish`
      );

      setMessage("Exam results published successfully.");
      setConfirmPublish(false);

      await loadExamData(selectedExam);
      await fetchExams();
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to publish results.")
      );
    } finally {
      setPublishing(false);
    }
  };

  // ==========================================
  // SUMMARY
  // ==========================================

  const hasManualQuestions = examQuestions.some(
    (question) =>
      question.questionType === "short_answer" ||
      question.questionType === "descriptive"
  );

  const canPublish =
    selectedExam !== null &&
    selectedExam.status !== "draft" &&
    submissions.length > 0 &&
    submissions.every((submission) => {
      if (submission.status === "in_progress") {
        return false;
      }

      if (hasManualQuestions) {
        return submission.status === "evaluated";
      }

      return (
        submission.status === "submitted" ||
        submission.status === "evaluated"
      );
    }) &&
    !selectedExam.resultsPublished;

  const totalAllResults = allExamResults.length;

  const totalPassed = allExamResults.filter(
    (result) => result.status === "pass"
  ).length;

  const totalFailed = allExamResults.filter(
    (result) => result.status === "fail"
  ).length;

  const averageAllPercentage =
    totalAllResults > 0
      ? allExamResults.reduce(
          (total, result) => total + Number(result.percentage || 0),
          0
        ) / totalAllResults
      : 0;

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
              Loading exam results...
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
    <div className="min-h-screen space-y-6 bg-slate-50/70 p-4 md:p-6">
      {/* HEADER */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="bg-gradient-to-r from-blue-700 to-indigo-600 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
            Results Management
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Review student submissions, evaluate answers and manage results.
          </p>
        </div>

        <Button
          variant="outline"
          onClick={fetchExams}
          disabled={loading || allResultsLoading}
          className="border-blue-200 text-blue-700 hover:bg-blue-50"
        >
          <RefreshCw
            className={`mr-2 h-4 w-4 ${
              allResultsLoading ? "animate-spin" : ""
            }`}
          />
          Refresh
        </Button>
      </div>

      {/* MESSAGES */}

      {message && (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
          <CheckCircle className="h-4 w-4 text-emerald-600" />
          <AlertTitle>Success</AlertTitle>

          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{message}</span>

            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setMessage("")}
            >
              <X className="h-4 w-4" />
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>

          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{error}</span>

            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setError("")}
            >
              <X className="h-4 w-4" />
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* EXAM SEARCH AND FILTER */}

      <Card className="border-slate-200 shadow-sm">
        <CardContent className="flex flex-col gap-3 pt-6 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-500" />

            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search exam or subject..."
              className="bg-white pl-10"
            />
          </div>

          <Select value={examFilter} onValueChange={setExamFilter}>
            <SelectTrigger className="w-full bg-white md:w-[200px]">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="all">All exams</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* YOUR EXAMS */}

      <Card className="overflow-hidden border-slate-200 shadow-sm">
        <CardHeader className="border-b bg-white">
          <CardTitle className="text-slate-800">Your Exams</CardTitle>

          <CardDescription>
            Select an exam to review its submissions, evaluate answers and publish results.
          </CardDescription>
        </CardHeader>

        <CardContent className="bg-white">
          {filteredExams.length === 0 ? (
            <div className="py-12 text-center">
              <FileText className="mx-auto h-10 w-10 text-slate-300" />

              <h3 className="mt-3 font-semibold text-slate-800">
                No exams found
              </h3>

              <p className="mt-1 text-sm text-muted-foreground">
                Create an exam first from Exam Management.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Exam</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Total Marks</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Results</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {filteredExams.map((exam) => (
                    <TableRow key={exam._id}>
                      <TableCell className="font-semibold text-slate-800">
                        {exam.title}
                      </TableCell>

                      <TableCell>
                        {getSubjectName(exam.subject)}
                      </TableCell>

                      <TableCell>{exam.totalMarks}</TableCell>

                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            exam.status === "published"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : exam.status === "closed"
                                ? "border-slate-200 bg-slate-100 text-slate-700"
                                : "border-amber-200 bg-amber-50 text-amber-700"
                          }
                        >
                          {exam.status}
                        </Badge>
                      </TableCell>

                      <TableCell>
                        {exam.resultsPublished ? (
                          <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                            Published
                          </Badge>
                        ) : (
                          <Badge variant="outline">
                            Not Published
                          </Badge>
                        )}
                      </TableCell>

                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          onClick={() => loadExamData(exam)}
                          className="bg-blue-600 text-white hover:bg-blue-700"
                        >
                          <Eye className="mr-2 h-4 w-4" />
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ========================================== */}
      {/* ALL EXAM RESULTS - MAIN PAGE SECTION */}
      {/* ========================================== */}

      <Card className="overflow-hidden border-slate-200 shadow-sm">
        <CardHeader className="border-b bg-white">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <CardTitle className="flex items-center gap-2 text-slate-800">
                <Award className="h-5 w-5 text-blue-600" />
                All Exam Results
              </CardTitle>

              <CardDescription className="mt-1">
                View student results from all your exams in one place.
              </CardDescription>
            </div>

            <Button
              variant="outline"
              onClick={() => fetchAllExamResults(exams)}
              disabled={allResultsLoading}
              className="border-blue-200 text-blue-700 hover:bg-blue-50"
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${
                  allResultsLoading ? "animate-spin" : ""
                }`}
              />
              Refresh Results
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-5 bg-white pt-6">
          {/* RESULT SUMMARY CARDS */}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="border-slate-200 shadow-none">
              <CardContent className="flex items-center justify-between pt-4">
                <div>
                  <p className="text-sm text-muted-foreground">
                    Total Results
                  </p>

                  <p className="mt-1 text-2xl font-bold text-blue-700">
                    {totalAllResults}
                  </p>
                </div>

                <div className="rounded-lg bg-blue-100 p-3 text-blue-700">
                  <FileText className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-none">
              <CardContent className="flex items-center justify-between pt-4">
                <div>
                  <p className="text-sm text-muted-foreground">
                    Passed
                  </p>

                  <p className="mt-1 text-2xl font-bold text-emerald-600">
                    {totalPassed}
                  </p>
                </div>

                <div className="rounded-lg bg-emerald-100 p-3 text-emerald-700">
                  <CheckCircle className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-none">
              <CardContent className="flex items-center justify-between pt-4">
                <div>
                  <p className="text-sm text-muted-foreground">
                    Failed
                  </p>

                  <p className="mt-1 text-2xl font-bold text-rose-600">
                    {totalFailed}
                  </p>
                </div>

                <div className="rounded-lg bg-rose-100 p-3 text-rose-700">
                  <AlertCircle className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-none">
              <CardContent className="flex items-center justify-between pt-4">
                <div>
                  <p className="text-sm text-muted-foreground">
                    Average Percentage
                  </p>

                  <p className="mt-1 text-2xl font-bold text-indigo-600">
                    {averageAllPercentage.toFixed(2)}%
                  </p>
                </div>

                <div className="rounded-lg bg-indigo-100 p-3 text-indigo-700">
                  <Award className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* SEARCH AND FILTER */}

          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-500" />

              <Input
                value={resultsSearch}
                onChange={(event) =>
                  setResultsSearch(event.target.value)
                }
                placeholder="Search student, exam or subject..."
                className="bg-white pl-10"
              />
            </div>

            <Select
              value={resultsFilter}
              onValueChange={setResultsFilter}
            >
              <SelectTrigger className="w-full bg-white md:w-[180px]">
                <SelectValue placeholder="Filter results" />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="all">All Results</SelectItem>
                <SelectItem value="pass">Passed</SelectItem>
                <SelectItem value="fail">Failed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* RESULTS TABLE */}

          {allResultsLoading ? (
            <div className="flex flex-col items-center gap-3 py-12">
              <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />

              <p className="text-sm text-muted-foreground">
                Loading all exam results...
              </p>
            </div>
          ) : filteredAllResults.length === 0 ? (
            <div className="rounded-lg border border-dashed py-12 text-center">
              <Award className="mx-auto h-10 w-10 text-slate-300" />

              <h3 className="mt-3 font-semibold text-slate-800">
                No exam results found
              </h3>

              <p className="mt-1 text-sm text-muted-foreground">
                Results will appear here after student submissions are evaluated.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Student</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Exam</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Obtained</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Percentage</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Publication</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {filteredAllResults.map((result) => (
                    <TableRow key={result._id}>
                      <TableCell className="font-medium">
                        {result.student?.name || "Unknown"}
                      </TableCell>

                      <TableCell>
                        {result.student?.email || "-"}
                      </TableCell>

                      <TableCell className="font-medium">
                        {result.examTitle}
                      </TableCell>

                      <TableCell>
                        {result.subjectName}
                      </TableCell>

                      <TableCell className="font-semibold text-blue-700">
                        {result.obtainedMarks}
                      </TableCell>

                      <TableCell>
                        {result.totalMarks}
                      </TableCell>

                      <TableCell>
                        {Number(result.percentage).toFixed(2)}%
                      </TableCell>

                      <TableCell>
                        <ResultBadge status={result.status} />
                      </TableCell>

                      <TableCell>
                        {result.published ? (
                          <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                            Published
                          </Badge>
                        ) : (
                          <Badge variant="outline">
                            Not Published
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            Showing {filteredAllResults.length} of {totalAllResults} results.
            Students can view their results only after you publish them.
          </p>
        </CardContent>
      </Card>

      {/* ========================================== */}
      {/* EXAM DETAILS DIALOG */}
      {/* ========================================== */}

      <Dialog
        open={showSubmissions}
        onOpenChange={(open) => {
          if (!open) {
            setShowSubmissions(false);
            setSelectedSubmission(null);
          }
        }}
      >
        {selectedExam && (
          <DialogContent className="flex max-h-[94dvh] w-[calc(100%-1rem)] max-w-6xl flex-col overflow-hidden p-0 sm:max-w-6xl">
            <DialogHeader className="shrink-0 border-b bg-blue-50/60 px-5 py-4 pr-12 text-left">
              <DialogTitle className="text-xl text-blue-800">
                {selectedExam.title}
              </DialogTitle>

              <DialogDescription>
                {getSubjectName(selectedExam.subject)} ·{" "}
                {selectedExam.totalMarks} total marks · 50% passing threshold
              </DialogDescription>
            </DialogHeader>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
              {detailsLoading ? (
                <div className="flex flex-col items-center gap-3 py-16">
                  <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />

                  <p className="text-sm text-muted-foreground">
                    Loading submissions and results...
                  </p>
                </div>
              ) : (
                <>
                  {/* STATISTICS */}

                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {[
                      {
                        label: "Submissions",
                        value: submissionStats.totalSubmissions,
                        icon: Users,
                        color: "text-blue-600",
                        bg: "bg-blue-100",
                      },
                      {
                        label: "Pending Evaluation",
                        value: submissionStats.pendingEvaluation,
                        icon: Clock,
                        color: "text-amber-600",
                        bg: "bg-amber-100",
                      },
                      {
                        label: "Passed",
                        value: resultStats.passed,
                        icon: CheckCircle,
                        color: "text-emerald-600",
                        bg: "bg-emerald-100",
                      },
                      {
                        label: "Failed",
                        value: resultStats.failed,
                        icon: Award,
                        color: "text-rose-600",
                        bg: "bg-rose-100",
                      },
                    ].map((item) => {
                      const Icon = item.icon;

                      return (
                        <Card key={item.label} className="shadow-sm">
                          <CardContent className="flex items-center justify-between gap-2 pt-5">
                            <div>
                              <p className="text-xs text-muted-foreground">
                                {item.label}
                              </p>

                              <p className={`mt-1 text-2xl font-bold ${item.color}`}>
                                {item.value}
                              </p>
                            </div>

                            <div className={`rounded-lg p-2 ${item.bg} ${item.color}`}>
                              <Icon className="h-5 w-5" />
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>

                  {/* TABS */}

                  <div className="flex flex-wrap gap-2 border-b pb-3">
                    <Button
                      variant={activeTab === "submissions" ? "default" : "outline"}
                      onClick={() => setActiveTab("submissions")}
                      className={
                        activeTab === "submissions"
                          ? "bg-blue-600 text-white hover:bg-blue-700"
                          : ""
                      }
                    >
                      <ClipboardCheck className="mr-2 h-4 w-4" />
                      Submissions
                    </Button>

                    <Button
                      variant={activeTab === "results" ? "default" : "outline"}
                      onClick={() => setActiveTab("results")}
                      className={
                        activeTab === "results"
                          ? "bg-blue-600 text-white hover:bg-blue-700"
                          : ""
                      }
                    >
                      <Award className="mr-2 h-4 w-4" />
                      Results
                    </Button>

                    <Button
                      variant="outline"
                      onClick={refreshExamData}
                      disabled={detailsLoading}
                      className="ml-auto"
                    >
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Refresh
                    </Button>
                  </div>

                  {/* SUBMISSIONS TAB */}

                  {activeTab === "submissions" && (
                    <div className="space-y-4">
                      <div>
                        <h3 className="font-semibold text-slate-800">
                          Student Submissions
                        </h3>

                        <p className="text-sm text-muted-foreground">
                          View student answers and evaluate written questions.
                        </p>
                      </div>

                      {submissions.length === 0 ? (
                        <Card className="border-dashed">
                          <CardContent className="py-12 text-center">
                            <Users className="mx-auto h-9 w-9 text-slate-300" />

                            <p className="mt-3 font-semibold">
                              No submissions yet
                            </p>

                            <p className="mt-1 text-sm text-muted-foreground">
                              Student submissions will appear here.
                            </p>
                          </CardContent>
                        </Card>
                      ) : (
                        <div className="overflow-x-auto rounded-lg border">
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-slate-50">
                                <TableHead>Student</TableHead>
                                <TableHead>Email</TableHead>
                                <TableHead>Submitted At</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Marks</TableHead>
                                <TableHead className="text-right">
                                  Action
                                </TableHead>
                              </TableRow>
                            </TableHeader>

                            <TableBody>
                              {submissions.map((submission) => (
                                <TableRow key={submission._id}>
                                  <TableCell className="font-medium">
                                    {submission.student?.name || "Unknown"}
                                  </TableCell>

                                  <TableCell>
                                    {submission.student?.email || "-"}
                                  </TableCell>

                                  <TableCell className="text-xs">
                                    {formatDate(submission.submittedAt)}
                                  </TableCell>

                                  <TableCell>
                                    <SubmissionBadge status={submission.status} />
                                  </TableCell>

                                  <TableCell>
                                    {submission.status === "evaluated"
                                      ? `${submission.totalMarksObtained ?? 0} / ${selectedExam.totalMarks}`
                                      : "-"}
                                  </TableCell>

                                  <TableCell>
                                    <div className="flex justify-end gap-2">
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={
                                          submission.status === "in_progress"
                                        }
                                        onClick={() =>
                                          openSubmissionReview(submission, true)
                                        }
                                        className="border-blue-200 text-blue-700 hover:bg-blue-50"
                                      >
                                        <Eye className="mr-2 h-4 w-4" />
                                        View Answers
                                      </Button>

                                      {hasManualQuestions &&
                                        !selectedExam.resultsPublished && (
                                          <Button
                                            size="sm"
                                            disabled={
                                              submission.status === "in_progress"
                                            }
                                            onClick={() =>
                                              openSubmissionReview(submission, false)
                                            }
                                            className="bg-blue-600 text-white hover:bg-blue-700"
                                          >
                                            <ClipboardCheck className="mr-2 h-4 w-4" />
                                            Evaluate
                                          </Button>
                                        )}
                                    </div>
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                    </div>
                  )}

                  {/* RESULTS TAB */}

                  {activeTab === "results" && (
                    <div className="space-y-4">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div>
                          <h3 className="font-semibold text-slate-800">
                            Exam Results
                          </h3>

                          <p className="text-sm text-muted-foreground">
                            Average percentage:{" "}
                            {Number(resultStats.averagePercentage || 0).toFixed(2)}%
                          </p>
                        </div>

                        {canPublish && (
                          <Button
                            onClick={() => setConfirmPublish(true)}
                            className="bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            <Send className="mr-2 h-4 w-4" />
                            Publish Results
                          </Button>
                        )}

                        {selectedExam.resultsPublished && (
                          <Badge className="w-fit bg-emerald-100 px-3 py-2 text-emerald-800 hover:bg-emerald-100">
                            <CheckCircle className="mr-2 h-4 w-4" />
                            Results Published
                          </Badge>
                        )}
                      </div>

                      {!selectedExam.resultsPublished && (
                        <Alert className="border-amber-200 bg-amber-50 text-amber-900">
                          <AlertCircle className="h-4 w-4" />

                          <AlertTitle>
                            Results are not published
                          </AlertTitle>

                          <AlertDescription>
                            Evaluate every submitted answer before publishing.
                            Students will be able to view their results after publication.
                          </AlertDescription>
                        </Alert>
                      )}

                      {results.length === 0 ? (
                        <Card className="border-dashed">
                          <CardContent className="py-12 text-center">
                            <Award className="mx-auto h-9 w-9 text-slate-300" />

                            <p className="mt-3 font-semibold">
                              No results available
                            </p>

                            <p className="mt-1 text-sm text-muted-foreground">
                              Results will appear after submissions are evaluated.
                            </p>
                          </CardContent>
                        </Card>
                      ) : (
                        <div className="overflow-x-auto rounded-lg border">
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-slate-50">
                                <TableHead>Student</TableHead>
                                <TableHead>Email</TableHead>
                                <TableHead>Obtained</TableHead>
                                <TableHead>Total</TableHead>
                                <TableHead>Percentage</TableHead>
                                <TableHead>Status</TableHead>
                              </TableRow>
                            </TableHeader>

                            <TableBody>
                              {results.map((result) => (
                                <TableRow key={result._id}>
                                  <TableCell className="font-medium">
                                    {result.student?.name || "Unknown"}
                                  </TableCell>

                                  <TableCell>
                                    {result.student?.email || "-"}
                                  </TableCell>

                                  <TableCell className="font-semibold text-blue-700">
                                    {result.obtainedMarks}
                                  </TableCell>

                                  <TableCell>
                                    {result.totalMarks}
                                  </TableCell>

                                  <TableCell>
                                    {Number(result.percentage).toFixed(2)}%
                                  </TableCell>

                                  <TableCell>
                                    <ResultBadge status={result.status} />
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <DialogFooter className="shrink-0 border-t bg-white px-5 py-3">
              <Button
                variant="outline"
                onClick={() => {
                  setShowSubmissions(false);
                  setSelectedSubmission(null);
                }}
              >
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* ========================================== */}
      {/* ANSWER REVIEW / EVALUATION DIALOG */}
      {/* ========================================== */}

      <Dialog
        open={Boolean(selectedSubmission)}
        onOpenChange={(open) => {
          if (!open && !saving) {
            setSelectedSubmission(null);
          }
        }}
      >
        {selectedSubmission && selectedExam && (
          <DialogContent className="max-h-[92dvh] max-w-3xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-blue-800">
                {readOnlyReview ? (
                  <>
                    <BookOpen className="h-5 w-5" />
                    Student Answer Review
                  </>
                ) : (
                  <>
                    <ClipboardCheck className="h-5 w-5" />
                    Evaluate Submission
                  </>
                )}
              </DialogTitle>

              <DialogDescription>
                {selectedSubmission.student?.name || "Student"} ·{" "}
                {selectedExam.title}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {/* STUDENT DETAILS */}

              <Card className="border-blue-100 bg-blue-50/50">
                <CardContent className="flex flex-col gap-2 pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-slate-800">
                      {selectedSubmission.student?.name || "Unknown student"}
                    </p>

                    <p className="text-sm text-muted-foreground">
                      {selectedSubmission.student?.email || "-"}
                    </p>
                  </div>

                  <SubmissionBadge status={selectedSubmission.status} />
                </CardContent>
              </Card>

              {/* QUESTIONS AND ANSWERS */}

              {selectedSubmission.answers.map((answer, index) => {
                const question = getQuestion(answer);

                if (!question) {
                  return (
                    <Card key={index} className="border-rose-200">
                      <CardContent className="py-4">
                        <p className="text-sm text-rose-700">
                          Question details could not be loaded for this answer.
                        </p>
                      </CardContent>
                    </Card>
                  );
                }

                const isManual =
                  question.questionType === "short_answer" ||
                  question.questionType === "descriptive";

                const studentAnswer = answer.answer?.trim() || "";
                const correctAnswer = question.correctAnswer?.trim() || "";

                const isCorrect =
                  !isManual &&
                  correctAnswer !== "" &&
                  studentAnswer.toLowerCase() === correctAnswer.toLowerCase();

                return (
                  <Card key={question._id} className="border-slate-200">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-2">
                          <CardTitle className="text-sm">
                            Question {question.order || index + 1}
                          </CardTitle>

                          <div className="flex flex-wrap gap-2">
                            <Badge variant="outline" className="capitalize">
                              {getQuestionTypeLabel(question.questionType)}
                            </Badge>

                            {isManual ? (
                              <Badge className="bg-purple-100 text-purple-800 hover:bg-purple-100">
                                Manual Evaluation
                              </Badge>
                            ) : (
                              <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                                Auto Evaluated
                              </Badge>
                            )}
                          </div>
                        </div>

                        <Badge variant="outline">
                          {question.marks} marks
                        </Badge>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-4">
                      {/* QUESTION */}

                      <p className="whitespace-pre-wrap text-sm font-medium leading-relaxed text-slate-800">
                        {question.questionText}
                      </p>

                      {/* MCQ OPTIONS */}

                      {question.questionType === "mcq" &&
                        question.options &&
                        question.options.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-xs font-semibold text-muted-foreground">
                              OPTIONS
                            </p>

                            <div className="space-y-2">
                              {question.options.map((option, optionIndex) => {
                                const selected =
                                  studentAnswer.toLowerCase() ===
                                  option.toLowerCase();

                                const correct =
                                  correctAnswer.toLowerCase() ===
                                  option.toLowerCase();

                                return (
                                  <div
                                    key={optionIndex}
                                    className={`flex items-center justify-between gap-3 rounded-lg border p-3 text-sm ${
                                      correct
                                        ? "border-emerald-300 bg-emerald-50"
                                        : selected
                                          ? "border-blue-300 bg-blue-50"
                                          : "border-slate-200 bg-white"
                                    }`}
                                  >
                                    <span className="text-slate-800">
                                      {option}
                                    </span>

                                    <div className="flex shrink-0 gap-2">
                                      {selected && (
                                        <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">
                                          Student selected
                                        </Badge>
                                      )}

                                      {correct && (
                                        <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                                          <Check className="mr-1 h-3 w-3" />
                                          Correct
                                        </Badge>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                      {/* TRUE / FALSE OPTIONS */}

                      {question.questionType === "true_false" && (
                        <div className="grid grid-cols-2 gap-3">
                          {["true", "false"].map((option) => {
                            const selected =
                              studentAnswer.toLowerCase() === option;

                            const correct =
                              correctAnswer.toLowerCase() === option;

                            return (
                              <div
                                key={option}
                                className={`rounded-lg border p-3 text-center text-sm font-medium capitalize ${
                                  correct
                                    ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                                    : selected
                                      ? "border-blue-300 bg-blue-50 text-blue-800"
                                      : "border-slate-200 bg-white text-slate-700"
                                }`}
                              >
                                {option}

                                {selected && (
                                  <p className="mt-1 text-xs">
                                    Student selected
                                  </p>
                                )}

                                {correct && (
                                  <p className="mt-1 text-xs">
                                    Correct answer
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* STUDENT ANSWER */}

                      <div
                        className={`rounded-lg border p-3 ${
                          studentAnswer
                            ? "border-blue-100 bg-blue-50"
                            : "border-amber-200 bg-amber-50"
                        }`}
                      >
                        <p className="mb-1 text-xs font-semibold text-muted-foreground">
                          STUDENT ANSWER
                        </p>

                        <p className="whitespace-pre-wrap text-sm text-slate-800">
                          {studentAnswer || "No answer provided."}
                        </p>
                      </div>

                      {/* CORRECT ANSWER FOR OBJECTIVE QUESTIONS */}

                      {!isManual && (
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                          <p className="mb-1 text-xs font-semibold text-emerald-700">
                            CORRECT ANSWER
                          </p>

                          <p className="whitespace-pre-wrap text-sm font-medium text-emerald-900">
                            {correctAnswer || "Correct answer unavailable."}
                          </p>

                          {correctAnswer && studentAnswer && (
                            <div className="mt-2">
                              {isCorrect ? (
                                <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                                  <Check className="mr-1 h-3 w-3" />
                                  Correct response
                                </Badge>
                              ) : (
                                <Badge className="bg-rose-100 text-rose-800 hover:bg-rose-100">
                                  Incorrect response
                                </Badge>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* MANUAL EVALUATION */}

                      {isManual && !readOnlyReview ? (
                        <div className="space-y-2">
                          <Label>
                            Marks awarded (0–{question.marks}) *
                          </Label>

                          <p className="text-xs text-muted-foreground">
                            This question will be evaluated by the teacher.
                          </p>

                          <Input
                            type="number"
                            min="0"
                            max={question.marks}
                            step="0.01"
                            value={evaluationMarks[question._id] ?? ""}
                            onChange={(event) =>
                              setEvaluationMarks((previous) => ({
                                ...previous,
                                [question._id]: event.target.value,
                              }))
                            }
                            placeholder="Enter marks"
                          />
                        </div>
                      ) : (
                        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3">
                          <span className="text-sm font-medium text-slate-700">
                            {isManual
                              ? "Marks awarded"
                              : "Automatically evaluated"}
                          </span>

                          <Badge variant="outline">
                            {answer.marksObtained ?? 0} / {question.marks}
                          </Badge>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}

              {/* EMPTY ANSWERS */}

              {selectedSubmission.answers.length === 0 && (
                <Card className="border-dashed">
                  <CardContent className="py-10 text-center">
                    <AlertCircle className="mx-auto h-9 w-9 text-slate-300" />

                    <p className="mt-3 font-semibold">
                      No answers available
                    </p>

                    <p className="mt-1 text-sm text-muted-foreground">
                      This submission does not contain any saved answers.
                    </p>
                  </CardContent>
                </Card>
              )}

              {/* NO MANUAL EVALUATION */}

              {!readOnlyReview && manualQuestions.length === 0 && (
                <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
                  <CheckCircle className="h-4 w-4" />

                  <AlertTitle>
                    No manual evaluation required
                  </AlertTitle>

                  <AlertDescription>
                    This submission contains only automatically evaluated questions.
                  </AlertDescription>
                </Alert>
              )}
            </div>

            {/* DIALOG FOOTER */}

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setSelectedSubmission(null)}
                disabled={saving}
              >
                Close
              </Button>

              {!readOnlyReview && (
                <Button
                  onClick={saveEvaluation}
                  disabled={
                    saving ||
                    selectedExam.resultsPublished ||
                    manualQuestions.length === 0
                  }
                  className="bg-blue-600 text-white hover:bg-blue-700"
                >
                  {saving && (
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  )}

                  Save Evaluation
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* ========================================== */}
      {/* PUBLISH CONFIRMATION */}
      {/* ========================================== */}

      <AlertDialog
        open={confirmPublish}
        onOpenChange={(open) => {
          if (!open && !publishing) {
            setConfirmPublish(false);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Publish exam results?
            </AlertDialogTitle>

            <AlertDialogDescription>
              All evaluated results will become visible to students.
              Students will be able to see their marks, percentage and
              pass/fail status. This action should only be performed
              after checking all evaluations.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={publishing}>
              Cancel
            </AlertDialogCancel>

            <AlertDialogAction
              disabled={publishing}
              onClick={(event) => {
                event.preventDefault();
                publishResults();
              }}
              className="bg-emerald-600 text-white hover:bg-emerald-700"
            >
              {publishing ? "Publishing..." : "Publish Results"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
