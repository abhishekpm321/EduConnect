
"use client";

import { useEffect, useMemo, useState } from "react";
import api from "@/services/api";
import VideoPlayer from "./VideoPlayer";

import {
  BookOpen,
  GraduationCap,
  FileText,
  PlayCircle,
  CheckCircle2,
  Lock,
  Search,
  Download,
  Eye,
  ChevronRight,
  Library,
  RefreshCw,
  AlertCircle,
  Video,
} from "lucide-react";

type Subject = {
  _id: string;
  name: string;
  code: string;
  category?: string;
  teacher?: {
    name: string;
    email?: string;
  };
};

type Enrollment = {
  _id: string;
  status: string;
  subject: Subject;
};

type Note = {
  _id: string;
  title: string;
  description?: string;
  subject: Subject;
  fileUrl: string;
  fileName: string;
  fileType: string;
  createdAt: string;
};

type Video = {
  _id: string;
  title: string;
  description?: string;
  durationSeconds: number;
  requiredWatchPercentage: number;
  expiryHours: number;
  order: number;
  videoUrl?: string | null;
  isCompleted: boolean;
  isExpired: boolean;
  watchedSeconds: number;
  completionPercentage: number;
  startedAt?: string;
  expiresAt?: string;
};

type Module = {
  _id: string;
  moduleNumber: number;
  title: string;
  description?: string;
  isUnlocked: boolean;
  isLocked: boolean;
  isCompleted: boolean;
  videos: Video[];
};

type ActiveVideo = {
  moduleId: string;
  videoId: string;
  title: string;
  videoUrl: string;
  durationSeconds: number;
  requiredWatchPercentage: number;
  expiresAt?: string;
};

