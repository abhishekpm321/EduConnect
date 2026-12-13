
"use client";

import { useEffect, useMemo, useState } from "react";
import api from "@/services/api";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

import {
  Users,
  BookOpen,
  UserCheck,
  Search,
  Mail,
  Phone,
  CalendarDays,
  GraduationCap,
  Eye,
  UsersRound,
} from "lucide-react";

interface Student {
  _id: string;
  name: string;
  email: string;
  phone?: string;
}

interface Subject {
  _id: string;
  name: string;
  code?: string;
  category?: string;
}

interface Enrollment {
  _id: string;
  student: Student | null;
  subject: Subject | null;
  status: string;
  createdAt?: string;
  reviewedAt?: string;
}

export default function MyStudentsPage() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [selectedEnrollment, setSelectedEnrollment] =
    useState<Enrollment | null>(null);

  // Fetch students from backend
  useEffect(() => {
    const fetchStudents = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/teacher/students");
        const result = response.data;

        console.log("TEACHER STUDENTS RESPONSE:", result);

        const studentRecords = Array.isArray(result.students)
          ? result.students
          : [];

        const normalizedRecords: Enrollment[] =
          studentRecords.flatMap((student: any) =>
            (student.enrollments || []).map((enrollment: any) => ({
              _id: enrollment.enrollmentId,
              student: {
                _id: student._id,
                name: student.name,
                email: student.email,
                phone: student.phone,
              },
              subject: enrollment.subject || null,
              status: enrollment.status || "",
              createdAt: enrollment.enrollmentDate,
              reviewedAt: enrollment.reviewedAt,
            }))
          );

        setEnrollments(normalizedRecords);
      } catch (err: any) {
        console.error("Teacher students API error:", err);

        setError(
          err.response?.data?.message ||
            "Unable to load your students."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchStudents();
  }, []);

  // Approved enrollments
  const approvedEnrollments = useMemo(
    () =>
      enrollments.filter(
        (item) => item.status?.toLowerCase() === "approved"
      ),
    [enrollments]
  );

  // Unique subjects
  const subjects = useMemo(() => {
    const uniqueSubjects = new Map<string, Subject>();

    approvedEnrollments.forEach((item) => {
      if (item.subject?._id) {
        uniqueSubjects.set(item.subject._id, item.subject);
      }
    });

    return Array.from(uniqueSubjects.values());
  }, [approvedEnrollments]);

  // Unique students
  const uniqueStudents = useMemo(() => {
    const students = new Map<string, Student>();

    approvedEnrollments.forEach((item) => {
      if (item.student?._id) {
        students.set(item.student._id, item.student);
      }
    });

    return Array.from(students.values());
  }, [approvedEnrollments]);

  // Search and subject filter
  const filteredEnrollments = useMemo(() => {
    return approvedEnrollments.filter((item) => {
      const student = item.student;

      if (!student) return false;

      const searchValue = search.toLowerCase();

      const matchesSearch =
        student.name?.toLowerCase().includes(searchValue) ||
        student.email?.toLowerCase().includes(searchValue);

      const matchesSubject =
        selectedSubject === "all" ||
        item.subject?._id === selectedSubject;

      return matchesSearch && matchesSubject;
    });
  }, [approvedEnrollments, search, selectedSubject]);

  // Date formatting
  const formatDate = (date?: string) => {
    if (!date) return "—";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return "—";

    return parsedDate.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // Student initials
  const getInitials = (name?: string) => {
    if (!name) return "ST";

    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
  };

  // Loading
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 md:p-8">
        <div className="mx-auto max-w-7xl space-y-5">
          <div className="h-8 w-48 animate-pulse rounded bg-slate-200" />
          <div className="h-24 animate-pulse rounded-xl bg-white" />
          <div className="h-80 animate-pulse rounded-xl bg-white" />
        </div>
      </div>
    );
  }

  // Error
  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 md:p-8">
        <div className="mx-auto max-w-7xl">
          <Card className="border-red-100 shadow-sm">
            <CardContent className="p-8 text-center">
              <p className="font-medium text-red-700">
                Unable to load students
              </p>
              <p className="mt-2 text-sm text-slate-500">{error}</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <main className="mx-auto max-w-7xl space-y-7 p-5 md:p-8">

        {/* Page Header */}
        <section className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <span>Teacher</span>
            <span>/</span>
            <span className="font-medium text-blue-700">
              My Students
            </span>
          </div>

          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              My Students
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              View students enrolled in your assigned subjects.
            </p>
          </div>
        </section>

        {/* Statistics */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

          {/* Total Students */}
          <Card className="overflow-hidden border-blue-100 bg-white shadow-sm transition-shadow hover:shadow-md">
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  Total Students
                </p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-blue-700">
                  {uniqueStudents.length}
                </p>
                <p className="mt-1 text-xs text-blue-600">
                  Unique enrolled students
                </p>
              </div>

              <div className="rounded-xl bg-blue-50 p-3.5">
                <Users className="h-6 w-6 text-blue-600" />
              </div>
            </CardContent>
            <div className="h-1 bg-blue-500" />
          </Card>

          {/* Assigned Subjects */}
          <Card className="overflow-hidden border-violet-100 bg-white shadow-sm transition-shadow hover:shadow-md">
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  Assigned Subjects
                </p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-violet-700">
                  {subjects.length}
                </p>
                <p className="mt-1 text-xs text-violet-600">
                  Subjects with approved enrollments
                </p>
              </div>

              <div className="rounded-xl bg-violet-50 p-3.5">
                <BookOpen className="h-6 w-6 text-violet-600" />
              </div>
            </CardContent>
            <div className="h-1 bg-violet-500" />
          </Card>

          {/* Approved Enrollments */}
          <Card className="overflow-hidden border-emerald-100 bg-white shadow-sm transition-shadow hover:shadow-md sm:col-span-2 lg:col-span-1">
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  Approved Enrollments
                </p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-emerald-700">
                  {approvedEnrollments.length}
                </p>
                <p className="mt-1 text-xs text-emerald-600">
                  Active student enrollments
                </p>
              </div>

              <div className="rounded-xl bg-emerald-50 p-3.5">
                <UserCheck className="h-6 w-6 text-emerald-600" />
              </div>
            </CardContent>
            <div className="h-1 bg-emerald-500" />
          </Card>

        </section>

        {/* Student Directory */}
        <Card className="overflow-hidden border-slate-200 shadow-sm">

          <CardHeader className="space-y-4 border-b border-slate-100 px-5 py-5 md:px-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle className="text-base font-semibold text-slate-900">
                  Student Directory
                </CardTitle>
                <CardDescription className="mt-1">
                  View and search students enrolled in your subjects.
                </CardDescription>
              </div>

              <div className="hidden rounded-lg bg-blue-50 p-2.5 sm:block">
                <GraduationCap className="h-5 w-5 text-blue-600" />
              </div>
            </div>

            {/* Search and Filter */}
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                <Input
                  placeholder="Search by student name or email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-10 border-slate-200 bg-white pl-9 shadow-none focus-visible:border-blue-400 focus-visible:ring-blue-100"
                />
              </div>

              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition-colors focus:border-blue-400 focus:ring-2 focus:ring-blue-100 sm:w-56"
              >
                <option value="all">All Subjects</option>

                {subjects.map((subject) => (
                  <option key={subject._id} value={subject._id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                Showing{" "}
                <span className="font-semibold text-slate-800">
                  {filteredEnrollments.length}
                </span>{" "}
                enrollment records
              </span>

              <span>
                <span className="font-semibold text-blue-700">
                  {uniqueStudents.length}
                </span>{" "}
                unique students
              </span>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {filteredEnrollments.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
                <div className="mb-4 rounded-full bg-blue-50 p-4">
                  <UsersRound className="h-7 w-7 text-blue-500" />
                </div>

                <h3 className="font-semibold text-slate-800">
                  No students found
                </h3>

                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  {search || selectedSubject !== "all"
                    ? "Try changing your search or subject filter."
                    : "Students will appear here when they are enrolled in your subjects."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50 hover:bg-slate-50">
                      <TableHead className="px-6 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Student
                      </TableHead>

                      <TableHead className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Subject
                      </TableHead>

                      <TableHead className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Enrollment Date
                      </TableHead>

                      <TableHead className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Status
                      </TableHead>

                      <TableHead className="text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Details
                      </TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {filteredEnrollments.map((item) => {
                      const student = item.student;

                      if (!student) return null;

                      return (
                        <TableRow
                          key={item._id}
                          className="transition-colors hover:bg-blue-50/40"
                        >
                          <TableCell className="px-6 py-4">
                            <div className="flex min-w-[200px] items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-blue-100 bg-blue-50 text-xs font-bold text-blue-700">
                                {getInitials(student.name)}
                              </div>

                              <div className="min-w-0">
                                <p className="truncate font-semibold text-slate-900">
                                  {student.name || "Unknown Student"}
                                </p>
                                <p className="mt-1 truncate text-xs text-slate-500">
                                  {student.email || "No email available"}
                                </p>
                              </div>
                            </div>
                          </TableCell>

                          <TableCell>
                            <div>
                              <p className="font-medium text-slate-800">
                                {item.subject?.name || "—"}
                              </p>

                              {item.subject?.code && (
                                <p className="mt-1 text-xs text-slate-500">
                                  {item.subject.code}
                                </p>
                              )}
                            </div>
                          </TableCell>

                          <TableCell className="whitespace-nowrap text-sm text-slate-600">
                            {formatDate(item.createdAt)}
                          </TableCell>

                          <TableCell>
                            <Badge
                              variant="secondary"
                              className="border border-emerald-200 bg-emerald-50 font-medium text-emerald-700 hover:bg-emerald-50"
                            >
                              <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500" />
                              Approved
                            </Badge>
                          </TableCell>

                          <TableCell className="text-right">
                            <button
                              onClick={() => setSelectedEnrollment(item)}
                              className="inline-flex items-center gap-2 rounded-md border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-700 transition-colors hover:border-blue-300 hover:bg-blue-50"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View
                            </button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Student Details Dialog */}
        <Dialog
          open={!!selectedEnrollment}
          onOpenChange={(open) => {
            if (!open) setSelectedEnrollment(null);
          }}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-lg font-semibold text-slate-900">
                Student Details
              </DialogTitle>
              <DialogDescription>
                Student and enrollment information.
              </DialogDescription>
            </DialogHeader>

            {selectedEnrollment?.student && (
              <div className="space-y-5">
                <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full border border-blue-100 bg-blue-50 text-lg font-bold text-blue-700">
                    {getInitials(selectedEnrollment.student.name)}
                  </div>

                  <div>
                    <h3 className="font-semibold text-slate-900">
                      {selectedEnrollment.student.name}
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Student
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="rounded-md bg-blue-50 p-2">
                      <Mail className="h-4 w-4 text-blue-600" />
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">
                        Email Address
                      </p>
                      <p className="mt-1 break-all text-sm font-medium text-slate-800">
                        {selectedEnrollment.student.email || "Not available"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="rounded-md bg-violet-50 p-2">
                      <Phone className="h-4 w-4 text-violet-600" />
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">
                        Phone Number
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-800">
                        {selectedEnrollment.student.phone || "Not available"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="rounded-md bg-indigo-50 p-2">
                      <GraduationCap className="h-4 w-4 text-indigo-600" />
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">
                        Enrolled Subject
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-800">
                        {selectedEnrollment.subject?.name || "Not available"}
                      </p>
                      {selectedEnrollment.subject?.code && (
                        <p className="mt-1 text-xs text-slate-500">
                          {selectedEnrollment.subject.code}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="rounded-md bg-emerald-50 p-2">
                      <CalendarDays className="h-4 w-4 text-emerald-600" />
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">
                        Enrollment Date
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-800">
                        {formatDate(selectedEnrollment.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                    <span className="text-sm text-slate-500">
                      Enrollment Status
                    </span>

                    <Badge
                      variant="secondary"
                      className="border border-emerald-200 bg-emerald-50 text-emerald-700"
                    >
                      Approved
                    </Badge>
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

      </main>
    </div>
  );
}
