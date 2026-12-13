
"use client";

import { useEffect, useMemo, useState } from "react";
import api from "@/services/api";
import { z } from "zod";

import {
  Upload,
  Search,
  FileText,
  Download,
  Eye,
  Trash2,
  BookOpen,
  X,
  RefreshCw,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Alert,
  AlertDescription,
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

interface Subject {
  _id: string;
  name: string;
  code?: string;
}

interface Note {
  _id: string;
  title: string;
  description?: string;
  subject?: {
    _id: string;
    name: string;
    code?: string;
  };
  subjectId?: string;
  fileUrl: string;
  fileName: string;
  fileType: string;
  createdAt: string;
}

interface NoteForm {
  title: string;
  description: string;
  subjectId: string;
  file: File | null;
}

const initialForm: NoteForm = {
  title: "",
  description: "",
  subjectId: "",
  file: null,
};

const noteSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must contain at least 3 characters.")
    .max(100, "Title cannot exceed 100 characters."),

  description: z
    .string()
    .max(500, "Description cannot exceed 500 characters."),

  subjectId: z
    .string()
    .min(1, "Please select a subject."),

  file: z
    .custom<File>(
      (value) =>
        typeof File !== "undefined" &&
        value instanceof File &&
        value.size > 0,
      "Please select a PDF or DOCX file."
    )
    .refine(
      (file) =>
        file.type === "application/pdf" ||
        file.type ===
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Only PDF and DOCX files are allowed."
    )
    .refine(
      (file) => file.size <= 10 * 1024 * 1024,
      "File size must be less than 10 MB."
    ),
});

