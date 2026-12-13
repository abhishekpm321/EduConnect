
"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import api from "@/services/api";
import { z } from "zod";

import {
  BookOpen,
  Plus,
  Video,
  Trash2,
  Pencil,
  RefreshCw,
  GraduationCap,
  PlayCircle,
  Clock,
  Lock,
  CheckCircle2,
  AlertCircle,
  Layers3,
  Eye,
  Send,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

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
  code: string;
  category?: string;
  status: "active" | "inactive";
}

interface StudyVideo {
  _id: string;
  title: string;
  description?: string;
  videoUrl: string;
  durationSeconds: number;
  requiredWatchPercentage: number;
  expiryHours: number;
  order: number;
}

interface StudyModule {
  _id: string;
  subject: string;
  teacher: string;
  moduleNumber: number;
  title: string;
  description?: string;
  videos: StudyVideo[];
  order: number;
  status: "draft" | "published";
  createdAt?: string;
}

type FieldErrors = Record<string, string>;

type ConfirmAction =
  | { type: "publish"; module: StudyModule }
  | { type: "module"; moduleId: string }
  | { type: "video"; moduleId: string; videoId: string }
  | null;

// ==========================================
// ZOD VALIDATION
// ==========================================

const moduleSchema = z.object({
  moduleNumber: z.coerce
    .number()
    .int("Module number must be a whole number.")
    .min(1, "Module number must be at least 1."),

  title: z.string()
    .trim()
    .min(3, "Title must contain at least 3 characters.")
    .max(100, "Title cannot exceed 100 characters."),

  description: z.string()
    .max(1000, "Description cannot exceed 1000 characters."),
});

const videoSchema = z.object({
  title: z.string()
    .trim()
    .min(3, "Video title must contain at least 3 characters.")
    .max(100, "Video title cannot exceed 100 characters."),

  description: z.string()
    .max(1000, "Description cannot exceed 1000 characters."),

  videoUrl: z.string()
    .trim()
    .url("Enter a valid video URL.")
    .refine((value) => {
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
            "player.vimeo.com",
          ].includes(url.hostname)
        );
      } catch {
        return false;
      }
    }, "Only HTTPS YouTube and Vimeo links are allowed."),

  durationSeconds: z.coerce
    .number()
    .int("Duration must be a whole number.")
    .min(1, "Duration must be at least 1 second."),

  requiredWatchPercentage: z.coerce
    .number()
    .min(1, "Minimum watch percentage is 1%.")
    .max(100, "Maximum watch percentage is 100%."),
});

// ==========================================
// REUSABLE FIELD ERROR
// ==========================================

function FieldError({ message }: { message?: string }) {
  if (!message) return null;

  return (
    <p className="flex items-center gap-1 text-xs text-destructive">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      {message}
    </p>
  );
}

// ==========================================
// REUSABLE DIALOG ERROR
// ==========================================

