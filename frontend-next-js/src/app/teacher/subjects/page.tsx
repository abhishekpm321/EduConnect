
"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import Link from "next/link";
import api from "@/services/api";

import {
  BookOpen,
  Search,
  Users,
  ArrowUpRight,
  GraduationCap,
  AlertCircle,
  Layers3,
} from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface Subject {
  _id: string;
  publicId?: string;
  name: string;
  code: string;
  category: string;
  description?: string;
  status: "active" | "inactive";
  studentCount: number;
  createdAt?: string;
}

interface SubjectStats {
  totalSubjects: number;
}

interface SubjectsResponse {
  success: boolean;
  stats: SubjectStats;
  subjects: Subject[];
}

export default function TeacherSubjectsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [stats, setStats] = useState<SubjectStats>({
    totalSubjects: 0,
  });

  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch assigned subjects
  const fetchSubjects = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get<SubjectsResponse>(
        "/teacher/subjects"
      );

      const fetchedSubjects = response.data.subjects || [];

      setSubjects(fetchedSubjects);

      setStats({
        totalSubjects:
          response.data.stats?.totalSubjects ??
          fetchedSubjects.length,
      });
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        setError(
          error.response?.data?.message ||
            "Failed to load your subjects."
        );
      } else {
        setError("Something went wrong while loading subjects.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubjects();
  }, []);

  // Search subjects
  const filteredSubjects = subjects.filter((subject) => {
    const searchTerm = search.toLowerCase();

    return (
      subject.name.toLowerCase().includes(searchTerm) ||
      subject.code.toLowerCase().includes(searchTerm) ||
      (subject.category || "").toLowerCase().includes(searchTerm)
    );
  });

  // Loading screen
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="h-8 w-48 animate-pulse rounded-md bg-muted" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded-md bg-muted" />
        </div>

        <div className="h-28 animate-pulse rounded-xl bg-muted" />

        <div className="grid gap-5 md:grid-cols-2">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-56 animate-pulse rounded-xl bg-muted"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <GraduationCap className="h-4 w-4" />
          Teacher Workspace
        </div>

        <h1 className="mt-2 text-2xl font-bold tracking-tight">
          My Subjects
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Explore your assigned subjects and track enrolled students.
        </p>
      </div>

      {/* Error Message */}
      {error && (
        <div className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 shrink-0 text-destructive" />
            <p className="text-sm text-destructive">{error}</p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchSubjects}
          >
            Try Again
          </Button>
        </div>
      )}

      {/* Subject Overview */}
      <Card className="overflow-hidden">
        <CardContent className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-blue-50 p-4 text-blue-600">
              <BookOpen className="h-7 w-7" />
            </div>

            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Total Assigned Subjects
              </p>

              <h2 className="mt-1 text-3xl font-bold tracking-tight">
                {stats.totalSubjects}
              </h2>

              <p className="mt-1 text-xs text-muted-foreground">
                Subjects assigned by Super Admin
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-lg bg-muted/50 px-4 py-3">
            <Layers3 className="h-5 w-5 text-muted-foreground" />

            <div>
              <p className="text-xs text-muted-foreground">
                Search results
              </p>
              <p className="font-semibold">
                {filteredSubjects.length} subjects
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Search and Subject List */}
      <section className="space-y-5">
        {/* Section Heading */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              Assigned Subjects
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              View subject information and enrolled students.
            </p>
          </div>

          <div className="relative w-full sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

            <Input
              type="search"
              placeholder="Search by name, code or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 pl-9"
            />
          </div>
        </div>

        {/* Subject Cards */}
        {filteredSubjects.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center px-5 py-16 text-center">
              <div className="mb-4 rounded-full bg-muted p-4">
                <BookOpen className="h-8 w-8 text-muted-foreground" />
              </div>

              <h3 className="font-semibold">
                {subjects.length === 0
                  ? "No subjects assigned"
                  : "No matching subjects"}
              </h3>

              <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                {subjects.length === 0
                  ? "Contact the Super Admin to get subjects assigned to your account."
                  : "Try searching with a different subject name, code or category."}
              </p>

              {search && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={() => setSearch("")}
                >
                  Clear Search
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {filteredSubjects.map((subject, index) => {
              const colors = [
                "bg-blue-50 text-blue-600",
                "bg-violet-50 text-violet-600",
                "bg-emerald-50 text-emerald-600",
                "bg-orange-50 text-orange-600",
              ];

              const color = colors[index % colors.length];

              // Use publicId when available; otherwise use MongoDB _id.
              const subjectRouteId =
                subject.publicId || subject._id;

              return (
                <Card
                  key={subject._id}
                  className="group overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
                >
                  <CardHeader className="pb-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className={`rounded-xl p-3 ${color}`}>
                          <BookOpen className="h-5 w-5" />
                        </div>

                        <div className="min-w-0">
                          <CardTitle className="truncate text-base">
                            {subject.name}
                          </CardTitle>

                          <CardDescription className="mt-1">
                            Subject Code: {subject.code}
                          </CardDescription>
                        </div>
                      </div>

                      <Badge variant="secondary" className="shrink-0">
                        {subject.category || "General"}
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent>
                    {/* Description */}
                    <p className="min-h-10 text-sm leading-5 text-muted-foreground">
                      {subject.description ||
                        "No description available for this subject."}
                    </p>

                    {/* Subject Information */}
                    <div className="mt-5 grid grid-cols-2 gap-3 border-t pt-4">
                      <div className="rounded-lg bg-muted/50 p-3">
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Users className="h-4 w-4" />
                          <span className="text-xs">
                            Enrolled Students
                          </span>
                        </div>

                        <p className="mt-2 text-lg font-semibold">
                          {subject.studentCount}
                        </p>
                      </div>

                      <div className="rounded-lg bg-muted/50 p-3">
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <BookOpen className="h-4 w-4" />
                          <span className="text-xs">
                            Subject Status
                          </span>
                        </div>

                        <div className="mt-2">
                          <Badge
                            variant={
                              subject.status === "active"
                                ? "default"
                                : "secondary"
                            }
                          >
                            {subject.status}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    {/* View Details */}
                    <Button
                      asChild
                      variant="outline"
                      className="mt-5 w-full justify-between group-hover:border-primary/40 group-hover:text-primary"
                    >
                      <Link
                        href={`/teacher/subjects/${subjectRouteId}`}
                      >
                        View Subject Details
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Information */}
      <div className="flex items-start gap-3 rounded-xl border bg-muted/30 p-4">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />

        <div>
          <p className="text-sm font-semibold">
            Subject Assignment Information
          </p>

          <p className="mt-1 text-sm text-muted-foreground">
            Subject assignments are managed by the Super Admin.
            You can view your assigned subjects and their related
            information here.
          </p>
        </div>
      </div>
    </div>
  );
}
