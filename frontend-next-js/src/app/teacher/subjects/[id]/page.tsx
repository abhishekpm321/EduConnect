
"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import type { ChangeEvent } from "react";
import api from "@/services/api";

import {
  ArrowLeft,
  BookOpen,
  AlertCircle,
  Loader2,
  Upload,
  FileText,
  Plus,
  Trash2,
  Save,
  Send,
  Star,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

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

interface Subject {
  _id: string;
  name: string;
  code: string;
  category: string;
  status: string;
  studentCount: number;
}

interface Subtopic {
  _id?: string;
  title: string;
  description: string;
}

interface Topic {
  _id?: string;
  title: string;
  description: string;
  isImportant: boolean;
  subtopics: Subtopic[];
}

interface Module {
  _id?: string;
  moduleNumber: number;
  title: string;
  description: string;
  topics: Topic[];
}

interface Roadmap {
  _id: string;
  status: "draft" | "published";
  modules: Module[];
  syllabusPdf?: {
    originalName?: string;
    uploadedAt?: string;
  };
}

type ConfirmationAction =
  | { type: "upload" }
  | { type: "save" }
  | { type: "publish" }
  | { type: "deleteModule"; moduleIndex: number }
  | {
      type: "deleteTopic";
      moduleIndex: number;
      topicIndex: number;
    }
  | {
      type: "deleteSubtopic";
      moduleIndex: number;
      topicIndex: number;
      subtopicIndex: number;
    };

export default function TeacherSubjectDetailsPage() {
  const params = useParams();
  const router = useRouter();

  const subjectId = params.id as string;

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [subject, setSubject] = useState<Subject | null>(null);
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);
  const [modules, setModules] = useState<Module[]>([]);

  const [loading, setLoading] = useState(true);
  const [roadmapLoading, setRoadmapLoading] = useState(false);
  const [error, setError] = useState("");

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">(
    "success"
  );

  const [expandedModules, setExpandedModules] = useState<number[]>([]);

  const [confirmation, setConfirmation] =
    useState<ConfirmationAction | null>(null);

  // MESSAGE

  const showMessage = (
    text: string,
    type: "success" | "error" = "success"
  ) => {
    setMessage(text);
    setMessageType(type);
  };

  // FETCH ROADMAP

  const fetchRoadmap = async () => {
    try {
      setRoadmapLoading(true);

      const response = await api.get(
        `/teacher/subjects/${subjectId}/roadmap`
      );

      const fetchedRoadmap = response.data.roadmap;

      setRoadmap(fetchedRoadmap || null);
      setModules(fetchedRoadmap?.modules || []);
      setExpandedModules([]);
    } catch (err: any) {
      console.error("Roadmap fetch error:", err);

      showMessage(
        err.response?.data?.message ||
          "Unable to load learning roadmap.",
        "error"
      );
    } finally {
      setRoadmapLoading(false);
    }
  };

  // FETCH SUBJECT DETAILS

  useEffect(() => {
    const fetchSubjectDetails = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get(
          `/teacher/subjects/${subjectId}`
        );

        setSubject(response.data.subject);
      } catch (err: any) {
        console.error("Subject details error:", err);

        setError(
          err.response?.data?.message ||
            "Unable to load subject details."
        );
      } finally {
        setLoading(false);
      }
    };

    if (subjectId) {
      fetchSubjectDetails();
      fetchRoadmap();
    }
  }, [subjectId]);

  // SYLLABUS FILE SELECTION

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const isPdf =
      file.type === "application/pdf" &&
      file.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      showMessage("Please select a valid PDF file.", "error");
      event.target.value = "";
      setSelectedFile(null);
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showMessage("PDF file size must not exceed 10 MB.", "error");
      event.target.value = "";
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
    setMessage("");
  };

  // REMOVE SELECTED FILE

  const removeSelectedFile = () => {
    setSelectedFile(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    setMessage("");
  };

  // UPLOAD SYLLABUS

  const handleUploadSyllabus = async () => {
    if (!selectedFile) {
      showMessage("Please select a syllabus PDF first.", "error");
      return;
    }

    try {
      setUploading(true);
      setMessage("");

      const formData = new FormData();
      formData.append("syllabus", selectedFile);

      const response = await api.post(
        `/teacher/subjects/${subjectId}/syllabus`,
        formData
      );

      setSelectedFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      showMessage(
        response.data.message || "Syllabus uploaded successfully."
      );

      await fetchRoadmap();
    } catch (err: any) {
      console.error("Syllabus upload error:", err);

      showMessage(
        err.response?.data?.message || "Unable to upload syllabus.",
        "error"
      );
    } finally {
      setUploading(false);
    }
  };

  // MODULE MANAGEMENT

  const addModule = () => {
    const newModule: Module = {
      moduleNumber: modules.length + 1,
      title: "",
      description: "",
      topics: [],
    };

    setModules((previous) => [...previous, newModule]);

    setExpandedModules((previous) => [
      ...previous,
      modules.length,
    ]);
  };

  const updateModule = (
    moduleIndex: number,
    field: keyof Module,
    value: string
  ) => {
    setModules((previous) =>
      previous.map((module, index) =>
        index === moduleIndex
          ? { ...module, [field]: value }
          : module
      )
    );
  };

  const deleteModule = (moduleIndex: number) => {
    setModules((previous) =>
      previous
        .filter((_, index) => index !== moduleIndex)
        .map((module, index) => ({
          ...module,
          moduleNumber: index + 1,
        }))
    );

    setExpandedModules((previous) =>
      previous
        .filter((index) => index !== moduleIndex)
        .map((index) =>
          index > moduleIndex ? index - 1 : index
        )
    );

    showMessage("Module deleted.");
  };

  // TOPIC MANAGEMENT

  const addTopic = (moduleIndex: number) => {
    const newTopic: Topic = {
      title: "",
      description: "",
      isImportant: false,
      subtopics: [],
    };

    setModules((previous) =>
      previous.map((module, index) =>
        index === moduleIndex
          ? {
              ...module,
              topics: [...module.topics, newTopic],
            }
          : module
      )
    );
  };

  const updateTopic = (
    moduleIndex: number,
    topicIndex: number,
    field: keyof Topic,
    value: string | boolean
  ) => {
    setModules((previous) =>
      previous.map((module, mIndex) =>
        mIndex === moduleIndex
          ? {
              ...module,
              topics: module.topics.map((topic, tIndex) =>
                tIndex === topicIndex
                  ? { ...topic, [field]: value }
                  : topic
              ),
            }
          : module
      )
    );
  };

  const deleteTopic = (
    moduleIndex: number,
    topicIndex: number
  ) => {
    setModules((previous) =>
      previous.map((module, index) =>
        index === moduleIndex
          ? {
              ...module,
              topics: module.topics.filter(
                (_, tIndex) => tIndex !== topicIndex
              ),
            }
          : module
      )
    );

    showMessage("Topic deleted.");
  };

  // SUBTOPIC MANAGEMENT

  const addSubtopic = (
    moduleIndex: number,
    topicIndex: number
  ) => {
    setModules((previous) =>
      previous.map((module, mIndex) =>
        mIndex === moduleIndex
          ? {
              ...module,
              topics: module.topics.map((topic, tIndex) =>
                tIndex === topicIndex
                  ? {
                      ...topic,
                      subtopics: [
                        ...topic.subtopics,
                        { title: "", description: "" },
                      ],
                    }
                  : topic
              ),
            }
          : module
      )
    );
  };

  const updateSubtopic = (
    moduleIndex: number,
    topicIndex: number,
    subtopicIndex: number,
    field: keyof Subtopic,
    value: string
  ) => {
    setModules((previous) =>
      previous.map((module, mIndex) =>
        mIndex === moduleIndex
          ? {
              ...module,
              topics: module.topics.map((topic, tIndex) =>
                tIndex === topicIndex
                  ? {
                      ...topic,
                      subtopics: topic.subtopics.map(
                        (subtopic, sIndex) =>
                          sIndex === subtopicIndex
                            ? { ...subtopic, [field]: value }
                            : subtopic
                      ),
                    }
                  : topic
              ),
            }
          : module
      )
    );
  };

  const deleteSubtopic = (
    moduleIndex: number,
    topicIndex: number,
    subtopicIndex: number
  ) => {
    setModules((previous) =>
      previous.map((module, mIndex) =>
        mIndex === moduleIndex
          ? {
              ...module,
              topics: module.topics.map((topic, tIndex) =>
                tIndex === topicIndex
                  ? {
                      ...topic,
                      subtopics: topic.subtopics.filter(
                        (_, sIndex) => sIndex !== subtopicIndex
                      ),
                    }
                  : topic
              ),
            }
          : module
      )
    );

    showMessage("Subtopic deleted.");
  };

  // SAVE ROADMAP

  const handleSaveRoadmap = async () => {
    if (modules.length === 0) {
      showMessage("Add at least one module before saving.", "error");
      return;
    }

    try {
      setSaving(true);
      setMessage("");

      const response = await api.put(
        `/teacher/subjects/${subjectId}/roadmap`,
        { modules }
      );

      setRoadmap(response.data.roadmap);
      showMessage("Learning roadmap saved successfully.");
    } catch (err: any) {
      console.error("Save roadmap error:", err);

      showMessage(
        err.response?.data?.message ||
          "Unable to save learning roadmap.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  // PUBLISH ROADMAP

  const handlePublishRoadmap = async () => {
    if (modules.length === 0) {
      showMessage(
        "Add at least one module before publishing.",
        "error"
      );
      return;
    }

    const invalidModule = modules.some(
      (module) =>
        !module.title.trim() ||
        module.topics.length === 0 ||
        module.topics.some((topic) => !topic.title.trim())
    );

    if (invalidModule) {
      showMessage(
        "Every module needs a title and at least one valid topic.",
        "error"
      );
      return;
    }

    try {
      setPublishing(true);
      setMessage("");

      await api.put(
        `/teacher/subjects/${subjectId}/roadmap`,
        { modules }
      );

      const response = await api.patch(
        `/teacher/subjects/${subjectId}/roadmap/publish`
      );

      setRoadmap(response.data.roadmap);
      showMessage("Learning roadmap published successfully.");
    } catch (err: any) {
      console.error("Publish roadmap error:", err);

      showMessage(
        err.response?.data?.message ||
          "Unable to publish learning roadmap.",
        "error"
      );
    } finally {
      setPublishing(false);
    }
  };

  // CONFIRMATION DIALOG DETAILS

  const confirmationDetails = (() => {
    if (!confirmation) return null;

    switch (confirmation.type) {
      case "upload":
        return {
          title: "Upload Syllabus PDF?",
          description:
            "Are you sure you want to upload this syllabus PDF? It may replace the previously uploaded syllabus and update the roadmap.",
          confirmLabel: "Upload PDF",
          destructive: false,
        };

      case "save":
        return {
          title: "Save Learning Roadmap?",
          description:
            "Your current module, topic and subtopic changes will be saved as a draft.",
          confirmLabel: "Save Draft",
          destructive: false,
        };

      case "publish":
        return {
          title: "Publish Learning Roadmap?",
          description:
            "Are you sure you want to publish this roadmap? Students with approved enrollment will be able to access the published learning content.",
          confirmLabel: "Publish Roadmap",
          destructive: false,
        };

      case "deleteModule":
        return {
          title: "Delete Module?",
          description:
            "This will remove the module and all its topics and subtopics from the current roadmap. This change will take effect when you save the roadmap.",
          confirmLabel: "Delete Module",
          destructive: true,
        };

      case "deleteTopic":
        return {
          title: "Delete Topic?",
          description:
            "This will remove the topic and all its subtopics from the current roadmap. This change will take effect when you save the roadmap.",
          confirmLabel: "Delete Topic",
          destructive: true,
        };

      case "deleteSubtopic":
        return {
          title: "Delete Subtopic?",
          description:
            "This will remove this subtopic from the current roadmap. This change will take effect when you save the roadmap.",
          confirmLabel: "Delete Subtopic",
          destructive: true,
        };
    }
  })();

  // EXECUTE CONFIRMED ACTION

  const executeConfirmation = async () => {
    if (!confirmation) return;

    const action = confirmation;

    setConfirmation(null);

    switch (action.type) {
      case "upload":
        await handleUploadSyllabus();
        break;

      case "save":
        await handleSaveRoadmap();
        break;

      case "publish":
        await handlePublishRoadmap();
        break;

      case "deleteModule":
        deleteModule(action.moduleIndex);
        break;

      case "deleteTopic":
        deleteTopic(action.moduleIndex, action.topicIndex);
        break;

      case "deleteSubtopic":
        deleteSubtopic(
          action.moduleIndex,
          action.topicIndex,
          action.subtopicIndex
        );
        break;
    }
  };

  // TOGGLE MODULE

  const toggleModule = (index: number) => {
    setExpandedModules((previous) =>
      previous.includes(index)
        ? previous.filter((item) => item !== index)
        : [...previous, index]
    );
  };

  // ROADMAP OVERVIEW COUNTS

  const totalModules = modules.length;

  const totalTopics = modules.reduce(
    (total, module) => total + module.topics.length,
    0
  );

  const totalSubtopics = modules.reduce(
    (total, module) =>
      total +
      module.topics.reduce(
        (topicTotal, topic) =>
          topicTotal + topic.subtopics.length,
        0
      ),
    0
  );

  const roadmapStatus = roadmap?.status || "Not created";

  // LOADING

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-3 text-blue-600">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span>Loading subject details...</span>
        </div>
      </div>
    );
  }

  // ERROR

  if (error || !subject) {
    return (
      <div className="space-y-5">
        <Button
          variant="outline"
          onClick={() => router.push("/teacher/subjects")}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to My Subjects
        </Button>

        <Card className="border-red-200 dark:border-red-900">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <AlertCircle className="h-10 w-10 text-red-500" />

            <h2 className="text-lg font-semibold">
              Unable to Load Subject
            </h2>

            <p className="text-sm text-muted-foreground">
              {error || "Subject information is unavailable."}
            </p>

            <Button
              onClick={() => window.location.reload()}
              variant="outline"
            >
              Try Again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      {/* CONFIRMATION DIALOG */}

      <AlertDialog
        open={!!confirmation}
        onOpenChange={(open) => {
          if (!open) setConfirmation(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmationDetails?.title}
            </AlertDialogTitle>

            <AlertDialogDescription>
              {confirmationDetails?.description}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={uploading || saving || publishing}
            >
              Cancel
            </AlertDialogCancel>

            <AlertDialogAction
              variant={
                confirmationDetails?.destructive
                  ? "destructive"
                  : "default"
              }
              disabled={uploading || saving || publishing}
              onClick={(event) => {
                event.preventDefault();
                void executeConfirmation();
              }}
            >
              {uploading || saving || publishing ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}

              {confirmationDetails?.confirmLabel || "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* NAVIGATION */}

      <Button variant="ghost" asChild className="-ml-3">
        <Link href="/teacher/subjects">
          <ArrowLeft className="mr-2 h-4 w-4" />
          My Subjects
        </Link>
      </Button>

      {/* SUBJECT HEADER */}

      <div className="rounded-xl border border-blue-100 bg-gradient-to-r from-blue-50 via-white to-teal-50 p-5 dark:border-blue-900 dark:from-blue-950/40 dark:via-background dark:to-teal-950/30">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="border-0 bg-blue-100 text-blue-700 hover:bg-blue-100 dark:bg-blue-900 dark:text-blue-200">
                {subject.category}
              </Badge>

              <Badge
                className={
                  subject.status === "active"
                    ? "border-0 bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900 dark:text-emerald-200"
                    : "border-0 bg-amber-100 text-amber-700 hover:bg-amber-100 dark:bg-amber-900 dark:text-amber-200"
                }
              >
                {subject.status}
              </Badge>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-blue-950 dark:text-blue-100 sm:text-3xl">
              {subject.name}
            </h1>

            <p className="text-sm text-muted-foreground">
              Subject Code:{" "}
              <span className="font-semibold text-blue-700 dark:text-blue-300">
                {subject.code}
              </span>
            </p>
          </div>

          <div className="hidden rounded-2xl bg-blue-100 p-4 dark:bg-blue-900/60 sm:block">
            <BookOpen className="h-9 w-9 text-blue-600 dark:text-blue-300" />
          </div>
        </div>
      </div>

      {/* NOTIFICATIONS */}

      {message && (
        <div
          role="alert"
          className={`flex items-start gap-3 rounded-lg border p-3 text-sm ${
            messageType === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
              : "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
          }`}
        >
          {messageType === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}

          <span>{message}</span>
        </div>
      )}

      {/* SYLLABUS UPLOAD */}

      <Card className="overflow-hidden border-blue-200/70 shadow-sm dark:border-blue-900/50">
        <CardHeader className="bg-gradient-to-r from-blue-50 to-teal-50 pb-4 dark:from-blue-950/40 dark:to-teal-950/30">
          <CardTitle className="flex items-center gap-2 text-lg text-blue-900 dark:text-blue-200">
            <div className="rounded-lg bg-blue-100 p-2 dark:bg-blue-900">
              <FileText className="h-5 w-5 text-blue-600 dark:text-blue-300" />
            </div>
            Syllabus PDF
          </CardTitle>

          <CardDescription>
            Upload your subject syllabus to prepare the learning roadmap.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 pt-5">
          {roadmap?.syllabusPdf?.originalName && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
              <div className="flex min-w-0 items-center gap-3">
                <div className="rounded-lg bg-emerald-100 p-2 dark:bg-emerald-900">
                  <FileText className="h-5 w-5 text-emerald-600 dark:text-emerald-300" />
                </div>

                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                    {roadmap.syllabusPdf.originalName}
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400">
                    Successfully uploaded
                  </p>
                </div>
              </div>

              <Badge className="shrink-0 border-0 bg-emerald-600 text-white hover:bg-emerald-600">
                Uploaded
              </Badge>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={handleFileChange}
            disabled={uploading}
          />

          <div className="rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/50 p-5 dark:border-blue-900 dark:bg-blue-950/20">
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="rounded-full bg-blue-100 p-4 dark:bg-blue-900">
                <Upload className="h-7 w-7 text-blue-600 dark:text-blue-300" />
              </div>

              <div className="space-y-1">
                <p className="font-semibold">
                  Choose your syllabus PDF
                </p>
                <p className="text-xs text-muted-foreground">
                  PDF format only · Maximum file size 10 MB
                </p>
              </div>

              <Button
                type="button"
                variant="outline"
                className="border-blue-300 bg-white text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300 dark:hover:bg-blue-900"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                <FileText className="mr-2 h-4 w-4" />
                Choose PDF
              </Button>

              {selectedFile && (
                <div className="flex w-full max-w-md items-center gap-2 rounded-lg border border-blue-200 bg-white p-3 text-left dark:border-blue-900 dark:bg-background">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />

                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {selectedFile.name}
                  </span>

                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={uploading}
                    onClick={removeSelectedFile}
                  >
                    Remove
                  </Button>
                </div>
              )}

              <Button
                type="button"
                onClick={() => setConfirmation({ type: "upload" })}
                disabled={!selectedFile || uploading}
                className="w-full max-w-md bg-blue-600 text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
              >
                <Upload className="mr-2 h-4 w-4" />
                Upload PDF
              </Button>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Review extracted modules and topics before publishing. Scanned
            PDFs may require OCR.
          </p>
        </CardContent>
      </Card>

      {/* LEARNING ROADMAP */}

      <Card className="overflow-hidden border-teal-200/70 shadow-sm dark:border-teal-900/50">
        <CardHeader className="flex flex-row items-start justify-between gap-3 bg-gradient-to-r from-teal-50 to-blue-50 dark:from-teal-950/30 dark:to-blue-950/30">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-lg text-teal-900 dark:text-teal-200">
              <BookOpen className="h-5 w-5 text-teal-600 dark:text-teal-300" />
              Learning Roadmap
            </CardTitle>

            <CardDescription>
              Manage your modules, topics and subtopics.
            </CardDescription>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Badge
              className={
                roadmap?.status === "published"
                  ? "border-0 bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900 dark:text-emerald-200"
                  : "border-0 bg-amber-100 text-amber-700 hover:bg-amber-100 dark:bg-amber-900 dark:text-amber-200"
              }
            >
              {roadmap?.status || "Not created"}
            </Badge>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={fetchRoadmap}
              disabled={roadmapLoading}
              title="Refresh roadmap"
            >
              {roadmapLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 pt-5">
          {/* ROADMAP OVERVIEW */}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border bg-background p-3">
              <p className="text-xs text-muted-foreground">
                Total Modules
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight">
                {totalModules}
              </p>
            </div>

            <div className="rounded-lg border bg-background p-3">
              <p className="text-xs text-muted-foreground">
                Total Topics
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight">
                {totalTopics}
              </p>
            </div>

            <div className="rounded-lg border bg-background p-3">
              <p className="text-xs text-muted-foreground">
                Total Subtopics
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight">
                {totalSubtopics}
              </p>
            </div>

            <div className="rounded-lg border bg-background p-3">
              <p className="text-xs text-muted-foreground">
                Roadmap Status
              </p>

              <div className="mt-2">
                <Badge
                  className={
                    roadmapStatus === "published"
                      ? "border-0 bg-emerald-100 text-emerald-700 hover:bg-emerald-100"
                      : "border-0 bg-amber-100 text-amber-700 hover:bg-amber-100"
                  }
                >
                  {roadmapStatus}
                </Badge>
              </div>
            </div>
          </div>

          {/* EMPTY STATE */}

          {modules.length === 0 && !roadmapLoading && (
            <div className="rounded-xl border border-dashed border-teal-200 bg-teal-50/40 px-4 py-10 text-center dark:border-teal-900 dark:bg-teal-950/20">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-teal-100 dark:bg-teal-900">
                <BookOpen className="h-7 w-7 text-teal-600 dark:text-teal-300" />
              </div>

              <h3 className="font-semibold">No modules yet</h3>

              <p className="mt-1 text-sm text-muted-foreground">
                Upload a syllabus PDF or add a module manually.
              </p>
            </div>
          )}

          {/* MODULE LIST */}

          {modules.map((module, moduleIndex) => {
            const expanded = expandedModules.includes(moduleIndex);

            return (
              <div
                key={module._id || moduleIndex}
                className="overflow-hidden rounded-xl border border-blue-100 dark:border-blue-900/60"
              >
                {/* MODULE HEADER */}

                <div className="flex items-center gap-2 bg-blue-50/70 p-3 dark:bg-blue-950/30">
                  <button
                    type="button"
                    onClick={() => toggleModule(moduleIndex)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">
                      {moduleIndex + 1}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-blue-950 dark:text-blue-100">
                        {module.title || `Module ${moduleIndex + 1}`}
                      </p>

                      <p className="text-xs text-muted-foreground">
                        {module.topics.length}{" "}
                        {module.topics.length === 1 ? "topic" : "topics"}
                      </p>
                    </div>

                    {expanded ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-blue-600" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-blue-600" />
                    )}
                  </button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setConfirmation({
                        type: "deleteModule",
                        moduleIndex,
                      })
                    }
                    title="Delete module"
                  >
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </div>

                {/* MODULE CONTENT */}

                {expanded && (
                  <div className="space-y-5 p-4">
                    <div className="grid gap-4">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">
                          Module Title *
                        </label>

                        <Input
                          value={module.title}
                          placeholder="Enter module title"
                          onChange={(event) =>
                            updateModule(
                              moduleIndex,
                              "title",
                              event.target.value
                            )
                          }
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="text-sm font-medium">
                          Description
                        </label>

                        <Textarea
                          value={module.description}
                          placeholder="Optional module description"
                          rows={2}
                          onChange={(event) =>
                            updateModule(
                              moduleIndex,
                              "description",
                              event.target.value
                            )
                          }
                        />
                      </div>
                    </div>

                    {/* TOPICS */}

                    <div className="space-y-3 border-t border-blue-100 pt-4 dark:border-blue-900/60">
                      <div className="flex items-center justify-between gap-3">
                        <h4 className="text-sm font-semibold text-blue-900 dark:text-blue-200">
                          Topics
                        </h4>

                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300 dark:hover:bg-blue-950"
                          onClick={() => addTopic(moduleIndex)}
                        >
                          <Plus className="mr-2 h-4 w-4" />
                          Add Topic
                        </Button>
                      </div>

                      {module.topics.map((topic, topicIndex) => (
                        <div
                          key={topic._id || topicIndex}
                          className="space-y-3 rounded-xl border border-teal-100 bg-teal-50/30 p-3 dark:border-teal-900/60 dark:bg-teal-950/10 sm:p-4"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold">
                                Topic {topicIndex + 1}
                              </span>

                              {topic.isImportant && (
                                <Badge className="border-0 bg-amber-500 text-white hover:bg-amber-500">
                                  <Star className="mr-1 h-3 w-3" />
                                  Important
                                </Badge>
                              )}
                            </div>

                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() =>
                                setConfirmation({
                                  type: "deleteTopic",
                                  moduleIndex,
                                  topicIndex,
                                })
                              }
                              title="Delete topic"
                            >
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </div>

                          <div className="space-y-2">
                            <Input
                              value={topic.title}
                              placeholder="Topic title"
                              onChange={(event) =>
                                updateTopic(
                                  moduleIndex,
                                  topicIndex,
                                  "title",
                                  event.target.value
                                )
                              }
                            />

                            <Textarea
                              value={topic.description}
                              placeholder="Optional topic description"
                              rows={2}
                              onChange={(event) =>
                                updateTopic(
                                  moduleIndex,
                                  topicIndex,
                                  "description",
                                  event.target.value
                                )
                              }
                            />
                          </div>

                          <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                            <input
                              type="checkbox"
                              checked={topic.isImportant}
                              onChange={(event) =>
                                updateTopic(
                                  moduleIndex,
                                  topicIndex,
                                  "isImportant",
                                  event.target.checked
                                )
                              }
                              className="h-4 w-4 accent-amber-500"
                            />

                            <Star className="h-4 w-4 text-amber-500" />
                            Mark as important exam topic
                          </label>

                          {/* SUBTOPICS */}

                          <div className="space-y-3 border-t border-teal-100 pt-3 dark:border-teal-900/60">
                            <div className="flex items-center justify-between gap-3">
                              <h5 className="text-sm font-semibold text-teal-800 dark:text-teal-300">
                                Subtopics
                              </h5>

                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="text-teal-700 hover:bg-teal-100 dark:text-teal-300 dark:hover:bg-teal-950"
                                onClick={() =>
                                  addSubtopic(moduleIndex, topicIndex)
                                }
                              >
                                <Plus className="mr-1 h-3.5 w-3.5" />
                                Add
                              </Button>
                            </div>

                            {topic.subtopics.map(
                              (subtopic, subtopicIndex) => (
                                <div
                                  key={subtopic._id || subtopicIndex}
                                  className="flex items-start gap-2"
                                >
                                  <div className="min-w-0 flex-1 space-y-2">
                                    <Input
                                      value={subtopic.title}
                                      placeholder="Subtopic title"
                                      onChange={(event) =>
                                        updateSubtopic(
                                          moduleIndex,
                                          topicIndex,
                                          subtopicIndex,
                                          "title",
                                          event.target.value
                                        )
                                      }
                                    />

                                    <Input
                                      value={subtopic.description}
                                      placeholder="Optional description"
                                      onChange={(event) =>
                                        updateSubtopic(
                                          moduleIndex,
                                          topicIndex,
                                          subtopicIndex,
                                          "description",
                                          event.target.value
                                        )
                                      }
                                    />
                                  </div>

                                  <Button
                                    type="button"
                                    size="icon"
                                    variant="ghost"
                                    onClick={() =>
                                      setConfirmation({
                                        type: "deleteSubtopic",
                                        moduleIndex,
                                        topicIndex,
                                        subtopicIndex,
                                      })
                                    }
                                    title="Delete subtopic"
                                  >
                                    <Trash2 className="h-4 w-4 text-red-500" />
                                  </Button>
                                </div>
                              )
                            )}

                            {topic.subtopics.length === 0 && (
                              <p className="text-xs text-muted-foreground">
                                No subtopics added.
                              </p>
                            )}
                          </div>
                        </div>
                      ))}

                      {module.topics.length === 0 && (
                        <p className="rounded-lg border border-dashed border-teal-200 p-4 text-center text-sm text-muted-foreground dark:border-teal-900">
                          No topics added yet.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* ADD MODULE */}

          <Button
            type="button"
            variant="outline"
            className="w-full border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300 dark:hover:bg-blue-950"
            onClick={addModule}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Module
          </Button>

          {/* SAVE AND PUBLISH */}

          <div className="flex flex-col gap-2 border-t border-blue-100 pt-4 dark:border-blue-900/60 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300 dark:hover:bg-blue-950"
              onClick={() => setConfirmation({ type: "save" })}
              disabled={saving || publishing || roadmapLoading}
            >
              <Save className="mr-2 h-4 w-4" />
              Save Draft
            </Button>

            <Button
              type="button"
              className="bg-teal-600 text-white hover:bg-teal-700"
              onClick={() => setConfirmation({ type: "publish" })}
              disabled={
                publishing ||
                saving ||
                roadmapLoading ||
                modules.length === 0
              }
            >
              <Send className="mr-2 h-4 w-4" />
              Publish Roadmap
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