function DialogError({ message }: { message: string }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <p>{message}</p>
    </div>
  );
}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function TeacherStudyMaterialsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubject, setSelectedSubject] = useState("");

  const [modules, setModules] = useState<StudyModule[]>([]);

  const [loading, setLoading] = useState(true);
  const [modulesLoading, setModulesLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [dialogError, setDialogError] = useState("");

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const [moduleDialogOpen, setModuleDialogOpen] = useState(false);
  const [videoDialogOpen, setVideoDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  const [selectedModule, setSelectedModule] =
    useState<StudyModule | null>(null);

  const [editingModule, setEditingModule] =
    useState<StudyModule | null>(null);

  const [editingVideo, setEditingVideo] =
    useState<StudyVideo | null>(null);

  const [moduleNumber, setModuleNumber] = useState("");
  const [moduleTitle, setModuleTitle] = useState("");
  const [moduleDescription, setModuleDescription] = useState("");

  const [videoTitle, setVideoTitle] = useState("");
  const [videoDescription, setVideoDescription] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [durationSeconds, setDurationSeconds] = useState("");
  const [requiredWatchPercentage, setRequiredWatchPercentage] =
    useState("90");

  // Kept internally for compatibility with the existing backend.
  // Teachers no longer see or edit this setting.
  const [expiryHours, setExpiryHours] = useState("48");

  const [confirmAction, setConfirmAction] =
    useState<ConfirmAction>(null);

  // ==========================================
  // HELPERS
  // ==========================================

  const getErrorMessage = (error: unknown, fallback: string) => {
    if (axios.isAxiosError(error)) {
      return error.response?.data?.message || fallback;
    }

    return fallback;
  };

  const clearMessages = () => {
    setError("");
    setSuccess("");
    setDialogError("");
  };

  const clearFieldError = (field: string) => {
    setFieldErrors((current) => {
      const updated = { ...current };
      delete updated[field];
      return updated;
    });

    setDialogError("");
  };

  const setValidationErrors = (issues: z.ZodIssue[]) => {
    const errors: FieldErrors = {};

    issues.forEach((issue) => {
      const field = String(issue.path[0] || "form");

      if (!errors[field]) {
        errors[field] = issue.message;
      }
    });

    setFieldErrors(errors);
    setDialogError(
      "Please correct the highlighted fields before submitting."
    );
  };

  const validateModule = () => {
    const result = moduleSchema.safeParse({
      moduleNumber,
      title: moduleTitle,
      description: moduleDescription,
    });

    if (!result.success) {
      setValidationErrors(result.error.issues);
      return null;
    }

    setFieldErrors({});
    setDialogError("");

    return result.data;
  };

  const validateVideo = () => {
    const result = videoSchema.safeParse({
      title: videoTitle,
      description: videoDescription,
      videoUrl,
      durationSeconds,
      requiredWatchPercentage,
    });

    if (!result.success) {
      setValidationErrors(result.error.issues);
      return null;
    }

    setFieldErrors({});
    setDialogError("");

    return {
      ...result.data,
      // Preserve an existing video's setting when editing.
      // New videos receive the existing default of 48 hours.
      expiryHours: editingVideo
        ? editingVideo.expiryHours
        : Number(expiryHours),
    };
  };

  // ==========================================
  // FETCH SUBJECTS
  // ==========================================

  const fetchSubjects = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/teacher/subjects");

      const subjectList: Subject[] = response.data.subjects || [];

      setSubjects(subjectList);

      if (subjectList.length > 0) {
        setSelectedSubject((current) => {
          if (current && subjectList.some((s) => s._id === current)) {
            return current;
          }

          return subjectList[0]._id;
        });
      } else {
        setSelectedSubject("");
        setModules([]);
      }
    } catch (error: unknown) {
      setError(
        getErrorMessage(error, "Failed to load assigned subjects.")
      );
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // FETCH MODULES
  // ==========================================

  const fetchModules = async (subjectId = selectedSubject) => {
    if (!subjectId) {
      setModules([]);
      return;
    }

    try {
      setModulesLoading(true);
      setError("");

      const response = await api.get(
        `/study-materials/teacher/subjects/${subjectId}/modules`
      );

      setModules(response.data.modules || []);
    } catch (error: unknown) {
      setError(
        getErrorMessage(error, "Failed to load study modules.")
      );
    } finally {
      setModulesLoading(false);
    }
  };

  useEffect(() => {
    fetchSubjects();
  }, []);

  useEffect(() => {
    if (selectedSubject) {
      fetchModules(selectedSubject);
    }
  }, [selectedSubject]);

  // ==========================================
  // RESET FORMS
  // ==========================================

  const resetModuleForm = () => {
    setModuleNumber("");
    setModuleTitle("");
    setModuleDescription("");
    setEditingModule(null);
    setFieldErrors({});
    setDialogError("");
  };

  const resetVideoForm = () => {
    setVideoTitle("");
    setVideoDescription("");
    setVideoUrl("");
    setDurationSeconds("");
    setRequiredWatchPercentage("90");
    setExpiryHours("48");
    setSelectedModule(null);
    setEditingVideo(null);
    setFieldErrors({});
    setDialogError("");
  };

  // ==========================================
  // CREATE MODULE
  // ==========================================

  const handleCreateModule = async () => {
    clearMessages();

    const validation = validateModule();

    if (!validation) return;

    if (!selectedSubject) {
      setDialogError("Please select a subject.");
      return;
    }

    try {
      setSaving(true);

      await api.post(
        `/study-materials/teacher/subjects/${selectedSubject}/modules`,
        validation
      );

      setSuccess("Study module created successfully.");
      setModuleDialogOpen(false);
      resetModuleForm();

      await fetchModules();
    } catch (error: unknown) {
      setDialogError(
        getErrorMessage(error, "Failed to create study module.")
      );
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // EDIT MODULE
  // ==========================================

  const openEditModule = (module: StudyModule) => {
    clearMessages();
    setFieldErrors({});
    setDialogError("");

    setEditingModule(module);
    setModuleNumber(String(module.moduleNumber));
    setModuleTitle(module.title);
    setModuleDescription(module.description || "");

    setEditDialogOpen(true);
  };

  const handleUpdateModule = async () => {
    if (!editingModule || !selectedSubject) return;

    clearMessages();

    const validation = validateModule();

    if (!validation) return;

    try {
      setSaving(true);

      await api.put(
        `/study-materials/teacher/subjects/${selectedSubject}/modules/${editingModule._id}`,
        validation
      );

      setSuccess("Study module updated successfully.");
      setEditDialogOpen(false);
      resetModuleForm();

      await fetchModules();
    } catch (error: unknown) {
      setDialogError(
        getErrorMessage(error, "Failed to update study module.")
      );
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // ADD VIDEO
  // ==========================================

  const handleAddVideo = async () => {
    if (!selectedModule || !selectedSubject) return;

    clearMessages();

    const validation = validateVideo();

    if (!validation) return;

    try {
      setSaving(true);

      await api.post(
        `/study-materials/teacher/subjects/${selectedSubject}/modules/${selectedModule._id}/videos`,
        validation
      );

      setSuccess("Video added successfully.");
      setVideoDialogOpen(false);
      resetVideoForm();

      await fetchModules();
    } catch (error: unknown) {
      setDialogError(
        getErrorMessage(error, "Failed to add video.")
      );
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // OPEN EDIT VIDEO
  // ==========================================

  const openEditVideo = (
    module: StudyModule,
    video: StudyVideo
  ) => {
    clearMessages();
    setFieldErrors({});
    setDialogError("");

    setSelectedModule(module);
    setEditingVideo(video);

    setVideoTitle(video.title);
    setVideoDescription(video.description || "");
    setVideoUrl(video.videoUrl);
    setDurationSeconds(String(video.durationSeconds));
    setRequiredWatchPercentage(
      String(video.requiredWatchPercentage)
    );

    // Preserve the existing value without displaying an expiry field.
    setExpiryHours(String(video.expiryHours || 48));

    setVideoDialogOpen(true);
  };

  // ==========================================
  // UPDATE VIDEO
  // ==========================================

  const handleUpdateVideo = async () => {
    if (!selectedModule || !editingVideo || !selectedSubject) {
      return;
    }

    clearMessages();

    const validation = validateVideo();

    if (!validation) return;

    try {
      setSaving(true);

      await api.put(
        `/study-materials/teacher/subjects/${selectedSubject}/modules/${selectedModule._id}/videos/${editingVideo._id}`,
        validation
      );

      setSuccess("Video updated successfully.");
      setVideoDialogOpen(false);
      resetVideoForm();

      await fetchModules();
    } catch (error: unknown) {
      setDialogError(
        getErrorMessage(error, "Failed to update video.")
      );
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // SAVE VIDEO
  // ==========================================

  const handleSaveVideo = async () => {
    if (editingVideo) {
      await handleUpdateVideo();
    } else {
      await handleAddVideo();
    }
  };

  // ==========================================
  // PUBLISH MODULE
  // ==========================================

  const handlePublishModule = async (module: StudyModule) => {
    if (!selectedSubject) {
      setError("Please select a subject.");
      return;
    }

    if (!module.videos || module.videos.length === 0) {
      setError("Add at least one video before publishing.");
      setConfirmAction(null);
      return;
    }

    try {
      setSaving(true);
      clearMessages();

      await api.patch(
        `/study-materials/teacher/subjects/${selectedSubject}/modules/${module._id}/publish`
      );

      setSuccess("Module published successfully.");
      setConfirmAction(null);

      await fetchModules();
    } catch (error: unknown) {
      setError(
        getErrorMessage(error, "Failed to publish module.")
      );
      setConfirmAction(null);
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // DELETE MODULE / VIDEO
  // ==========================================

  const handleDelete = async () => {
    if (!confirmAction || !selectedSubject) return;

    if (confirmAction.type === "publish") {
      return;
    }

    clearMessages();

    try {
      setSaving(true);

      if (confirmAction.type === "module") {
        await api.delete(
          `/study-materials/teacher/subjects/${selectedSubject}/modules/${confirmAction.moduleId}`
        );

        setSuccess("Study module deleted successfully.");
      } else {
        await api.delete(
          `/study-materials/teacher/subjects/${selectedSubject}/modules/${confirmAction.moduleId}/videos/${confirmAction.videoId}`
        );

        setSuccess("Video deleted successfully.");
      }

      setConfirmAction(null);
      await fetchModules();
    } catch (error: unknown) {
      setError(
        getErrorMessage(error, "Failed to delete the selected item.")
      );
      setConfirmAction(null);
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // OPEN ADD VIDEO
  // ==========================================

  const openAddVideo = (module: StudyModule) => {
    clearMessages();
    resetVideoForm();
    setSelectedModule(module);
    setVideoDialogOpen(true);
  };

  // ==========================================
  // FORMAT DURATION
  // ==========================================

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }

    if (minutes > 0) {
      return `${minutes}m ${remainingSeconds}s`;
    }

    return `${remainingSeconds}s`;
  };

  // ==========================================
  // LOADING SCREEN
  // ==========================================

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 animate-pulse rounded bg-muted" />
        <div className="h-28 animate-pulse rounded-xl bg-muted" />
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  // ==========================================
  // MAIN UI
  // ==========================================

  return (
    <div className="space-y-8">

      {/* HEADER */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <GraduationCap className="h-4 w-4" />
            Teacher Workspace
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight">
            Study Materials
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Organize subject modules and manage learning videos for students.
          </p>
        </div>

        <Button
          onClick={() => {
            clearMessages();
            resetModuleForm();
            setModuleDialogOpen(true);
          }}
          disabled={!selectedSubject}
        >
          <Plus className="mr-2 h-4 w-4" />
          Create Module
        </Button>
      </div>

      {/* PAGE SUCCESS AND ERROR MESSAGES */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>

          <button
            className="ml-auto"
            onClick={() => setError("")}
            aria-label="Close error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-lg border border-green-500/30 bg-green-500/5 p-4 text-sm text-green-700 dark:text-green-400"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{success}</p>

          <button
            className="ml-auto"
            onClick={() => setSuccess("")}
            aria-label="Close success"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* OVERVIEW CARDS */}

      <div className="grid gap-4 sm:grid-cols-3">

        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600 dark:bg-blue-950">
              <Layers3 className="h-6 w-6" />
            </div>

            <div>
              <p className="text-sm text-muted-foreground">
                Total Modules
              </p>
              <p className="text-2xl font-bold">{modules.length}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="rounded-xl bg-violet-50 p-3 text-violet-600 dark:bg-violet-950">
              <Video className="h-6 w-6" />
            </div>

            <div>
              <p className="text-sm text-muted-foreground">
                Total Videos
              </p>
              <p className="text-2xl font-bold">
                {modules.reduce(
                  (total, module) => total + module.videos.length,
                  0
                )}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="rounded-xl bg-green-50 p-3 text-green-600 dark:bg-green-950">
              <CheckCircle2 className="h-6 w-6" />
            </div>

            <div>
              <p className="text-sm text-muted-foreground">
                Published Modules
              </p>
              <p className="text-2xl font-bold">
                {modules.filter(
                  (module) => module.status === "published"
                ).length}
              </p>
            </div>
          </CardContent>
        </Card>

      </div>

      {/* SUBJECT SELECTION */}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-5 w-5" />
            Select Subject
          </CardTitle>

          <CardDescription>
            Choose an assigned subject to manage its study modules.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {subjects.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No subjects have been assigned to you yet.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {subjects.map((subject) => (
                <Button
                  key={subject._id}
                  variant={
                    selectedSubject === subject._id
                      ? "default"
                      : "outline"
                  }
                  onClick={() => {
                    clearMessages();
                    setSelectedSubject(subject._id);
                  }}
                >
                  <BookOpen className="mr-2 h-4 w-4" />
                  {subject.name}

                  <span className="ml-2 text-xs opacity-70">
                    {subject.code}
                  </span>
                </Button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* MODULES SECTION */}

      <section className="space-y-5">

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold">
              Learning Modules
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              Add videos, configure watch requirements, and publish modules.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchModules()}
            disabled={modulesLoading || !selectedSubject}
          >
            <RefreshCw
              className={`mr-2 h-4 w-4 ${
                modulesLoading ? "animate-spin" : ""
              }`}
            />
            Refresh
          </Button>
        </div>

        {modulesLoading ? (
          <Card>
            <CardContent className="p-10 text-center text-sm text-muted-foreground">
              Loading study modules...
            </CardContent>
          </Card>
        ) : modules.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center px-5 py-14 text-center">
              <div className="mb-4 rounded-full bg-muted p-4">
                <BookOpen className="h-8 w-8 text-muted-foreground" />
              </div>

              <h3 className="font-semibold">
                No study modules yet
              </h3>

              <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                Create your first module and add learning videos for your students.
              </p>

              {selectedSubject && (
                <Button
                  className="mt-5"
                  onClick={() => {
                    clearMessages();
                    resetModuleForm();
                    setModuleDialogOpen(true);
                  }}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Create First Module
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-5">

            {modules
              .slice()
              .sort((a, b) => a.moduleNumber - b.moduleNumber)
              .map((module) => (
                <Card key={module._id} className="overflow-hidden">

                  {/* MODULE HEADER */}

                  <CardHeader className="border-b bg-muted/20">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">

                      <div className="flex min-w-0 gap-3">

                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                          <BookOpen className="h-6 w-6" />
                        </div>

                        <div className="min-w-0">

                          <div className="flex flex-wrap items-center gap-2">

                            <CardTitle className="text-base">
                              Module {module.moduleNumber}: {module.title}
                            </CardTitle>

                            <Badge
                              variant={
                                module.status === "published"
                                  ? "default"
                                  : "secondary"
                              }
                            >
                              {module.status === "published"
                                ? "Published"
                                : "Draft"}
                            </Badge>

                          </div>

                          <CardDescription className="mt-1">
                            {module.description || "No module description."}
                          </CardDescription>

                          <p className="mt-2 text-xs text-muted-foreground">
                            {module.videos.length} video(s)
                          </p>

                        </div>
                      </div>

                      {/* MODULE ACTIONS */}

                      <div className="flex flex-wrap gap-2">

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openAddVideo(module)}
                        >
                          <Plus className="mr-1 h-4 w-4" />
                          Add Video
                        </Button>

                        <Button
                          size="icon"
                          variant="outline"
                          onClick={() => openEditModule(module)}
                          aria-label="Edit module"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>

                        <Button
                          size="icon"
                          variant="outline"
                          className="text-destructive hover:text-destructive"
                          onClick={() => {
                            clearMessages();
                            setConfirmAction({
                              type: "module",
                              moduleId: module._id,
                            });
                          }}
                          aria-label="Delete module"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>

                      </div>
                    </div>
                  </CardHeader>

                  {/* MODULE CONTENT */}

                  <CardContent className="space-y-4 p-5">

                    {module.videos.length === 0 ? (
                      <div className="rounded-lg border border-dashed p-6 text-center">
                        <Video className="mx-auto h-8 w-8 text-muted-foreground" />

                        <p className="mt-2 text-sm font-medium">
                          No videos added
                        </p>

                        <p className="mt-1 text-xs text-muted-foreground">
                          Add at least one video before publishing this module.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">

                        {module.videos.map((video, index) => (
                          <div
                            key={video._id}
                            className="flex flex-col justify-between gap-3 rounded-lg border p-4 sm:flex-row sm:items-center"
                          >

                            <div className="flex min-w-0 items-start gap-3">

                              <div className="rounded-lg bg-muted p-2">
                                <PlayCircle className="h-5 w-5 text-primary" />
                              </div>

                              <div className="min-w-0">

                                <p className="font-medium">
                                  {index + 1}. {video.title}
                                </p>

                                <p className="mt-1 text-sm text-muted-foreground">
                                  {video.description || "No description"}
                                </p>

                                <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">

                                  <span className="flex items-center gap-1">
                                    <Clock className="h-3.5 w-3.5" />
                                    {formatDuration(video.durationSeconds)}
                                  </span>

                                  <span>
                                    Watch required: {video.requiredWatchPercentage}%
                                  </span>

                                </div>

                                <a
                                  href={video.videoUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  Open video link
                                </a>

                              </div>
                            </div>

                            {/* VIDEO ACTIONS */}

                            <div className="flex shrink-0 items-center gap-2">

                              <Button
                                size="icon"
                                variant="outline"
                                onClick={() => openEditVideo(module, video)}
                                aria-label="Edit video"
                                title="Edit video"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>

                              <Button
                                size="icon"
                                variant="ghost"
                                className="text-destructive hover:text-destructive"
                                onClick={() => {
                                  clearMessages();
                                  setConfirmAction({
                                    type: "video",
                                    moduleId: module._id,
                                    videoId: video._id,
                                  });
                                }}
                                aria-label="Delete video"
                                title="Delete video"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>

                            </div>

                          </div>
                        ))}

                      </div>
                    )}

                    {/* PUBLISH STATUS */}

                    <div className="flex flex-col justify-between gap-3 border-t pt-4 sm:flex-row sm:items-center">

                      <div className="flex items-center gap-2 text-xs text-muted-foreground">

                        {module.status === "published" ? (
                          <>
                            <CheckCircle2 className="h-4 w-4 text-green-600" />
                            Visible to enrolled students
                          </>
                        ) : (
                          <>
                            <Lock className="h-4 w-4" />
                            Draft — not visible to students
                          </>
                        )}

                      </div>

                      {module.status === "draft" && (
                        <Button
                          size="sm"
                          onClick={() => {
                            clearMessages();
                            setConfirmAction({
                              type: "publish",
                              module,
                            });
                          }}
                          disabled={saving || module.videos.length === 0}
                        >
                          <Send className="mr-2 h-4 w-4" />
                          Publish Module
                        </Button>
                      )}

                    </div>

                  </CardContent>
                </Card>
              ))}

          </div>
        )}

      </section>

      {/* ======================================
          CREATE MODULE DIALOG
      ====================================== */}

      <Dialog
        open={moduleDialogOpen}
        onOpenChange={(open) => {
          if (saving) return;

          setModuleDialogOpen(open);

          if (!open) {
            resetModuleForm();
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">

          <DialogHeader>
            <DialogTitle>Create Study Module</DialogTitle>

            <DialogDescription>
              Create a module for the selected subject. You can add videos after creating it.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">

            <DialogError message={dialogError} />

            <div className="space-y-2">
              <Label>
                Module Number <span className="text-destructive">*</span>
              </Label>

              <Input
                type="number"
                min="1"
                placeholder="Example: 1"
                value={moduleNumber}
                aria-invalid={!!fieldErrors.moduleNumber}
                className={
                  fieldErrors.moduleNumber
                    ? "border-destructive focus-visible:ring-destructive"
                    : ""
                }
                onChange={(e) => {
                  setModuleNumber(e.target.value);
                  clearFieldError("moduleNumber");
                }}
              />

              <FieldError message={fieldErrors.moduleNumber} />
            </div>

            <div className="space-y-2">
              <Label>
                Module Title <span className="text-destructive">*</span>
              </Label>

              <Input
                placeholder="Enter module title"
                value={moduleTitle}
                aria-invalid={!!fieldErrors.title}
                className={
                  fieldErrors.title
                    ? "border-destructive focus-visible:ring-destructive"
                    : ""
                }
                onChange={(e) => {
                  setModuleTitle(e.target.value);
                  clearFieldError("title");
                }}
              />

              <FieldError message={fieldErrors.title} />
            </div>

            <div className="space-y-2">
              <Label>Description</Label>

              <Textarea
                placeholder="Describe what students will learn..."
                value={moduleDescription}
                aria-invalid={!!fieldErrors.description}
                className={
                  fieldErrors.description
                    ? "border-destructive focus-visible:ring-destructive"
                    : ""
                }
                onChange={(e) => {
                  setModuleDescription(e.target.value);
                  clearFieldError("description");
                }}
                rows={3}
              />

              <FieldError message={fieldErrors.description} />
            </div>

          </div>

          <DialogFooter>

            <Button
              variant="outline"
              onClick={() => {
                setModuleDialogOpen(false);
                resetModuleForm();
              }}
              disabled={saving}
            >
              Cancel
            </Button>

            <Button onClick={handleCreateModule} disabled={saving}>
              {saving ? "Creating..." : "Create Module"}
            </Button>

          </DialogFooter>

        </DialogContent>
      </Dialog>

      {/* ======================================
          EDIT MODULE DIALOG
      ====================================== */}

      <Dialog
        open={editDialogOpen}
        onOpenChange={(open) => {
          if (saving) return;

          setEditDialogOpen(open);

          if (!open) {
            resetModuleForm();
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">

          <DialogHeader>
            <DialogTitle>Edit Study Module</DialogTitle>

            <DialogDescription>
              Update the module number, title, or description.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">

            <DialogError message={dialogError} />

            <div className="space-y-2">
              <Label>
                Module Number <span className="text-destructive">*</span>
              </Label>

              <Input
                type="number"
                min="1"
                value={moduleNumber}
                aria-invalid={!!fieldErrors.moduleNumber}
                className={
                  fieldErrors.moduleNumber
                    ? "border-destructive focus-visible:ring-destructive"
                    : ""
                }
                onChange={(e) => {
                  setModuleNumber(e.target.value);
                  clearFieldError("moduleNumber");
                }}
              />

              <FieldError message={fieldErrors.moduleNumber} />
            </div>

            <div className="space-y-2">
              <Label>
                Module Title <span className="text-destructive">*</span>
              </Label>

              <Input
                value={moduleTitle}
                aria-invalid={!!fieldErrors.title}
                className={
                  fieldErrors.title
                    ? "border-destructive focus-visible:ring-destructive"
                    : ""
                }
                onChange={(e) => {
                  setModuleTitle(e.target.value);
                  clearFieldError("title");
                }}
              />

              <FieldError message={fieldErrors.title} />
            </div>

            <div className="space-y-2">
              <Label>Description</Label>

              <Textarea
                value={moduleDescription}
                aria-invalid={!!fieldErrors.description}
                className={
                  fieldErrors.description
                    ? "border-destructive focus-visible:ring-destructive"
                    : ""
                }
                onChange={(e) => {
                  setModuleDescription(e.target.value);
                  clearFieldError("description");
                }}
                rows={3}
              />

              <FieldError message={fieldErrors.description} />
            </div>

          </div>

          <DialogFooter>

            <Button
              variant="outline"
              onClick={() => {
                setEditDialogOpen(false);
                resetModuleForm();
              }}
              disabled={saving}
            >
              Cancel
            </Button>

            <Button onClick={handleUpdateModule} disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </Button>

          </DialogFooter>

        </DialogContent>
      </Dialog>

      {/* ======================================
          ADD / EDIT VIDEO DIALOG
      ====================================== */}

      <Dialog
        open={videoDialogOpen}
        onOpenChange={(open) => {
          if (saving) return;

          setVideoDialogOpen(open);

          if (!open) {
            resetVideoForm();
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">

          <DialogHeader>
            <DialogTitle>
              {editingVideo ? "Edit Learning Video" : "Add Learning Video"}
            </DialogTitle>

            <DialogDescription>
              {selectedModule
                ? `${editingVideo ? "Update" : "Add"} a video ${editingVideo ? "in" : "to"} Module ${selectedModule.moduleNumber}: ${selectedModule.title}`
                : "Add a learning video to this module."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">

            <DialogError message={dialogError} />

            <div className="space-y-2">
              <Label>
                Video Title <span className="text-destructive">*</span>
              </Label>

              <Input
                placeholder="Enter video title"
                value={videoTitle}
                aria-invalid={!!fieldErrors.title}
                className={
                  fieldErrors.title
                    ? "border-destructive focus-visible:ring-destructive"
                    : ""
                }
                onChange={(e) => {
                  setVideoTitle(e.target.value);
                  clearFieldError("title");
                }}
              />

              <FieldError message={fieldErrors.title} />
            </div>

            <div className="space-y-2">
              <Label>Video Description</Label>

              <Textarea
                placeholder="Describe this video..."
                value={videoDescription}
                aria-invalid={!!fieldErrors.description}
                className={
                  fieldErrors.description
                    ? "border-destructive focus-visible:ring-destructive"
                    : ""
                }
                onChange={(e) => {
                  setVideoDescription(e.target.value);
                  clearFieldError("description");
                }}
                rows={2}
              />

              <FieldError message={fieldErrors.description} />
            </div>

            <div className="space-y-2">
              <Label>
                YouTube / Vimeo URL <span className="text-destructive">*</span>
              </Label>

              <Input
                type="url"
                placeholder="https://www.youtube.com/watch?v=..."
                value={videoUrl}
                aria-invalid={!!fieldErrors.videoUrl}
                className={
                  fieldErrors.videoUrl
                    ? "border-destructive focus-visible:ring-destructive"
                    : ""
                }
                onChange={(e) => {
                  setVideoUrl(e.target.value);
                  clearFieldError("videoUrl");
                }}
              />

              <p className="text-xs text-muted-foreground">
                Only HTTPS YouTube and Vimeo links are supported.
              </p>

              <FieldError message={fieldErrors.videoUrl} />
            </div>

            <div className="space-y-2">
              <Label>
                Video Duration (seconds) <span className="text-destructive">*</span>
              </Label>

              <Input
                type="number"
                min="1"
                placeholder="Example: 600"
                value={durationSeconds}
                aria-invalid={!!fieldErrors.durationSeconds}
                className={
                  fieldErrors.durationSeconds
                    ? "border-destructive focus-visible:ring-destructive"
                    : ""
                }
                onChange={(e) => {
                  setDurationSeconds(e.target.value);
                  clearFieldError("durationSeconds");
                }}
              />

              <p className="text-xs text-muted-foreground">
                Example: 600 seconds = 10 minutes.
              </p>

              <FieldError message={fieldErrors.durationSeconds} />
            </div>

            <div className="space-y-2">
              <Label>
                Required Watch (%) <span className="text-destructive">*</span>
              </Label>

              <Input
                type="number"
                min="1"
                max="100"
                value={requiredWatchPercentage}
                aria-invalid={!!fieldErrors.requiredWatchPercentage}
                className={
                  fieldErrors.requiredWatchPercentage
                    ? "border-destructive focus-visible:ring-destructive"
                    : ""
                }
                onChange={(e) => {
                  setRequiredWatchPercentage(e.target.value);
                  clearFieldError("requiredWatchPercentage");
                }}
              />

              <p className="text-xs text-muted-foreground">
                Default: 90%
              </p>

              <FieldError message={fieldErrors.requiredWatchPercentage} />
            </div>

            {editingVideo && (
              <div className="rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
                Editing this video updates its details without deleting its
                existing student progress records.
              </div>
            )}

          </div>

          <DialogFooter>

            <Button
              variant="outline"
              onClick={() => {
                setVideoDialogOpen(false);
                resetVideoForm();
              }}
              disabled={saving}
            >
              Cancel
            </Button>

            <Button onClick={handleSaveVideo} disabled={saving}>
              {saving
                ? editingVideo
                  ? "Saving..."
                  : "Adding..."
                : editingVideo
                  ? "Save Changes"
                  : "Add Video"}
            </Button>

          </DialogFooter>

        </DialogContent>
      </Dialog>

      {/* ======================================
          PUBLISH CONFIRMATION ALERT DIALOG
      ====================================== */}

      <AlertDialog
        open={confirmAction?.type === "publish"}
        onOpenChange={(open) => {
          if (!open && !saving) {
            setConfirmAction(null);
          }
        }}
      >
        <AlertDialogContent>

          <AlertDialogHeader>
            <AlertDialogTitle>
              Publish this module?
            </AlertDialogTitle>

            <AlertDialogDescription>
              {confirmAction?.type === "publish" && (
                <>
                  You are about to publish Module{" "}
                  {confirmAction.module.moduleNumber}:{" "}
                  <strong>{confirmAction.module.title}</strong>.

                  <br /><br />

                  Students with approved enrollment in this subject
                  will be able to access this module according to
                  the module unlocking rules.

                  <br /><br />

                  Please make sure all videos and their links are correct
                  before publishing.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>

            <AlertDialogCancel disabled={saving}>
              Cancel
            </AlertDialogCancel>

            <AlertDialogAction
              disabled={saving}
              onClick={(event) => {
                event.preventDefault();

                if (confirmAction?.type === "publish") {
                  handlePublishModule(confirmAction.module);
                }
              }}
            >
              {saving ? "Publishing..." : "Yes, Publish Module"}
            </AlertDialogAction>

          </AlertDialogFooter>

        </AlertDialogContent>
      </AlertDialog>

      {/* ======================================
          DELETE CONFIRMATION ALERT DIALOG
      ====================================== */}

      <AlertDialog
        open={
          confirmAction?.type === "module" ||
          confirmAction?.type === "video"
        }
        onOpenChange={(open) => {
          if (!open && !saving) {
            setConfirmAction(null);
          }
        }}
      >
        <AlertDialogContent>

          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.type === "module"
                ? "Delete this module?"
                : "Delete this video?"}
            </AlertDialogTitle>

            <AlertDialogDescription>
              {confirmAction?.type === "module"
                ? "This will permanently delete the module, its videos, and their saved student progress. This action cannot be undone."
                : "This will permanently delete this video and its saved student progress. This action cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>

            <AlertDialogCancel disabled={saving}>
              Cancel
            </AlertDialogCancel>

            <AlertDialogAction
              disabled={saving}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                handleDelete();
              }}
            >
              {saving ? "Deleting..." : "Yes, Delete"}
            </AlertDialogAction>

          </AlertDialogFooter>

        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
}
