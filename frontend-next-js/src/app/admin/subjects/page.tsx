
"use client";

import { useEffect, useState } from "react";
import type { MouseEvent } from "react";
import axios from "axios";
import { z } from "zod";
import {
  Controller,
  useForm,
  type SubmitHandler,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  Plus,
  Search,
  Pencil,
  Trash2,
  BookOpen,
  Users,
  X,
  Loader2,
  Power,
} from "lucide-react";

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

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import api from "@/services/api";

// Zod validation schema
const subjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Subject name must contain at least 2 characters.")
    .max(80, "Subject name cannot exceed 80 characters."),

  code: z
    .string()
    .trim()
    .min(2, "Subject code must contain at least 2 characters.")
    .max(20, "Subject code cannot exceed 20 characters.")
    .regex(
      /^[A-Za-z0-9_-]+$/,
      "Only letters, numbers, hyphens and underscores are allowed."
    ),

  category: z
    .string()
    .trim()
    .min(2, "Category must contain at least 2 characters.")
    .max(50, "Category cannot exceed 50 characters."),

  description: z
    .string()
    .max(500, "Description cannot exceed 500 characters."),

  teacher: z.string(),
});

interface Teacher {
  _id: string;
  name: string;
  email: string;
  role: "teacher";
  status: "active" | "inactive";
  approvalStatus: "pending" | "approved" | "rejected";
}

interface Subject {
  _id: string;
  name: string;
  code: string;
  description?: string;
  category: string;
  status: "active" | "inactive";
  teacher: Teacher | null;
}

interface SubjectsResponse {
  subjects: Subject[];
}

interface UsersResponse {
  users: Teacher[];
}

type SubjectForm = z.infer<typeof subjectSchema>;

type DialogAction = {
  subject: Subject;
  action: "delete" | "activate" | "deactivate";
};

const initialForm: SubjectForm = {
  name: "",
  code: "",
  description: "",
  category: "",
  teacher: "",
};

