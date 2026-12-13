
"use client";

import { useEffect, useState } from "react";
import type { ElementType } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import api from "@/services/api";

import {
  Plus,
  Search,
  Users,
  GraduationCap,
  UserCheck,
  X,
  RefreshCw,
  Eye,
  EyeOff,
  BookOpen,
  ClipboardList,
  Activity,
  ArrowLeft,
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

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// ==========================================
// TYPES
// ==========================================

type TeacherStatus = "active" | "inactive";

interface StudentEnrollment {
  enrollmentId: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  status: "pending" | "approved" | "rejected";
  enrolledAt?: string;
}

interface TeacherStudent {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  enrollments: StudentEnrollment[];
}

interface SubjectStudent {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  enrollmentId: string;
  enrollmentStatus: "pending" | "approved" | "rejected";
  enrolledAt?: string;
}

interface SubjectStats {
  _id: string;
  name: string;
  code: string;
  category?: string;
  totalStudents: number;
  pendingEnrollments: number;
  approvedEnrollments: number;
  rejectedEnrollments: number;
  students: SubjectStudent[];
}

interface Teacher {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  status: TeacherStatus;
  createdAt?: string;

  statistics: {
    totalSubjects: number;
    totalStudents: number;
    approvedStudents: number;
    totalEnrollments: number;
    pendingEnrollments: number;
    approvedEnrollments: number;
    rejectedEnrollments: number;
  };

  students: TeacherStudent[];
  subjects: SubjectStats[];
}

interface Overview {
  totalTeachers: number;
  totalSubjects: number;
  totalStudents: number;
  totalEnrollments: number;
  pendingEnrollments: number;
  approvedEnrollments: number;
  rejectedEnrollments: number;
}

type TeacherFilter = "all" | "active" | "inactive";

// ==========================================
// ZOD VALIDATION
// ==========================================

const teacherSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must contain at least 2 characters.")
    .max(50, "Name cannot exceed 50 characters."),

  email: z
    .string()
    .trim()
    .email("Enter a valid email address."),

  password: z
    .string()
    .min(8, "Password must contain at least 8 characters.")
    .max(100, "Password cannot exceed 100 characters."),

  phone: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || /^[6-9]\d{9}$/.test(value),
      "Enter a valid 10-digit Indian mobile number."
    ),
});

type TeacherForm = z.infer<typeof teacherSchema>;

const emptyTeacherForm: TeacherForm = {
  name: "",
  email: "",
  password: "",
  phone: "",
};

const emptyOverview: Overview = {
  totalTeachers: 0,
  totalSubjects: 0,
  totalStudents: 0,
  totalEnrollments: 0,
  pendingEnrollments: 0,
  approvedEnrollments: 0,
  rejectedEnrollments: 0,
};

// ==========================================
// COMPONENT
// ==========================================

function TeachersPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [overview, setOverview] = useState<Overview>(emptyOverview);

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<TeacherFilter>("all");

  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [viewTeacher, setViewTeacher] = useState<Teacher | null>(null);

  const [selectedTeacher, setSelectedTeacher] =
    useState<Teacher | null>(null);

  const [statusUpdating, setStatusUpdating] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    clearErrors,
    formState: { errors: formErrors },
  } = useForm<TeacherForm>({
    resolver: zodResolver(teacherSchema),
    defaultValues: emptyTeacherForm,
    mode: "onBlur",
  });

  // ==========================================
  // FETCH TEACHER MANAGEMENT DATA
  // ==========================================

  const fetchTeachers = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/admin/teacher-management");

      const fetchedTeachers: Teacher[] =
        (response.data.teachers || []).map(
          (teacher: Teacher) => ({
            ...teacher,
            status: teacher.status || "active",
          })
        );

      setTeachers(fetchedTeachers);
      setOverview(response.data.overview || emptyOverview);

      if (viewTeacher) {
        const updatedTeacher = fetchedTeachers.find(
          (teacher) => teacher._id === viewTeacher._id
        );

        setViewTeacher(updatedTeacher || null);
      }
    } catch (err: unknown) {
      const errorMessage =
        (err as {
          response?: { data?: { message?: string } };
        }).response?.data?.message;

      setError(
        errorMessage || "Failed to load teacher management data."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachers();
  }, []);

  // ==========================================
  // CREATE TEACHER
  // ==========================================

  const closeCreateTeacherModal = () => {
    setShowModal(false);
    reset(emptyTeacherForm);
    clearErrors();
    setShowPassword(false);
  };

  const handleCreateTeacher = async (data: TeacherForm) => {
    setError("");
    setMessage("");

    try {
      setSubmitting(true);

      const response = await api.post("/admin/teachers", {
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        password: data.password,
        phone: data.phone.trim(),
      });

      setMessage(
        response.data.message || "Teacher created successfully."
      );

      reset(emptyTeacherForm);
      setShowPassword(false);
      setShowModal(false);

      await fetchTeachers();
    } catch (err: unknown) {
      const errorMessage =
        (err as {
          response?: { data?: { message?: string } };
        }).response?.data?.message;

      setError(errorMessage || "Failed to create teacher.");
    } finally {
      setSubmitting(false);
    }
  };

  // ==========================================
  // ACTIVATE / DEACTIVATE TEACHER
  // ==========================================

  const handleTeacherStatusChange = async () => {
    if (!selectedTeacher) return;

    const newStatus: TeacherStatus =
      selectedTeacher.status === "active"
        ? "inactive"
        : "active";

    try {
      setStatusUpdating(true);
      setError("");
      setMessage("");

      const response = await api.patch(
        `/admin/users/${selectedTeacher._id}/status`,
        { status: newStatus }
      );

      setMessage(
        response.data.message ||
          `Teacher ${newStatus === "active" ? "activated" : "deactivated"} successfully.`
      );

      setSelectedTeacher(null);

      await fetchTeachers();
    } catch (err: unknown) {
      const errorMessage =
        (err as {
          response?: { data?: { message?: string } };
        }).response?.data?.message;

      setError(
        errorMessage || "Failed to update teacher status."
      );
    } finally {
      setStatusUpdating(false);
    }
  };

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredTeachers = teachers.filter((teacher) => {
    const searchValue = search.toLowerCase();

    const matchesSearch =
      teacher.name.toLowerCase().includes(searchValue) ||
      teacher.email.toLowerCase().includes(searchValue) ||
      (teacher.phone || "").toLowerCase().includes(searchValue);

    const matchesStatus =
      statusFilter === "all" ||
      teacher.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const activeTeachers = teachers.filter(
    (teacher) => teacher.status === "active"
  ).length;

  const inactiveTeachers = teachers.filter(
    (teacher) => teacher.status === "inactive"
  ).length;

  // ==========================================
  // STATISTIC CARD
  // ==========================================

  const StatCard = ({
    title,
    value,
    icon: Icon,
    color,
    description,
  }: {
    title: string;
    value: number;
    icon: ElementType;
    color: string;
    description?: string;
  }) => (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{title}</p>

          <h2 className="mt-2 text-2xl font-bold text-gray-900">
            {value}
          </h2>

          {description && (
            <p className="mt-1 text-xs text-gray-400">
              {description}
            </p>
          )}
        </div>

        <div className={`rounded-lg p-3 ${color}`}>
          <Icon size={23} />
        </div>
      </div>
    </div>
  );

  // ==========================================
  // TEACHER PROFILE VIEW
  // ==========================================

  if (viewTeacher) {
    const teacher = viewTeacher;
    const stats = teacher.statistics;

    return (
      <div className="space-y-6">
        <Button
          variant="ghost"
          onClick={() => setViewTeacher(null)}
          className="px-2 text-gray-600 hover:text-blue-600"
        >
          <ArrowLeft size={18} />
          Back to Teachers
        </Button>

        {/* PROFILE HEADER */}

        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-100 text-2xl font-bold text-blue-700">
                {teacher.name.charAt(0).toUpperCase()}
              </div>

              <div>
                <h1 className="text-xl font-bold text-gray-900">
                  {teacher.name}
                </h1>

                <p className="mt-1 text-sm text-gray-500">
                  {teacher.email}
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <p className="text-xs text-gray-400">
                    Joined{" "}
                    {teacher.createdAt
                      ? new Date(
                          teacher.createdAt
                        ).toLocaleDateString()
                      : "—"}
                  </p>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      teacher.status === "active"
                        ? "bg-green-100 text-green-700"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {teacher.status === "active"
                      ? "Active"
                      : "Inactive"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-gray-100 pt-5">
            <p className="text-xs text-gray-400">Phone Number</p>
            <p className="mt-1 text-sm font-medium text-gray-800">
              {teacher.phone || "Not provided"}
            </p>
          </div>

          <div className="mt-4">
            <Button
              size="sm"
              variant="outline"
              disabled={statusUpdating}
              onClick={() => setSelectedTeacher(teacher)}
              className={
                teacher.status === "active"
                  ? "border-red-200 text-red-600 hover:bg-red-50"
                  : "border-green-200 text-green-600 hover:bg-green-50"
              }
            >
              <Power size={15} />
              {teacher.status === "active"
                ? "Deactivate Teacher"
                : "Activate Teacher"}
            </Button>
          </div>
        </div>

        {/* TEACHER STATISTICS */}

        <div>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Teaching Overview
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Students"
              value={stats.totalStudents}
              icon={Users}
              color="bg-blue-100 text-blue-600"
              description="Unique students"
            />

            <StatCard
              title="Approved Students"
              value={stats.approvedStudents}
              icon={UserCheck}
              color="bg-green-100 text-green-600"
              description="Students with approved enrollments"
            />

            <StatCard
              title="Assigned Subjects"
              value={stats.totalSubjects}
              icon={BookOpen}
              color="bg-purple-100 text-purple-600"
            />

            <StatCard
              title="Total Enrollments"
              value={stats.totalEnrollments}
              icon={ClipboardList}
              color="bg-orange-100 text-orange-600"
            />
          </div>
        </div>

        {/* ENROLLMENT ANALYTICS */}

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-5">
            <h2 className="font-semibold text-gray-900">
              Enrollment Analytics
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Student enrollment status across assigned subjects.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-lg bg-yellow-50 p-4">
              <p className="text-sm text-yellow-700">
                Pending Enrollments
              </p>
              <p className="mt-2 text-2xl font-bold text-yellow-800">
                {stats.pendingEnrollments}
              </p>
            </div>

            <div className="rounded-lg bg-green-50 p-4">
              <p className="text-sm text-green-700">
                Approved Enrollments
              </p>
              <p className="mt-2 text-2xl font-bold text-green-800">
                {stats.approvedEnrollments}
              </p>
            </div>

            <div className="rounded-lg bg-red-50 p-4">
              <p className="text-sm text-red-700">
                Rejected Enrollments
              </p>
              <p className="mt-2 text-2xl font-bold text-red-800">
                {stats.rejectedEnrollments}
              </p>
            </div>
          </div>
        </div>

        {/* SUBJECT-WISE TRACKING */}

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-200 p-5">
            <h2 className="font-semibold text-gray-900">
              Subject-wise Student Tracking
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Students and enrollment statistics for each assigned subject.
            </p>
          </div>

          {teacher.subjects.length === 0 ? (
            <div className="p-10 text-center">
              <BookOpen
                className="mx-auto mb-2 text-gray-300"
                size={35}
              />
              <p className="font-medium text-gray-600">
                No subjects assigned
              </p>
              <p className="mt-1 text-sm text-gray-400">
                Subjects assigned to this teacher will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-5 py-4">Subject</th>
                    <th className="px-5 py-4">Students</th>
                    <th className="px-5 py-4">Pending</th>
                    <th className="px-5 py-4">Approved</th>
                    <th className="px-5 py-4">Rejected</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {teacher.subjects.map((subject) => (
                    <tr key={subject._id} className="hover:bg-gray-50">
                      <td className="px-5 py-4">
                        <p className="font-medium text-gray-900">
                          {subject.name}
                        </p>
                        <p className="text-xs text-gray-500">
                          {subject.code}
                        </p>
                      </td>

                      <td className="px-5 py-4 font-medium text-gray-700">
                        {subject.totalStudents}
                      </td>

                      <td className="px-5 py-4 text-yellow-700">
                        {subject.pendingEnrollments}
                      </td>

                      <td className="px-5 py-4 text-green-700">
                        {subject.approvedEnrollments}
                      </td>

                      <td className="px-5 py-4 text-red-700">
                        {subject.rejectedEnrollments}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* UNIQUE STUDENT LIST */}

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-200 p-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-gray-900">
                  Students Enrolled Under This Teacher
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  All unique students enrolled in this teacher's subjects.
                </p>
              </div>

              <span className="w-fit rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                {teacher.students?.length || 0} Students
              </span>
            </div>
          </div>

          {!teacher.students || teacher.students.length === 0 ? (
            <div className="p-10 text-center">
              <Users
                className="mx-auto mb-2 text-gray-300"
                size={35}
              />
              <p className="font-medium text-gray-600">
                No students enrolled yet
              </p>
              <p className="mt-1 text-sm text-gray-400">
                Students enrolled in this teacher's subjects will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-5 py-4">Student</th>
                    <th className="px-5 py-4">Email</th>
                    <th className="px-5 py-4">Subjects</th>
                    <th className="px-5 py-4">Enrollments</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {teacher.students.map((student) => (
                    <tr key={student._id} className="hover:bg-gray-50">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-purple-100 font-semibold text-purple-700">
                            {student.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-medium text-gray-900">
                            {student.name}
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {student.email}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-1">
                          {student.enrollments.map((enrollment) => (
                            <span
                              key={enrollment.enrollmentId}
                              className="rounded-md bg-purple-50 px-2 py-1 text-xs text-purple-700"
                            >
                              {enrollment.subjectName}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-1">
                          {student.enrollments.map((enrollment) => (
                            <span
                              key={enrollment.enrollmentId}
                              className={`rounded-full px-2 py-1 text-xs font-medium ${
                                enrollment.status === "approved"
                                  ? "bg-green-100 text-green-700"
                                  : enrollment.status === "pending"
                                    ? "bg-yellow-100 text-yellow-700"
                                    : "bg-red-100 text-red-700"
                              }`}
                            >
                              {enrollment.subjectName}: {enrollment.status}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* SUBJECT-WISE STUDENT DETAILS */}

        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Subject-wise Student Details
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              View the students enrolled in each assigned subject.
            </p>
          </div>

          {teacher.subjects.map((subject) => (
            <div
              key={subject._id}
              className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm"
            >
              <div className="flex flex-col gap-3 border-b border-gray-100 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-semibold text-gray-900">
                    {subject.name}
                  </h3>
                  <p className="mt-1 text-xs text-gray-500">
                    {subject.code} · {subject.totalStudents} students
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-yellow-50 px-3 py-1 text-yellow-700">
                    {subject.pendingEnrollments} Pending
                  </span>
                  <span className="rounded-full bg-green-50 px-3 py-1 text-green-700">
                    {subject.approvedEnrollments} Approved
                  </span>
                  <span className="rounded-full bg-red-50 px-3 py-1 text-red-700">
                    {subject.rejectedEnrollments} Rejected
                  </span>
                </div>
              </div>

              {!subject.students || subject.students.length === 0 ? (
                <p className="p-6 text-center text-sm text-gray-400">
                  No students enrolled in this subject.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                      <tr>
                        <th className="px-5 py-3">Student</th>
                        <th className="px-5 py-3">Email</th>
                        <th className="px-5 py-3">Enrollment Date</th>
                        <th className="px-5 py-3">Enrollment Status</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-100">
                      {subject.students.map((student) => (
                        <tr
                          key={student.enrollmentId}
                          className="hover:bg-gray-50"
                        >
                          <td className="px-5 py-4 font-medium text-gray-900">
                            {student.name}
                          </td>

                          <td className="px-5 py-4 text-gray-600">
                            {student.email}
                          </td>

                          <td className="px-5 py-4 text-gray-500">
                            {student.enrolledAt
                              ? new Date(
                                  student.enrolledAt
                                ).toLocaleDateString()
                              : "—"}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-medium ${
                                student.enrollmentStatus === "approved"
                                  ? "bg-green-100 text-green-700"
                                  : student.enrollmentStatus === "pending"
                                    ? "bg-yellow-100 text-yellow-700"
                                    : "bg-red-100 text-red-700"
                              }`}
                            >
                              {student.enrollmentStatus}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* TEACHING ACTIVITY */}

        <div className="rounded-xl border border-blue-100 bg-blue-50 p-5">
          <div className="flex gap-3">
            <Activity
              className="shrink-0 text-blue-600"
              size={21}
            />
            <div>
              <h3 className="font-semibold text-blue-900">
                Teaching Activity
              </h3>
              <p className="mt-1 text-sm leading-6 text-blue-800">
                These metrics show the teacher's student reach,
                assigned subjects, and enrollment activity.
                A comprehensive teaching performance evaluation
                can later include exam results, student progress,
                attendance, and feedback.
              </p>
            </div>
          </div>
        </div>

        {/* STATUS CONFIRMATION DIALOG */}

        <AlertDialog
          open={!!selectedTeacher}
          onOpenChange={(open) => {
            if (!open && !statusUpdating) {
              setSelectedTeacher(null);
            }
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {selectedTeacher?.status === "active"
                  ? "Deactivate Teacher?"
                  : "Activate Teacher?"}
              </AlertDialogTitle>

              <AlertDialogDescription>
                {selectedTeacher?.status === "active"
                  ? `Are you sure you want to deactivate ${selectedTeacher?.name}? This teacher will no longer be able to access their account.`
                  : `Are you sure you want to activate ${selectedTeacher?.name}? This teacher will regain access to their account.`}
              </AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>
              <AlertDialogCancel disabled={statusUpdating}>
                Cancel
              </AlertDialogCancel>

              <AlertDialogAction
                disabled={statusUpdating}
                onClick={(event) => {
                  event.preventDefault();
                  handleTeacherStatusChange();
                }}
                className={
                  selectedTeacher?.status === "active"
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-green-600 hover:bg-green-700"
                }
              >
                {statusUpdating
                  ? "Updating..."
                  : selectedTeacher?.status === "active"
                    ? "Deactivate"
                    : "Activate"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  // ==========================================
  // MAIN TEACHER MANAGEMENT PAGE
  // ==========================================

  return (
    <div className="space-y-6">
      {/* HEADER */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Teacher Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage teachers, track students, and monitor teaching activity.
          </p>
        </div>

        <Button
          onClick={() => {
            setError("");
            setMessage("");
            setShowModal(true);
          }}
          className="bg-blue-600 text-white hover:bg-blue-700"
        >
          <Plus size={18} />
          Create Teacher
        </Button>
      </div>

      {/* MESSAGES */}

      {message && (
        <div className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {message}
          <button onClick={() => setMessage("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
          <button onClick={() => setError("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {/* OVERVIEW */}

      <div>
        <h2 className="mb-4 text-lg font-semibold text-gray-900">
          Teacher Overview
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Total Teachers"
            value={teachers.length}
            icon={Users}
            color="bg-blue-100 text-blue-600"
          />

          <StatCard
            title="Active Teachers"
            value={activeTeachers}
            icon={UserCheck}
            color="bg-green-100 text-green-600"
          />

          <StatCard
            title="Inactive Teachers"
            value={inactiveTeachers}
            icon={Power}
            color="bg-red-100 text-red-600"
          />

          <StatCard
            title="Total Students"
            value={overview.totalStudents}
            icon={GraduationCap}
            color="bg-purple-100 text-purple-600"
            description="Unique students across teachers"
          />

          <StatCard
            title="Assigned Subjects"
            value={overview.totalSubjects}
            icon={BookOpen}
            color="bg-indigo-100 text-indigo-600"
          />

          <StatCard
            title="Total Enrollments"
            value={overview.totalEnrollments}
            icon={ClipboardList}
            color="bg-orange-100 text-orange-600"
          />

          <StatCard
            title="Pending Enrollments"
            value={overview.pendingEnrollments}
            icon={Activity}
            color="bg-yellow-100 text-yellow-700"
          />

          <StatCard
            title="Approved Enrollments"
            value={overview.approvedEnrollments}
            icon={UserCheck}
            color="bg-emerald-100 text-emerald-600"
          />
        </div>
      </div>

      {/* TEACHER TABLE */}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-200 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-gray-900">
              All Teachers
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              View teacher profiles and their teaching statistics.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            {/* SEARCH */}

            <div className="relative">
              <Search
                size={17}
                className="absolute top-1/2 left-3 -translate-y-1/2 text-gray-400"
              />
              <Input
                type="text"
                placeholder="Search teachers..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 sm:w-56"
              />
            </div>

            {/* SHADCN STATUS FILTER */}

            <Select
              value={statusFilter}
              onValueChange={(value) =>
                setStatusFilter(value as TeacherFilter)
              }
            >
              <SelectTrigger className="w-full sm:w-40">
                <SelectValue placeholder="Filter status" />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="all">All Teachers</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>

            {/* REFRESH */}

            <Button
              onClick={fetchTeachers}
              disabled={loading}
              variant="outline"
              size="icon"
              title="Refresh"
            >
              <RefreshCw
                size={18}
                className={loading ? "animate-spin" : ""}
              />
            </Button>
          </div>
        </div>

        {/* TABLE */}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-5 py-4">Teacher</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Students</th>
                <th className="px-5 py-4">Subjects</th>
                <th className="px-5 py-4">Enrollments</th>
                <th className="px-5 py-4">Joined</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-12 text-center text-gray-500"
                  >
                    Loading teachers...
                  </td>
                </tr>
              ) : filteredTeachers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center">
                    <GraduationCap
                      size={35}
                      className="mx-auto mb-2 text-gray-300"
                    />
                    <p className="font-medium text-gray-600">
                      No teachers found
                    </p>
                    <p className="mt-1 text-xs text-gray-400">
                      Try changing your search or status filter.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredTeachers.map((teacher) => (
                  <tr
                    key={teacher._id}
                    className="transition hover:bg-gray-50"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 font-semibold text-blue-700">
                          {teacher.name.charAt(0).toUpperCase()}
                        </div>

                        <div>
                          <p className="font-medium text-gray-900">
                            {teacher.name}
                          </p>
                          <p className="text-xs text-gray-500">
                            {teacher.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* STATUS BADGE */}

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${
                          teacher.status === "active"
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {teacher.status === "active"
                          ? "Active"
                          : "Inactive"}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span className="font-semibold text-gray-800">
                        {teacher.statistics.totalStudents}
                      </span>
                      <p className="text-xs text-gray-400">
                        {teacher.statistics.approvedStudents} approved
                      </p>
                    </td>

                    <td className="px-5 py-4 font-medium text-gray-700">
                      {teacher.statistics.totalSubjects}
                    </td>

                    <td className="px-5 py-4">
                      <span className="font-semibold text-gray-800">
                        {teacher.statistics.totalEnrollments}
                      </span>
                      <p className="text-xs text-yellow-600">
                        {teacher.statistics.pendingEnrollments} pending
                      </p>
                    </td>

                    <td className="px-5 py-4 text-gray-500">
                      {teacher.createdAt
                        ? new Date(
                            teacher.createdAt
                          ).toLocaleDateString()
                        : "—"}
                    </td>

                    {/* ACTIONS */}

                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          onClick={() => setViewTeacher(teacher)}
                          variant="outline"
                          size="sm"
                          className="border-blue-100 bg-blue-50 text-blue-600 hover:bg-blue-100 hover:text-blue-700"
                        >
                          <Eye size={14} />
                          View
                        </Button>

                        <Button
                          onClick={() => setSelectedTeacher(teacher)}
                          variant="outline"
                          size="sm"
                          className={
                            teacher.status === "active"
                              ? "border-red-200 text-red-600 hover:bg-red-50"
                              : "border-green-200 text-green-600 hover:bg-green-50"
                          }
                        >
                          <Power size={14} />
                          {teacher.status === "active"
                            ? "Deactivate"
                            : "Activate"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {!loading && (
          <div className="border-t border-gray-200 px-6 py-4 text-xs text-gray-500">
            Showing {filteredTeachers.length} of {teachers.length} teachers
          </div>
        )}
      </div>

      {/* CREATE TEACHER MODAL */}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  Create Teacher Account
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Enter the teacher's account details.
                </p>
              </div>

              <Button
                variant="ghost"
                size="icon"
                onClick={closeCreateTeacherModal}
                className="text-gray-500"
              >
                <X size={20} />
              </Button>
            </div>

            <form
              onSubmit={handleSubmit(handleCreateTeacher)}
              className="space-y-4 p-6"
              noValidate
            >
              {/* FULL NAME */}

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Full Name *
                </label>

                <Input
                  type="text"
                  {...register("name")}
                  placeholder="Enter teacher name"
                  aria-invalid={!!formErrors.name}
                  className={
                    formErrors.name ? "border-red-500" : ""
                  }
                />

                {formErrors.name && (
                  <p className="mt-1 text-xs text-red-600">
                    {formErrors.name.message}
                  </p>
                )}
              </div>

              {/* EMAIL */}

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Email Address *
                </label>

                <Input
                  type="email"
                  {...register("email")}
                  placeholder="teacher@example.com"
                  aria-invalid={!!formErrors.email}
                  className={
                    formErrors.email ? "border-red-500" : ""
                  }
                />

                {formErrors.email && (
                  <p className="mt-1 text-xs text-red-600">
                    {formErrors.email.message}
                  </p>
                )}
              </div>

              {/* PASSWORD */}

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Password *
                </label>

                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    {...register("password")}
                    placeholder="Minimum 8 characters"
                    aria-invalid={!!formErrors.password}
                    className={`pr-10 ${
                      formErrors.password ? "border-red-500" : ""
                    }`}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-gray-500"
                  >
                    {showPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>

                {formErrors.password && (
                  <p className="mt-1 text-xs text-red-600">
                    {formErrors.password.message}
                  </p>
                )}
              </div>

              {/* PHONE */}

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Phone Number
                </label>

                <Input
                  type="tel"
                  {...register("phone")}
                  placeholder="Enter 10-digit mobile number"
                  maxLength={10}
                  inputMode="numeric"
                  aria-invalid={!!formErrors.phone}
                  className={
                    formErrors.phone ? "border-red-500" : ""
                  }
                />

                {formErrors.phone && (
                  <p className="mt-1 text-xs text-red-600">
                    {formErrors.phone.message}
                  </p>
                )}
              </div>

              <div className="rounded-lg bg-blue-50 p-3 text-xs text-blue-700">
                Teacher accounts are created by the Super Admin and do not require student registration approval.
              </div>

              {/* FORM BUTTONS */}

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeCreateTeacherModal}
                >
                  Cancel
                </Button>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-blue-600 text-white hover:bg-blue-700"
                >
                  {submitting ? "Creating..." : "Create Teacher"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STATUS CONFIRMATION DIALOG */}

      <AlertDialog
        open={!!selectedTeacher}
        onOpenChange={(open) => {
          if (!open && !statusUpdating) {
            setSelectedTeacher(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {selectedTeacher?.status === "active"
                ? "Deactivate Teacher?"
                : "Activate Teacher?"}
            </AlertDialogTitle>

            <AlertDialogDescription>
              {selectedTeacher?.status === "active"
                ? `Are you sure you want to deactivate ${selectedTeacher?.name}? This teacher will no longer be able to access their account.`
                : `Are you sure you want to activate ${selectedTeacher?.name}? This teacher will regain access to their account.`}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={statusUpdating}>
              Cancel
            </AlertDialogCancel>

            <AlertDialogAction
              disabled={statusUpdating}
              onClick={(event) => {
                event.preventDefault();
                handleTeacherStatusChange();
              }}
              className={
                selectedTeacher?.status === "active"
                  ? "bg-red-600 hover:bg-red-700"
                  : "bg-green-600 hover:bg-green-700"
              }
            >
              {statusUpdating
                ? "Updating..."
                : selectedTeacher?.status === "active"
                  ? "Deactivate"
                  : "Activate"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default TeachersPage;