export default function TeacherNotesPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("all");

  const [form, setForm] = useState<NoteForm>(initialForm);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);

  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  // ==========================================
  // FILE URL HELPERS
  // ==========================================

  // Uses the secure backend route.
  // IMPORTANT: Keep the /api prefix.
  const getFileUrl = (fileUrl: string, download = false) => {
    const filename = fileUrl.split("/").pop();

    if (!filename) {
      return "";
    }

    const apiBaseUrl = (api.defaults.baseURL || "").replace(/\/$/, "");

    return `${apiBaseUrl}/teacher/notes/file/${encodeURIComponent(
      filename
    )}${download ? "?download=true" : ""}`;
  };

  // ==========================================
  // FETCH SUBJECTS AND NOTES
  // ==========================================

  const fetchData = async () => {
    try {
      setLoading(true);
      setErrorMessage("");

      const [subjectResponse, noteResponse] = await Promise.all([
        api.get("/teacher/subjects"),
        api.get("/teacher/notes"),
      ]);

      const subjectData = subjectResponse.data;
      const noteData = noteResponse.data;

      setSubjects(
        Array.isArray(subjectData)
          ? subjectData
          : subjectData.subjects || []
      );

      setNotes(
        Array.isArray(noteData)
          ? noteData
          : noteData.notes || []
      );
    } catch (error: any) {
      setErrorMessage(
        error.response?.data?.message ||
          "Unable to load notes and subjects."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredNotes = useMemo(() => {
    return notes.filter((note) => {
      const searchValue = search.toLowerCase();

      const matchesSearch =
        note.title.toLowerCase().includes(searchValue) ||
        note.fileName?.toLowerCase().includes(searchValue) ||
        note.subject?.name?.toLowerCase().includes(searchValue);

      const matchesSubject =
        subjectFilter === "all" ||
        note.subject?._id === subjectFilter ||
        note.subjectId === subjectFilter;

      return matchesSearch && matchesSubject;
    });
  }, [notes, search, subjectFilter]);

  // ==========================================
  // FILE SELECTION
  // ==========================================

  const handleFileChange = (file: File | null) => {
    setForm((previous) => ({ ...previous, file }));

    setErrors((previous) => ({
      ...previous,
      file: "",
    }));
  };

  // ==========================================
  // FORM VALIDATION
  // ==========================================

  const validateForm = () => {
    const result = noteSchema.safeParse(form);

    if (!result.success) {
      const newErrors: Record<string, string> = {};

      result.error.issues.forEach((issue) => {
        const field = String(issue.path[0]);
        newErrors[field] = issue.message;
      });

      setErrors(newErrors);
      return false;
    }

    setErrors({});
    return true;
  };

  const openUploadConfirmation = () => {
    setMessage("");
    setErrorMessage("");

    if (!validateForm()) {
      return;
    }

    setUploadDialogOpen(true);
  };

  // ==========================================
  // UPLOAD MATERIAL
  // ==========================================

  const handleUpload = async () => {
    if (!form.file || uploading) return;

    try {
      setUploading(true);
      setErrorMessage("");
      setMessage("");

      const formData = new FormData();

      formData.append("title", form.title.trim());
      formData.append("description", form.description.trim());
      formData.append("subjectId", form.subjectId);
      formData.append("file", form.file);

      await api.post("/teacher/notes", formData);

      setUploadDialogOpen(false);
      setForm(initialForm);
      setErrors({});
      setMessage("Material uploaded successfully.");

      const input = document.getElementById(
        "note-file"
      ) as HTMLInputElement | null;

      if (input) {
        input.value = "";
      }

      await fetchData();
    } catch (error: any) {
      setErrorMessage(
        error.response?.data?.message ||
          "Failed to upload material."
      );

      setUploadDialogOpen(false);
    } finally {
      setUploading(false);
    }
  };

  // ==========================================
  // DELETE MATERIAL
  // ==========================================

  const openDeleteConfirmation = (note: Note) => {
    setSelectedNote(note);
    setDeleteDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!selectedNote || deleting) return;

    try {
      setDeleting(true);
      setErrorMessage("");
      setMessage("");

      await api.delete(`/teacher/notes/${selectedNote._id}`);

      setNotes((previous) =>
        previous.filter(
          (note) => note._id !== selectedNote._id
        )
      );

      setMessage("Material deleted successfully.");
    } catch (error: any) {
      setErrorMessage(
        error.response?.data?.message ||
          "Failed to delete material."
      );
    } finally {
      setDeleting(false);
      setDeleteDialogOpen(false);
      setSelectedNote(null);
    }
  };

  // ==========================================
  // SUMMARY COUNTS
  // ==========================================

  const totalMaterials = notes.length;

  const pdfCount = notes.filter(
    (note) => note.fileType?.toLowerCase() === "pdf"
  ).length;

  const docxCount = notes.filter(
    (note) => note.fileType?.toLowerCase() === "docx"
  ).length;

  // ==========================================
  // PAGE UI
  // ==========================================

  return (
    <div className="space-y-6 p-4 md:p-6">
      {/* PAGE HEADER */}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Notes & Materials
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Upload and manage learning materials for your students.
          </p>
        </div>

        <Button
          variant="outline"
          onClick={fetchData}
          disabled={loading}
        >
          <RefreshCw
            className={`mr-2 h-4 w-4 ${
              loading ? "animate-spin" : ""
            }`}
          />
          Refresh
        </Button>
      </div>

      {/* ALERT MESSAGES */}

      {message && (
        <Alert className="border-green-200 bg-green-50 text-green-800">
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      {errorMessage && (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      {/* SUMMARY CARDS */}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-sm text-muted-foreground">
                Total Materials
              </p>
              <p className="mt-2 text-2xl font-bold">
                {totalMaterials}
              </p>
            </div>

            <BookOpen className="h-8 w-8 text-blue-600" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-sm text-muted-foreground">
                PDF Materials
              </p>
              <p className="mt-2 text-2xl font-bold">
                {pdfCount}
              </p>
            </div>

            <FileText className="h-8 w-8 text-red-500" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-sm text-muted-foreground">
                DOCX Materials
              </p>
              <p className="mt-2 text-2xl font-bold">
                {docxCount}
              </p>
            </div>

            <FileText className="h-8 w-8 text-blue-500" />
          </CardContent>
        </Card>
      </div>

      {/* UPLOAD FORM */}

      <Card>
        <CardHeader>
          <CardTitle>Upload New Material</CardTitle>

          <CardDescription>
            Upload PDF or DOCX files up to 10 MB.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <div className="grid gap-5 md:grid-cols-2">
            {/* TITLE */}

            <div className="space-y-2">
              <label
                htmlFor="material-title"
                className="text-sm font-medium"
              >
                Material Title *
              </label>

              <Input
                id="material-title"
                value={form.title}
                maxLength={100}
                placeholder="Enter material title"
                onChange={(event) => {
                  setForm({
                    ...form,
                    title: event.target.value,
                  });

                  setErrors((previous) => ({
                    ...previous,
                    title: "",
                  }));
                }}
                aria-invalid={!!errors.title}
              />

              {errors.title && (
                <p className="text-xs text-destructive">
                  {errors.title}
                </p>
              )}
            </div>

            {/* SUBJECT */}

            <div className="space-y-2">
              <label className="text-sm font-medium">
                Select Subject *
              </label>

              <Select
                value={form.subjectId}
                onValueChange={(value) => {
                  setForm({
                    ...form,
                    subjectId: value,
                  });

                  setErrors((previous) => ({
                    ...previous,
                    subjectId: "",
                  }));
                }}
              >
                <SelectTrigger
                  className="w-full"
                  aria-invalid={!!errors.subjectId}
                >
                  <SelectValue placeholder="Choose a subject" />
                </SelectTrigger>

                <SelectContent>
                  {subjects.map((subject) => (
                    <SelectItem
                      key={subject._id}
                      value={subject._id}
                    >
                      {subject.name}
                      {subject.code ? ` (${subject.code})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {errors.subjectId && (
                <p className="text-xs text-destructive">
                  {errors.subjectId}
                </p>
              )}
            </div>

            {/* DESCRIPTION */}

            <div className="space-y-2 md:col-span-2">
              <label
                htmlFor="material-description"
                className="text-sm font-medium"
              >
                Description
              </label>

              <Textarea
                id="material-description"
                value={form.description}
                onChange={(event) => {
                  setForm({
                    ...form,
                    description: event.target.value,
                  });

                  setErrors((previous) => ({
                    ...previous,
                    description: "",
                  }));
                }}
                placeholder="Enter a short description"
                rows={3}
                maxLength={500}
                className="resize-none"
                aria-invalid={!!errors.description}
              />

              <p className="text-right text-xs text-muted-foreground">
                {form.description.length}/500
              </p>

              {errors.description && (
                <p className="text-xs text-destructive">
                  {errors.description}
                </p>
              )}
            </div>

            {/* FILE UPLOAD */}

            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-medium">
                Upload File *
              </label>

              <div className="rounded-lg border-2 border-dashed p-6 text-center">
                <Upload className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />

                <Input
                  id="note-file"
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(event) =>
                    handleFileChange(
                      event.target.files?.[0] || null
                    )
                  }
                  className="mx-auto block h-auto w-full max-w-sm cursor-pointer border-0 shadow-none"
                  aria-invalid={!!errors.file}
                />

                <p className="mt-2 text-xs text-muted-foreground">
                  PDF or DOCX · Maximum size 10 MB
                </p>

                {form.file && (
                  <div className="mt-3 flex items-center justify-center gap-2 text-sm">
                    <FileText className="h-4 w-4" />

                    <span className="max-w-xs truncate">
                      {form.file.name}
                    </span>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        handleFileChange(null);

                        const input = document.getElementById(
                          "note-file"
                        ) as HTMLInputElement | null;

                        if (input) input.value = "";
                      }}
                      aria-label="Remove selected file"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                )}

                {errors.file && (
                  <p className="mt-2 text-xs text-destructive">
                    {errors.file}
                  </p>
                )}
              </div>
            </div>

            {/* UPLOAD BUTTON */}

            <div className="flex justify-end md:col-span-2">
              <Button
                type="button"
                onClick={openUploadConfirmation}
                disabled={uploading}
              >
                <Upload className="mr-2 h-4 w-4" />
                Upload Material
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* UPLOADED MATERIALS */}

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>Uploaded Materials</CardTitle>

              <CardDescription className="mt-1">
                View and manage your uploaded learning resources.
              </CardDescription>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              {/* SEARCH */}

              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />

                <Input
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="Search materials..."
                  className="pl-9 sm:w-56"
                />
              </div>

              {/* SUBJECT FILTER */}

              <Select
                value={subjectFilter}
                onValueChange={setSubjectFilter}
              >
                <SelectTrigger className="w-full sm:w-48">
                  <SelectValue placeholder="All Subjects" />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value="all">
                    All Subjects
                  </SelectItem>

                  {subjects.map((subject) => (
                    <SelectItem
                      key={subject._id}
                      value={subject._id}
                    >
                      {subject.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="p-12 text-center text-sm text-muted-foreground">
              Loading materials...
            </div>
          ) : filteredNotes.length === 0 ? (
            <div className="p-12 text-center">
              <FileText className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />

              <h3 className="font-medium">
                No materials found
              </h3>

              <p className="mt-1 text-sm text-muted-foreground">
                Upload a material or change your search filters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Material</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>File</TableHead>
                    <TableHead>Uploaded</TableHead>
                    <TableHead className="text-right">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {filteredNotes.map((note) => (
                    <TableRow key={note._id}>
                      <TableCell>
                        <div className="font-medium">
                          {note.title}
                        </div>

                        {note.description && (
                          <p className="mt-1 max-w-xs truncate text-xs text-muted-foreground">
                            {note.description}
                          </p>
                        )}
                      </TableCell>

                      <TableCell>
                        {note.subject?.name || "Subject"}
                      </TableCell>

                      <TableCell>
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />

                          <span className="max-w-32 truncate">
                            {note.fileName}
                          </span>
                        </div>
                      </TableCell>

                      <TableCell className="text-muted-foreground">
                        {note.createdAt
                          ? new Date(
                              note.createdAt
                            ).toLocaleDateString()
                          : "-"}
                      </TableCell>

                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          {/* VIEW */}

                          <Button
                            asChild
                            variant="outline"
                            size="icon"
                            title="View material"
                          >
                            <a
                              href={getFileUrl(note.fileUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Eye className="h-4 w-4" />
                            </a>
                          </Button>

                          {/* DOWNLOAD */}

                          <Button
                            asChild
                            variant="outline"
                            size="icon"
                            title="Download material"
                          >
                            <a
                              href={getFileUrl(note.fileUrl, true)}
                            >
                              <Download className="h-4 w-4" />
                            </a>
                          </Button>

                          {/* DELETE */}

                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            title="Delete material"
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() =>
                              openDeleteConfirmation(note)
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>

        <div className="border-t px-6 py-3 text-sm text-muted-foreground">
          Showing {filteredNotes.length} of {notes.length} materials
        </div>
      </Card>

      {/* UPLOAD CONFIRMATION */}

      <AlertDialog
        open={uploadDialogOpen}
        onOpenChange={(open) => {
          if (!uploading) {
            setUploadDialogOpen(open);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Confirm Material Upload
            </AlertDialogTitle>

            <AlertDialogDescription>
              Are you sure you want to upload{" "}
              <strong>{form.title}</strong> to the selected subject?
              The material will be saved and made available to students.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={uploading}>
              Cancel
            </AlertDialogCancel>

            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                handleUpload();
              }}
              disabled={uploading}
            >
              {uploading ? "Uploading..." : "Confirm Upload"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* DELETE CONFIRMATION */}

      <AlertDialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          if (!deleting) {
            setDeleteDialogOpen(open);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete Material?
            </AlertDialogTitle>

            <AlertDialogDescription>
              Are you sure you want to delete{" "}
              <strong>{selectedNote?.title}</strong>?
              This action will permanently delete the material and its uploaded file.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>
              Cancel
            </AlertDialogCancel>

            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                handleDelete();
              }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Deleting..." : "Delete Material"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