type Tab = "courses" | "videos" | "notes";

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${minutes}m ${remainingSeconds}s`;
}

export default function StudentMaterialsPage() {
  const [tab, setTab] = useState<Tab>("courses");

  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [selectedSubject, setSelectedSubject] = useState("");

  const [notes, setNotes] = useState<Note[]>([]);
  const [modules, setModules] = useState<Module[]>([]);

  const [activeVideo, setActiveVideo] = useState<ActiveVideo | null>(null);

  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [contentLoading, setContentLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const approvedEnrollments = useMemo(
    () =>
      enrollments.filter(
        (enrollment) =>
          enrollment.status === "approved" && enrollment.subject
      ),
    [enrollments]
  );

  const selectedEnrollment = approvedEnrollments.find(
    (enrollment) => enrollment.subject._id === selectedSubject
  );

  const selectedSubjectDetails = selectedEnrollment?.subject;

  const filteredNotes = notes.filter((note) =>
    `${note.title} ${note.description || ""} ${note.fileName}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  // Exclude expired videos from student statistics.
  const totalVideos = modules.reduce(
    (total, module) =>
      total + module.videos.filter((video) => !video.isExpired).length,
    0
  );

  const completedVideos = modules.reduce(
    (total, module) =>
      total +
      module.videos.filter(
        (video) => !video.isExpired && video.isCompleted
      ).length,
    0
  );

  const overallProgress =
    totalVideos > 0
      ? Math.round((completedVideos / totalVideos) * 100)
      : 0;

  async function loadEnrollments() {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/student/enrollments");

      const data: Enrollment[] = response.data.enrollments || [];

      setEnrollments(data);

      const approved = data.filter(
        (item) => item.status === "approved" && item.subject
      );

      if (approved.length > 0) {
        setSelectedSubject((current) =>
          current &&
          approved.some((item) => item.subject._id === current)
            ? current
            : approved[0].subject._id
        );
      } else {
        setSelectedSubject("");
      }
    } catch (err) {
      console.error(err);
      setError("Unable to load your enrolled subjects.");
    } finally {
      setLoading(false);
    }
  }

  async function loadNotes(subjectId: string) {
    try {
      const response = await api.get("/student/notes", {
        params: { subjectId },
      });

      setNotes(response.data.notes || []);
    } catch (err) {
      console.error(err);
      setNotes([]);
      setError("Unable to load study documents.");
    }
  }

  async function loadModules(subjectId: string) {
    try {
      const response = await api.get(
        `/study-materials/student/subjects/${subjectId}/modules`
      );

      setModules(response.data.modules || []);
    } catch (err) {
      console.error(err);
      setModules([]);
      setError("Unable to load video modules.");
    }
  }

  useEffect(() => {
    loadEnrollments();
  }, []);

  useEffect(() => {
    if (!selectedSubject) {
      setNotes([]);
      setModules([]);
      return;
    }

    setContentLoading(true);
    setError("");
    setActiveVideo(null);

    Promise.all([
      loadNotes(selectedSubject),
      loadModules(selectedSubject),
    ]).finally(() => setContentLoading(false));
  }, [selectedSubject]);

  async function openVideo(module: Module, video: Video) {
    try {
      setError("");
      setMessage("");

      if (module.isLocked) {
        setError("Complete the previous module to unlock this one.");
        return;
      }

      if (video.isExpired) {
        setError("This video has expired. Please contact your teacher.");
        return;
      }

      const response = await api.post(
        `/study-materials/student/subjects/${selectedSubject}/modules/${module._id}/videos/${video._id}/open`
      );

      const data = response.data;

      setActiveVideo({
        moduleId: module._id,
        videoId: video._id,
        title: data.video.title,
        videoUrl: data.video.videoUrl,
        durationSeconds: data.video.durationSeconds,
        requiredWatchPercentage: data.video.requiredWatchPercentage,
        expiresAt: data.progress.expiresAt,
      });
    } catch (err: any) {
      console.error(err);
      setError(
        err.response?.data?.message || "Unable to open this video."
      );
    }
  }

  async function downloadNote(note: Note) {
    try {
      const filename = note.fileUrl.split("/").pop();

      if (!filename) return;

      const response = await api.get(
        `/student/notes/file/${encodeURIComponent(filename)}?download=true`,
        { responseType: "blob" }
      );

      const blobUrl = window.URL.createObjectURL(response.data);
      const link = document.createElement("a");

      link.href = blobUrl;
      link.download = note.fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error(err);
      setError("Unable to download this document.");
    }
  }

  async function viewNote(note: Note) {
    try {
      const filename = note.fileUrl.split("/").pop();

      if (!filename) return;

      const response = await api.get(
        `/student/notes/file/${encodeURIComponent(filename)}`,
        { responseType: "blob" }
      );

      const blobUrl = window.URL.createObjectURL(response.data);
      window.open(blobUrl, "_blank", "noopener,noreferrer");

      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
    } catch (err) {
      console.error(err);
      setError("Unable to open this document.");
    }
  }

  function refreshContent() {
    if (!selectedSubject) return;

    setContentLoading(true);
    setError("");

    Promise.all([
      loadNotes(selectedSubject),
      loadModules(selectedSubject),
    ]).finally(() => setContentLoading(false));
  }

  function handleVideoCompleted() {
    setMessage(
      "Lesson completed! Your learning progress has been updated."
    );

    refreshContent();
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-7">

        {/* Header */}
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-slate-500">
            <GraduationCap size={17} />
            Student Portal
            <ChevronRight size={14} />
            Learning Materials
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            My Learning
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Access your courses, video lessons and study documents.
          </p>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        {/* Success message */}
        {message && (
          <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {message}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
            <RefreshCw className="mx-auto animate-spin text-blue-600" />
            <p className="mt-3 text-sm text-slate-500">
              Loading your learning dashboard...
            </p>
          </div>
        )}

        {!loading && (
          <>
            {/* Subject selector */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center gap-2">
                <BookOpen size={19} className="text-blue-600" />
                <h2 className="font-semibold text-slate-900">
                  Select your subject
                </h2>
              </div>

              {approvedEnrollments.length === 0 ? (
                <div className="rounded-xl bg-slate-50 p-6 text-center">
                  <BookOpen className="mx-auto text-slate-400" size={30} />
                  <h3 className="mt-3 font-semibold text-slate-800">
                    No approved subjects yet
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Your learning materials will appear here after your
                    enrollment is approved.
                  </p>
                </div>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {approvedEnrollments.map((enrollment) => (
                    <button
                      key={enrollment._id}
                      onClick={() =>
                        setSelectedSubject(enrollment.subject._id)
                      }
                      className={`rounded-xl border px-4 py-3 text-left transition ${
                        selectedSubject === enrollment.subject._id
                          ? "border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-100"
                          : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"
                      }`}
                    >
                      <span className="block text-sm font-semibold">
                        {enrollment.subject.name}
                      </span>
                      <span className="mt-1 block text-xs text-slate-500">
                        {enrollment.subject.code}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {selectedSubjectDetails && (
              <>
                {/* Subject details */}
                <div className="overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 to-blue-900 p-6 text-white shadow-sm">
                  <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-sm text-blue-200">
                        Currently studying
                      </p>
                      <h2 className="mt-2 text-2xl font-bold">
                        {selectedSubjectDetails.name}
                      </h2>
                      <p className="mt-2 text-sm text-slate-300">
                        {selectedSubjectDetails.code}
                        {selectedSubjectDetails.category
                          ? ` · ${selectedSubjectDetails.category}`
                          : ""}
                      </p>

                      {selectedSubjectDetails.teacher?.name && (
                        <p className="mt-3 text-sm text-blue-100">
                          Instructor: {selectedSubjectDetails.teacher.name}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3 rounded-xl bg-white/10 p-4">
                      <GraduationCap size={32} />
                      <div>
                        <p className="text-2xl font-bold">
                          {overallProgress}%
                        </p>
                        <p className="text-xs text-blue-100">
                          Video completion
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Tabs */}
                <div className="flex flex-wrap gap-2 border-b border-slate-200">
                  <button
                    onClick={() => setTab("courses")}
                    className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold ${
                      tab === "courses"
                        ? "border-blue-600 text-blue-700"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <Library size={17} />
                    My Courses
                  </button>

                  <button
                    onClick={() => setTab("videos")}
                    className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold ${
                      tab === "videos"
                        ? "border-blue-600 text-blue-700"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <Video size={17} />
                    Video Lessons
                  </button>

                  <button
                    onClick={() => setTab("notes")}
                    className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold ${
                      tab === "notes"
                        ? "border-blue-600 text-blue-700"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <FileText size={17} />
                    Notes & Documents
                  </button>
                </div>

                {contentLoading ? (
                  <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
                    <RefreshCw className="mx-auto animate-spin text-blue-600" />
                    <p className="mt-3 text-sm text-slate-500">
                      Loading subject materials...
                    </p>
                  </div>
                ) : (
                  <>
                    {/* My Courses */}
                    {tab === "courses" && (
                      <div className="space-y-5">
                        <div>
                          <h2 className="text-lg font-bold text-slate-900">
                            Course overview
                          </h2>
                          <p className="mt-1 text-sm text-slate-500">
                            Your learning progress for this subject.
                          </p>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-3">
                          <StatCard
                            icon={<BookOpen size={20} />}
                            label="Total modules"
                            value={modules.length}
                            color="blue"
                          />
                          <StatCard
                            icon={<PlayCircle size={20} />}
                            label="Total video lessons"
                            value={totalVideos}
                            color="purple"
                          />
                          <StatCard
                            icon={<CheckCircle2 size={20} />}
                            label="Completed lessons"
                            value={completedVideos}
                            color="green"
                          />
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                          <div className="flex items-center justify-between">
                            <h3 className="font-semibold text-slate-900">
                              Your learning progress
                            </h3>
                            <span className="text-sm font-bold text-blue-700">
                              {overallProgress}%
                            </span>
                          </div>

                          <div className="mt-4 h-3 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-blue-600 transition-all"
                              style={{ width: `${overallProgress}%` }}
                            />
                          </div>

                          <p className="mt-3 text-xs text-slate-500">
                            {completedVideos} of {totalVideos} video lessons
                            completed.
                          </p>
                        </div>

                        <div>
                          <h3 className="mb-3 font-semibold text-slate-900">
                            Course modules
                          </h3>

                          {modules.length === 0 ? (
                            <EmptyState text="Your teacher has not published any video modules yet." />
                          ) : (
                            <div className="space-y-3">
                              {modules.map((module) => (
                                <ModuleCard
                                  key={module._id}
                                  module={module}
                                  onOpen={openVideo}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Video Lessons */}
                    {tab === "videos" && (
                      <div className="space-y-5">
                        <div>
                          <h2 className="text-lg font-bold text-slate-900">
                            Video lessons
                          </h2>
                          <p className="mt-1 text-sm text-slate-500">
                            Follow the module sequence and complete lessons
                            to unlock the next module.
                          </p>
                        </div>

                        {/* Integrated video player */}
                        {activeVideo && (
                          <VideoPlayer
                            subjectId={selectedSubject}
                            moduleId={activeVideo.moduleId}
                            videoId={activeVideo.videoId}
                            videoUrl={activeVideo.videoUrl}
                            title={activeVideo.title}
                            onClose={() => setActiveVideo(null)}
                            onCompleted={handleVideoCompleted}
                          />
                        )}

                        {modules.length === 0 ? (
                          <EmptyState text="No published video modules are available for this subject." />
                        ) : (
                          <div className="space-y-3">
                            {modules.map((module) => (
                              <ModuleCard
                                key={module._id}
                                module={module}
                                onOpen={openVideo}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Notes */}
                    {tab === "notes" && (
                      <div className="space-y-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <h2 className="text-lg font-bold text-slate-900">
                              Notes & Documents
                            </h2>
                            <p className="mt-1 text-sm text-slate-500">
                              Study resources shared by your teacher.
                            </p>
                          </div>

                          <div className="relative w-full sm:max-w-xs">
                            <Search
                              size={17}
                              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                            />
                            <input
                              value={search}
                              onChange={(event) =>
                                setSearch(event.target.value)
                              }
                              placeholder="Search documents..."
                              className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                            />
                          </div>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                          <p className="text-sm text-slate-600">
                            <span className="font-semibold text-slate-900">
                              {filteredNotes.length}
                            </span>{" "}
                            documents available
                          </p>
                        </div>

                        {filteredNotes.length === 0 ? (
                          <EmptyState text="No study documents found for this subject." />
                        ) : (
                          <div className="grid gap-4 sm:grid-cols-2">
                            {filteredNotes.map((note) => (
                              <div
                                key={note._id}
                                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-md"
                              >
                                <div className="flex items-start gap-3">
                                  <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                                    <FileText size={23} />
                                  </div>

                                  <div className="min-w-0 flex-1">
                                    <h3 className="truncate font-semibold text-slate-900">
                                      {note.title}
                                    </h3>
                                    <p className="mt-1 text-xs text-slate-500">
                                      {note.fileType?.toUpperCase() ||
                                        "DOCUMENT"}
                                    </p>
                                  </div>
                                </div>

                                {note.description && (
                                  <p className="mt-3 line-clamp-2 text-sm text-slate-500">
                                    {note.description}
                                  </p>
                                )}

                                <p className="mt-3 truncate text-xs text-slate-400">
                                  {note.fileName}
                                </p>

                                <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4">
                                  <button
                                    onClick={() => viewNote(note)}
                                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                                  >
                                    <Eye size={16} />
                                    View
                                  </button>

                                  <button
                                    onClick={() => downloadNote(note)}
                                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
                                  >
                                    <Download size={16} />
                                    Download
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  color: "blue" | "purple" | "green";
}) {
  const styles = {
    blue: "bg-blue-50 text-blue-600",
    purple: "bg-purple-50 text-purple-600",
    green: "bg-green-50 text-green-600",
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className={`mb-3 inline-flex rounded-lg p-2 ${styles[color]}`}>
        {icon}
      </div>
      <p className="text-2xl font-bold text-slate-900">{value}</p>
      <p className="mt-1 text-sm text-slate-500">{label}</p>
    </div>
  );
}

function ModuleCard({
  module,
  onOpen,
}: {
  module: Module;
  onOpen: (module: Module, video: Video) => void;
}) {
  // Expired videos are hidden only in the student interface.
  // The original video and progress records remain unchanged.
  const visibleVideos = module.videos.filter(
    (video) => !video.isExpired
  );

  const completed = visibleVideos.filter(
    (video) => video.isCompleted
  ).length;

  const percentage =
    visibleVideos.length > 0
      ? Math.round((completed / visibleVideos.length) * 100)
      : 0;

  return (
    <div
      className={`overflow-hidden rounded-xl border bg-white shadow-sm ${
        module.isLocked
          ? "border-slate-200 opacity-80"
          : "border-slate-200"
      }`}
    >
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div
            className={`rounded-xl p-3 ${
              module.isCompleted
                ? "bg-green-50 text-green-600"
                : module.isLocked
                  ? "bg-slate-100 text-slate-400"
                  : "bg-blue-50 text-blue-600"
            }`}
          >
            {module.isCompleted ? (
              <CheckCircle2 size={22} />
            ) : module.isLocked ? (
              <Lock size={22} />
            ) : (
              <BookOpen size={22} />
            )}
          </div>

          <div>
            <h3 className="font-semibold text-slate-900">
              Module {String(module.moduleNumber).padStart(2, "0")} —{" "}
              {module.title}
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              {visibleVideos.length} lessons · {completed} completed
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {module.isCompleted ? (
            <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
              Completed
            </span>
          ) : module.isLocked ? (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              Locked
            </span>
          ) : (
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              {percentage}% completed
            </span>
          )}
        </div>
      </div>

      {!module.isLocked && (
        <div className="px-4 pb-3">
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all"
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>
      )}

      {module.isLocked ? (
        <div className="border-t border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-500">
          Complete the previous module to unlock these lessons.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border-t border-slate-100">
          {visibleVideos.length === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-slate-500">
              No available lessons in this module.
            </div>
          ) : (
            visibleVideos.map((video, index) => (
              <div
                key={video._id}
                className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {video.isCompleted ? (
                    <CheckCircle2
                      size={18}
                      className="shrink-0 text-green-600"
                    />
                  ) : (
                    <PlayCircle
                      size={18}
                      className="shrink-0 text-blue-600"
                    />
                  )}

                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">
                      Lesson {String(index + 1).padStart(2, "0")} —{" "}
                      {video.title}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {formatDuration(video.durationSeconds)} ·{" "}
                      {video.isCompleted
                        ? "Completed"
                        : `${video.completionPercentage || 0}% watched`}
                    </p>
                  </div>
                </div>

                <button
                  disabled={video.isCompleted}
                  onClick={() => onOpen(module, video)}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                >
                  {video.isCompleted ? "Completed" : "Open lesson"}
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center">
      <BookOpen className="mx-auto text-slate-300" size={34} />
      <p className="mt-3 text-sm text-slate-500">{text}</p>
    </div>
  );
}
