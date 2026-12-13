
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import api from "@/services/api";
import { z } from "zod";

import {
  BookOpen,
  Search,
  RefreshCw,
  GraduationCap,
  Users,
  Clock,
  CheckCircle2,
  XCircle,
  UserRound,
  Filter,
  BookMarked,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";

interface Teacher {
  _id: string;
  name: string;
  email: string;
}

interface Subject {
  _id: string;
  name: string;
  code: string;
  description?: string;
  category: string;
  teacher?: Teacher | null;
  status: "active" | "inactive";
  createdAt?: string;
}

type EnrollmentStatus = "pending" | "approved" | "rejected";

interface Enrollment {
  _id: string;
  subject: Subject | string;
  status: EnrollmentStatus;
  createdAt: string;
}

const enrollmentSchema = z.object({
  subjectId: z.string().min(1, "Please select a subject."),
});

function getResponseData(response: any) {
  return response?.data?.data ?? response?.data;
}

export default function StudentCoursesPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");

  const [loading, setLoading] = useState(true);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchCourses = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [subjectResponse, enrollmentResponse] = await Promise.all([
        api.get("/student/subjects"),
        api.get("/student/enrollments"),
      ]);

      const subjectData = getResponseData(subjectResponse);
      const enrollmentData = getResponseData(enrollmentResponse);

      setSubjects(
        Array.isArray(subjectData?.subjects)
          ? subjectData.subjects
          : Array.isArray(subjectData)
            ? subjectData
            : []
      );

      setEnrollments(
        Array.isArray(enrollmentData?.enrollments)
          ? enrollmentData.enrollments
          : Array.isArray(enrollmentData)
            ? enrollmentData
            : []
      );
    } catch (err: any) {
      console.error("Fetch courses error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to load courses. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  const enrollmentMap = useMemo(() => {
    const map = new Map<string, Enrollment>();

    enrollments.forEach((enrollment) => {
      const subjectId =
        typeof enrollment.subject === "string"
          ? enrollment.subject
          : enrollment.subject?._id;

      if (subjectId) {
        map.set(subjectId, enrollment);
      }
    });

    return map;
  }, [enrollments]);

  const categories = useMemo(
    () =>
      Array.from(
        new Set(subjects.map((subject) => subject.category).filter(Boolean))
      ).sort(),
    [subjects]
  );

  const filteredSubjects = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return subjects.filter((subject) => {
      const matchesSearch =
        subject.name.toLowerCase().includes(searchText) ||
        subject.code.toLowerCase().includes(searchText) ||
        subject.teacher?.name?.toLowerCase().includes(searchText);

      const matchesCategory =
        category === "all" || subject.category === category;

      return matchesSearch && matchesCategory;
    });
  }, [subjects, search, category]);

  const handleEnrollment = async (subjectId: string) => {
    const validation = enrollmentSchema.safeParse({ subjectId });

    if (!validation.success) {
      setError(validation.error.issues[0]?.message || "Invalid subject.");
      return;
    }

    try {
      setEnrollingId(subjectId);
      setError("");
      setSuccess("");

      await api.post("/student/enrollments", validation.data);

      setSuccess("Enrollment request submitted successfully.");

      await fetchCourses();
    } catch (err: any) {
      console.error("Enrollment error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to submit enrollment request."
      );
    } finally {
      setEnrollingId(null);
    }
  };

  const getEnrollmentStatus = (subjectId: string) =>
    enrollmentMap.get(subjectId)?.status;

  const getStatusBadge = (status?: EnrollmentStatus) => {
    if (status === "approved") {
      return (
        <Badge className="gap-1 bg-green-100 text-green-700 hover:bg-green-100">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Approved
        </Badge>
      );
    }

    if (status === "pending") {
      return (
        <Badge className="gap-1 bg-amber-100 text-amber-700 hover:bg-amber-100">
          <Clock className="h-3.5 w-3.5" />
          Pending
        </Badge>
      );
    }

    if (status === "rejected") {
      return (
        <Badge variant="destructive" className="gap-1">
          <XCircle className="h-3.5 w-3.5" />
          Rejected
        </Badge>
      );
    }

    return <Badge variant="outline">Not enrolled</Badge>;
  };

  const approvedCount = enrollments.filter(
    (item) => item.status === "approved"
  ).length;

  const pendingCount = enrollments.filter(
    (item) => item.status === "pending"
  ).length;

  const rejectedCount = enrollments.filter(
    (item) => item.status === "rejected"
  ).length;

  const statistics = [
    {
      label: "Available Subjects",
      value: subjects.length,
      icon: BookOpen,
      color: "text-blue-600",
    },
    {
      label: "Approved",
      value: approvedCount,
      icon: CheckCircle2,
      color: "text-green-600",
    },
    {
      label: "Pending",
      value: pendingCount,
      icon: Clock,
      color: "text-amber-600",
    },
    {
      label: "Rejected",
      value: rejectedCount,
      icon: XCircle,
      color: "text-red-600",
    },
  ];

  return (
    <div className="space-y-8 p-4 md:p-8">
      {/* HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-primary">
            <BookOpen className="h-4 w-4" />
            Learning
          </div>

          <h1 className="text-3xl font-bold tracking-tight">
            My Courses
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            Explore available subjects and manage your enrollment requests.
          </p>
        </div>

        <Button
          variant="outline"
          onClick={fetchCourses}
          disabled={loading}
          className="gap-2"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
          />
          Refresh
        </Button>
      </div>

      {/* STATISTICS */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statistics.map((item) => {
          const Icon = item.icon;

          return (
            <Card key={item.label}>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-sm text-muted-foreground">
                    {item.label}
                  </p>
                  <p className="mt-2 text-3xl font-bold">{item.value}</p>
                </div>

                <Icon className={`h-6 w-6 ${item.color}`} />
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* ALERTS */}
      {error && (
        <Alert variant="destructive">
          <XCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {success && (
        <Alert className="border-green-200 bg-green-50 text-green-800">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <AlertDescription>{success}</AlertDescription>
        </Alert>
      )}

      {/* SEARCH AND FILTER */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by subject, code or teacher..."
                className="pl-10"
              />
            </div>

            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="w-full md:w-64">
                <Filter className="mr-2 h-4 w-4" />
                <SelectValue placeholder="Filter category" />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>

                {categories.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* SUBJECTS */}
      <section>
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold">Available Subjects</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Select a subject to request enrollment.
            </p>
          </div>

          <Badge variant="secondary">
            {filteredSubjects.length} subjects
          </Badge>
        </div>

        {loading ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Card key={index}>
                <CardHeader>
                  <Skeleton className="h-10 w-10 rounded-lg" />
                  <Skeleton className="mt-3 h-5 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </CardHeader>
                <CardContent className="space-y-4">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-10 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredSubjects.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <BookMarked className="h-12 w-12 text-muted-foreground/40" />

              <h3 className="mt-4 text-lg font-semibold">
                No subjects found
              </h3>

              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                {subjects.length === 0
                  ? "There are currently no active subjects available."
                  : "Try changing your search or category filter."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredSubjects.map((subject) => {
              const enrollmentStatus = getEnrollmentStatus(subject._id);

              return (
                <Card
                  key={subject._id}
                  className="flex flex-col transition-shadow hover:shadow-md"
                >
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <GraduationCap className="h-6 w-6" />
                      </div>

                      {getStatusBadge(enrollmentStatus)}
                    </div>

                    <div className="pt-3">
                      <Badge variant="secondary">
                        {subject.category}
                      </Badge>

                      <CardTitle className="mt-3 text-lg">
                        {subject.name}
                      </CardTitle>

                      <CardDescription>
                        Subject Code: {subject.code}
                      </CardDescription>
                    </div>
                  </CardHeader>

                  <CardContent className="flex flex-1 flex-col">
                    <p className="min-h-10 text-sm leading-6 text-muted-foreground">
                      {subject.description ||
                        "Explore this subject and improve your knowledge."}
                    </p>

                    <div className="mt-5 space-y-3 border-t pt-4">
                      <div className="flex items-center gap-3">
                        <UserRound className="h-4 w-4 text-muted-foreground" />

                        <div>
                          <p className="text-sm font-medium">
                            {subject.teacher?.name || "Teacher not assigned"}
                          </p>

                          {subject.teacher?.email && (
                            <p className="text-xs text-muted-foreground">
                              {subject.teacher.email}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 text-sm text-muted-foreground">
                        <Users className="h-4 w-4" />
                        Instructor-led subject
                      </div>
                    </div>

                    <div className="mt-auto pt-6">
                      {enrollmentStatus === "approved" ? (
                        <Button
                          disabled
                          className="w-full gap-2"
                          variant="secondary"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Enrolled
                        </Button>
                      ) : enrollmentStatus === "pending" ? (
                        <Button
                          disabled
                          variant="outline"
                          className="w-full gap-2"
                        >
                          <Clock className="h-4 w-4" />
                          Request Pending
                        </Button>
                      ) : enrollmentStatus === "rejected" ? (
                        <Button
                          disabled
                          variant="outline"
                          className="w-full gap-2"
                        >
                          <XCircle className="h-4 w-4" />
                          Request Rejected
                        </Button>
                      ) : (
                        <Button
                          onClick={() => handleEnrollment(subject._id)}
                          disabled={enrollingId !== null}
                          className="w-full gap-2"
                        >
                          {enrollingId === subject._id ? (
                            <RefreshCw className="h-4 w-4 animate-spin" />
                          ) : (
                            <BookOpen className="h-4 w-4" />
                          )}

                          {enrollingId === subject._id
                            ? "Submitting..."
                            : "Request Enrollment"}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