function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }

  return fallback;
}

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Shadcn AlertDialog state
  const [dialogAction, setDialogAction] =
    useState<DialogAction | null>(null);

  // React Hook Form + Zod
  const {
    register,
    control,
    handleSubmit: formHandleSubmit,
    reset,
    formState: { errors: validationErrors },
  } = useForm<SubjectForm>({
    resolver: zodResolver(subjectSchema),
    defaultValues: initialForm,
    mode: "onSubmit",
  });

  // Fetch subjects and teachers
  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");

      const [subjectResponse, userResponse] = await Promise.all([
        api.get<SubjectsResponse>("/admin/subjects"),
        api.get<UsersResponse>("/admin/users"),
      ]);

      setSubjects(subjectResponse.data.subjects || []);

      const approvedTeachers = (userResponse.data.users || []).filter(
        (user) =>
          user.role === "teacher" &&
          user.status === "active" &&
          user.approvalStatus === "approved"
      );

      setTeachers(approvedTeachers);
    } catch (error: unknown) {
      console.error("Fetch subjects error:", error);

      setError(
        getErrorMessage(
          error,
          "Failed to load subjects. Please try again."
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Open form for creating a subject
  const handleAdd = () => {
    setEditingId(null);
    reset(initialForm);
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  // Open form for editing a subject
  const handleEdit = (subject: Subject) => {
    setEditingId(subject._id);

    reset({
      name: subject.name || "",
      code: subject.code || "",
      description: subject.description || "",
      category: subject.category || "",
      teacher: subject.teacher?._id || "",
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  };

  // Create or update a subject
  const handleSubmit: SubmitHandler<SubjectForm> = async (values) => {
    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        ...values,
        name: values.name.trim(),
        code: values.code.trim().toUpperCase(),
        category: values.category.trim(),
        description: values.description.trim(),
        teacher: values.teacher || null,
      };

      if (editingId) {
        await api.put(`/admin/subjects/${editingId}`, payload);

        setSuccess("Subject updated successfully.");
      } else {
        await api.post("/admin/subjects", payload);

        setSuccess("Subject created successfully.");
      }

      setShowForm(false);
      setEditingId(null);
      reset(initialForm);

      await fetchData();
    } catch (error: unknown) {
      console.error("Save subject error:", error);

      setError(
        getErrorMessage(
          error,
          "Failed to save subject. Please try again."
        )
      );
    } finally {
      setSaving(false);
    }
  };

  // Open confirmation dialog for status change
  const handleStatusChange = (subject: Subject) => {
    setError("");
    setSuccess("");

    setDialogAction({
      subject,
      action: subject.status === "active" ? "deactivate" : "activate",
    });
  };

  // Open confirmation dialog for deletion
  const handleDelete = (subject: Subject) => {
    setError("");
    setSuccess("");

    setDialogAction({
      subject,
      action: "delete",
    });
  };

  // Execute confirmed action
  const handleConfirmAction = async (
    event: MouseEvent<HTMLButtonElement>
  ) => {
    event.preventDefault();

    if (!dialogAction) return;

    const { subject, action } = dialogAction;

    try {
      setProcessingId(subject._id);
      setError("");
      setSuccess("");

      if (action === "delete") {
        await api.delete(`/admin/subjects/${subject._id}`);

        setSuccess("Subject deleted successfully.");
      } else {
        const newStatus =
          action === "activate" ? "active" : "inactive";

        await api.patch(`/admin/subjects/${subject._id}/status`, {
          status: newStatus,
        });

        setSuccess(`Subject ${newStatus} successfully.`);
      }

      setDialogAction(null);

      await fetchData();
    } catch (error: unknown) {
      console.error("Subject action error:", error);

      setError(
        getErrorMessage(
          error,
          action === "delete"
            ? "Failed to delete subject."
            : "Failed to update subject status."
        )
      );
    } finally {
      setProcessingId(null);
    }
  };

  // Search subjects
  const filteredSubjects = subjects.filter((subject) => {
    const searchValue = search.toLowerCase();

    return (
      subject.name.toLowerCase().includes(searchValue) ||
      subject.code.toLowerCase().includes(searchValue) ||
      subject.category.toLowerCase().includes(searchValue) ||
      (subject.teacher?.name || "").toLowerCase().includes(searchValue)
    );
  });

  const activeSubjects = subjects.filter(
    (subject) => subject.status === "active"
  ).length;

  const inactiveSubjects = subjects.filter(
    (subject) => subject.status === "inactive"
  ).length;

  // AlertDialog content
  const dialogTitle =
    dialogAction?.action === "delete"
      ? "Delete Subject?"
      : dialogAction?.action === "activate"
        ? "Activate Subject?"
        : "Deactivate Subject?";

  const dialogDescription =
    dialogAction?.action === "delete"
      ? `Are you sure you want to permanently delete "${dialogAction.subject.name}"? This action cannot be undone.`
      : dialogAction?.action === "activate"
        ? `Are you sure you want to activate "${dialogAction.subject.name}"?`
        : `Are you sure you want to deactivate "${dialogAction?.subject.name}"?`;

  const dialogButtonText =
    dialogAction?.action === "delete"
      ? "Delete Subject"
      : dialogAction?.action === "activate"
        ? "Activate"
        : "Deactivate";

  return (
    <div className="space-y-6">

      {/* Page heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Subject Management
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Create subjects and manage teacher assignments.
          </p>
        </div>

        <button
          onClick={handleAdd}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus size={18} />
          Add Subject
        </button>
      </div>

      {/* Success message */}
      {success && (
        <div className="flex items-center justify-between rounded-lg border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm text-green-700 dark:text-green-400">
          {success}

          <button onClick={() => setSuccess("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="flex items-center justify-between rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
          {error}

          <button onClick={() => setError("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Total Subjects
            </p>

            <BookOpen className="text-primary" size={21} />
          </div>

          <h2 className="mt-3 text-3xl font-bold">
            {subjects.length}
          </h2>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Active Subjects
            </p>

            <BookOpen className="text-green-600" size={21} />
          </div>

          <h2 className="mt-3 text-3xl font-bold">
            {activeSubjects}
          </h2>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Inactive Subjects
            </p>

            <BookOpen className="text-orange-500" size={21} />
          </div>

          <h2 className="mt-3 text-3xl font-bold">
            {inactiveSubjects}
          </h2>
        </div>

      </div>

      {/* Search */}
      <div className="rounded-xl border bg-card p-4 shadow-sm">
        <div className="relative max-w-md">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />

          <input
            type="text"
            placeholder="Search by subject, code, category or teacher..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border bg-background py-2.5 pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
      </div>

      {/* Subject table */}
      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">

        <div className="border-b px-5 py-4">
          <h2 className="font-semibold">All Subjects</h2>

          <p className="mt-1 text-sm text-muted-foreground">
            {filteredSubjects.length} subjects found
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
            <Loader2 className="animate-spin" size={20} />
            Loading subjects...
          </div>
        ) : filteredSubjects.length === 0 ? (
          <div className="py-16 text-center">
            <BookOpen
              size={35}
              className="mx-auto mb-3 text-muted-foreground"
            />

            <p className="font-medium">No subjects found</p>

            <p className="mt-1 text-sm text-muted-foreground">
              Add a subject or change your search.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">

              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Subject</th>
                  <th className="px-5 py-3 font-medium">Code</th>
                  <th className="px-5 py-3 font-medium">Category</th>
                  <th className="px-5 py-3 font-medium">Assigned Teacher</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y">

                {filteredSubjects.map((subject) => (
                  <tr
                    key={subject._id}
                    className="hover:bg-muted/30"
                  >
                    <td className="px-5 py-4">
                      <p className="font-medium">
                        {subject.name}
                      </p>

                      <p className="mt-1 max-w-48 truncate text-xs text-muted-foreground">
                        {subject.description || "No description"}
                      </p>
                    </td>

                    <td className="px-5 py-4 font-mono text-xs">
                      {subject.code}
                    </td>

                    <td className="px-5 py-4">
                      {subject.category}
                    </td>

                    <td className="px-5 py-4">
                      {subject.teacher ? (
                        <div className="flex items-center gap-2">
                          <Users
                            size={16}
                            className="text-muted-foreground"
                          />

                          <div>
                            <p className="font-medium">
                              {subject.teacher.name}
                            </p>

                            <p className="text-xs text-muted-foreground">
                              {subject.teacher.email}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">
                          Not assigned
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          subject.status === "active"
                            ? "bg-green-500/10 text-green-700 dark:text-green-400"
                            : "bg-orange-500/10 text-orange-700 dark:text-orange-400"
                        }`}
                      >
                        {subject.status}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">

                        <button
                          onClick={() => handleEdit(subject)}
                          disabled={processingId === subject._id}
                          title="Edit subject"
                          className="rounded-lg border p-2 hover:bg-muted disabled:opacity-50"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          onClick={() => handleStatusChange(subject)}
                          disabled={processingId === subject._id}
                          title={
                            subject.status === "active"
                              ? "Deactivate subject"
                              : "Activate subject"
                          }
                          className="rounded-lg border p-2 hover:bg-muted disabled:opacity-50"
                        >
                          {processingId === subject._id ? (
                            <Loader2 size={16} className="animate-spin" />
                          ) : (
                            <Power size={16} />
                          )}
                        </button>

                        <button
                          onClick={() => handleDelete(subject)}
                          disabled={processingId === subject._id}
                          title="Delete subject"
                          className="rounded-lg border p-2 text-red-600 hover:bg-red-500/10 disabled:opacity-50"
                        >
                          <Trash2 size={16} />
                        </button>

                      </div>
                    </td>
                  </tr>
                ))}

              </tbody>
            </table>
          </div>
        )}

      </div>

      {/* Add / Edit subject form */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">

          <div className="my-auto w-full max-w-xl rounded-xl border bg-card shadow-xl">

            <div className="flex items-center justify-between border-b p-5">
              <div>
                <h2 className="text-lg font-semibold">
                  {editingId ? "Edit Subject" : "Add New Subject"}
                </h2>

                <p className="mt-1 text-sm text-muted-foreground">
                  Enter the subject information below.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg p-2 hover:bg-muted"
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={formHandleSubmit(handleSubmit)}
              noValidate
              className="space-y-4 p-5"
            >

              {/* Subject Name */}
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Subject Name *
                </label>

                <input
                  type="text"
                  placeholder="Example: Mathematics"
                  {...register("name")}
                  aria-invalid={!!validationErrors.name}
                  className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary"
                />

                {validationErrors.name && (
                  <p className="mt-1 text-xs text-red-600">
                    {validationErrors.name.message}
                  </p>
                )}
              </div>

              {/* Subject Code */}
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Subject Code *
                </label>

                <input
                  type="text"
                  placeholder="Example: MATH101"
                  {...register("code")}
                  aria-invalid={!!validationErrors.code}
                  className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm uppercase outline-none focus:ring-2 focus:ring-primary"
                />

                {validationErrors.code && (
                  <p className="mt-1 text-xs text-red-600">
                    {validationErrors.code.message}
                  </p>
                )}
              </div>

              {/* Category */}
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Category *
                </label>

                <input
                  type="text"
                  placeholder="Example: Mathematics"
                  {...register("category")}
                  aria-invalid={!!validationErrors.category}
                  className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary"
                />

                {validationErrors.category && (
                  <p className="mt-1 text-xs text-red-600">
                    {validationErrors.category.message}
                  </p>
                )}
              </div>

              {/* Description */}
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Description
                </label>

                <textarea
                  placeholder="Enter subject description..."
                  rows={3}
                  {...register("description")}
                  aria-invalid={!!validationErrors.description}
                  className="w-full resize-none rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary"
                />

                {validationErrors.description && (
                  <p className="mt-1 text-xs text-red-600">
                    {validationErrors.description.message}
                  </p>
                )}
              </div>

              {/* Assign Teacher - Shadcn Select */}
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Assign Teacher
                </label>

                <Controller
                  name="teacher"
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={field.value || "none"}
                      onValueChange={(value) =>
                        field.onChange(value === "none" ? "" : value)
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select a teacher" />
                      </SelectTrigger>

                      <SelectContent>
                        <SelectItem value="none">
                          No teacher assigned
                        </SelectItem>

                        {teachers.map((teacher) => (
                          <SelectItem
                            key={teacher._id}
                            value={teacher._id}
                          >
                            {teacher.name} ({teacher.email})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />

                <p className="mt-1.5 text-xs text-muted-foreground">
                  Only approved and active teachers are displayed.
                </p>
              </div>

              {/* Form Actions */}
              <div className="flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:justify-end">

                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  disabled={saving}
                  className="rounded-lg border px-4 py-2.5 text-sm font-medium hover:bg-muted disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {saving && (
                    <Loader2 size={16} className="animate-spin" />
                  )}

                  {editingId ? "Save Changes" : "Create Subject"}
                </button>

              </div>

            </form>

          </div>
        </div>
      )}

      {/* Shadcn AlertDialog */}
      <AlertDialog
        open={!!dialogAction}
        onOpenChange={(open) => {
          if (!open && !processingId) {
            setDialogAction(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {dialogTitle}
            </AlertDialogTitle>

            <AlertDialogDescription>
              {dialogDescription}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={!!processingId}>
              Cancel
            </AlertDialogCancel>

            <AlertDialogAction
              disabled={!!processingId}
              onClick={handleConfirmAction}
              className={
                dialogAction?.action === "delete"
                  ? "bg-destructive text-white hover:bg-destructive/90"
                  : ""
              }
            >
              {processingId ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                dialogButtonText
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
}
