
"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import Link from "next/link";
import api from "@/services/api";

import {
  BookOpen,
  Users,
  ClipboardList,
  CalendarDays,
  Clock,
  ArrowUpRight,
  GraduationCap,
  BookMarked,
  CalendarCheck,
  AlertCircle,
  RefreshCw,
  ChevronRight,
  CalendarClock,
  Layers3,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

// Types
interface DashboardStats {
  totalSubjects: number;
  totalStudents: number;
  activeExams: number;
  upcomingExams: number;
}

interface Subject {
  _id: string;
  name: string;
  code: string;
  category: string;
}

interface UpcomingExam {
  _id: string;
  title: string;
  subject?: {
    name: string;
    code: string;
  };
  startDate: string;
  endDate: string;
  duration: number;
  totalMarks: number;
}

interface DashboardResponse {
  success: boolean;
  stats: DashboardStats;
  subjects: Subject[];
  upcomingExams: UpcomingExam[];
}

export default function TeacherDashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    totalSubjects: 0,
    totalStudents: 0,
    activeExams: 0,
    upcomingExams: 0,
  });

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [upcomingExams, setUpcomingExams] = useState<UpcomingExam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch dashboard data
  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get<DashboardResponse>(
        "/teacher/dashboard-stats"
      );

      setStats(response.data.stats);
      setSubjects(response.data.subjects);
      setUpcomingExams(response.data.upcomingExams);
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        setError(
          error.response?.data?.message ||
            "Failed to load dashboard information."
        );
      } else {
        setError("Something went wrong while loading the dashboard.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  // Format date
  const formatDate = (date: string) => {
    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Date unavailable";
    }

    return parsedDate.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  // Current date
  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // Statistics
  const statCards = [
    {
      title: "Total Subjects",
      value: stats.totalSubjects,
      description: "Assigned to your account",
      icon: BookOpen,
      iconStyle:
        "bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400",
    },
    {
      title: "Total Students",
      value: stats.totalStudents,
      description: "Across your subjects",
      icon: Users,
      iconStyle:
        "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400",
    },
    {
      title: "Active Exams",
      value: stats.activeExams,
      description: "Currently running",
      icon: ClipboardList,
      iconStyle:
        "bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-400",
    },
    {
      title: "Upcoming Exams",
      value: stats.upcomingExams,
      description: "Scheduled examinations",
      icon: CalendarDays,
      iconStyle:
        "bg-orange-50 text-orange-600 dark:bg-orange-950/50 dark:text-orange-400",
    },
  ];

  // Loading screen
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-52 animate-pulse rounded-2xl bg-muted" />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-32 animate-pulse rounded-xl bg-muted"
            />
          ))}
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <div className="h-80 animate-pulse rounded-xl bg-muted" />
          <div className="h-80 animate-pulse rounded-xl bg-muted" />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-7 pb-8">
      {/* Page Heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>Teacher Workspace</span>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="text-foreground">Dashboard</span>
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            Dashboard
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Welcome back! Here&apos;s an overview of your teaching activities.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm text-muted-foreground">
          <CalendarDays className="h-4 w-4" />
          {today}
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 shrink-0 text-destructive" />
            <p className="text-sm text-destructive">{error}</p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchDashboard}
            className="gap-2 self-start sm:self-auto"
          >
            <RefreshCw className="h-4 w-4" />
            Try Again
          </Button>
        </div>
      )}

      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl border bg-gradient-to-r from-slate-950 via-slate-900 to-blue-950 px-6 py-8 text-white shadow-sm sm:px-8 sm:py-10">
        <div className="relative z-10 max-w-2xl">
          <Badge className="mb-4 border border-white/20 bg-white/10 text-white hover:bg-white/10">
            <GraduationCap className="mr-1.5 h-3.5 w-3.5" />
            Teacher Workspace
          </Badge>

          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Make every lesson count.
          </h2>

          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">
            Manage your assigned subjects, monitor student activity and
            stay on top of your upcoming examinations — all in one place.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              asChild
              className="bg-white text-slate-950 hover:bg-slate-100"
            >
              <Link href="/teacher/subjects">
                Explore My Subjects
                <ArrowUpRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="pointer-events-none absolute -right-16 -top-24 h-80 w-80 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-5 -top-14 h-60 w-60 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -bottom-36 right-48 h-72 w-72 rounded-full border border-white/5" />

        <GraduationCap className="pointer-events-none absolute bottom-5 right-10 hidden h-36 w-36 text-white/[0.07] lg:block" />
      </div>

      {/* Statistics */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            At a glance
          </h2>
          <p className="text-sm text-muted-foreground">
            Your teaching statistics and current workload.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {statCards.map((card) => {
            const Icon = card.icon;

            return (
              <Card
                key={card.title}
                className="group transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-muted-foreground">
                      {card.title}
                    </p>

                    <div className={`rounded-xl p-2.5 ${card.iconStyle}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>

                  <div className="mt-4">
                    <p className="text-3xl font-bold tracking-tight tabular-nums">
                      {card.value}
                    </p>

                    <p className="mt-1 text-xs text-muted-foreground">
                      {card.description}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Quick Navigation */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            Quick access
          </h2>
          <p className="text-sm text-muted-foreground">
            Navigate to your frequently used sections.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Link
            href="/teacher/subjects"
            className="group flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-muted/40"
          >
            <div className="rounded-lg bg-blue-50 p-2.5 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
              <BookMarked className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">My Subjects</p>
              <p className="text-xs text-muted-foreground">View subjects</p>
            </div>
            <ArrowUpRight className="hidden h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 sm:block" />
          </Link>

          <Link
            href="/teacher/students"
            className="group flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-muted/40"
          >
            <div className="rounded-lg bg-emerald-50 p-2.5 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
              <Users className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">Students</p>
              <p className="text-xs text-muted-foreground">Student overview</p>
            </div>
            <ArrowUpRight className="hidden h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 sm:block" />
          </Link>

          <Link
            href="/teacher/exams"
            className="group flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-muted/40"
          >
            <div className="rounded-lg bg-violet-50 p-2.5 text-violet-600 dark:bg-violet-950/50 dark:text-violet-400">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">Examinations</p>
              <p className="text-xs text-muted-foreground">Manage exams</p>
            </div>
            <ArrowUpRight className="hidden h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 sm:block" />
          </Link>

          <Link
            href="/teacher/meetings"
            className="group flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-muted/40"
          >
            <div className="rounded-lg bg-orange-50 p-2.5 text-orange-600 dark:bg-orange-950/50 dark:text-orange-400">
              <CalendarCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">Meetings</p>
              <p className="text-xs text-muted-foreground">View meetings</p>
            </div>
            <ArrowUpRight className="hidden h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 sm:block" />
          </Link>
        </div>
      </section>

      {/* Main Content */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        {/* Assigned Subjects */}
        <Card className="h-full">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Layers3 className="h-5 w-5 text-primary" />
                My Subjects
              </CardTitle>

              <CardDescription className="mt-1">
                Your currently assigned subjects.
              </CardDescription>
            </div>

            <Button variant="outline" size="sm" asChild>
              <Link href="/teacher/subjects">
                View All
                <ArrowUpRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>

          <Separator className="my-0" />

          <CardContent className="pt-5">
            {subjects.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {subjects.map((subject, index) => {
                  const colors = [
                    "bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400",
                    "bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-400",
                    "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400",
                    "bg-orange-50 text-orange-600 dark:bg-orange-950/50 dark:text-orange-400",
                  ];

                  return (
                    <div
                      key={subject._id}
                      className="group rounded-xl border bg-card p-4 transition-all duration-200 hover:border-primary/40 hover:shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className={`rounded-lg p-2 ${colors[index % colors.length]}`}
                        >
                          <BookOpen className="h-5 w-5" />
                        </div>

                        <Badge variant="secondary" className="font-mono text-xs">
                          {subject.code}
                        </Badge>
                      </div>

                      <h3 className="mt-4 line-clamp-1 font-semibold">
                        {subject.name}
                      </h3>

                      <p className="mt-1 text-xs text-muted-foreground">
                        {subject.category || "General"}
                      </p>

                      <div className="mt-4 flex items-center justify-between border-t pt-3">
                        <span className="text-xs text-muted-foreground">
                          Assigned subject
                        </span>
                        <BookOpen className="h-3.5 w-3.5 text-muted-foreground" />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center">
                <div className="mb-3 rounded-full bg-muted p-4">
                  <BookOpen className="h-7 w-7 text-muted-foreground" />
                </div>

                <p className="font-medium">No subjects assigned</p>

                <p className="mt-1 text-sm text-muted-foreground">
                  Your assigned subjects will appear here.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Upcoming Exams */}
        <Card className="h-full">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <CalendarClock className="h-5 w-5 text-primary" />
                  Upcoming Exams
                </CardTitle>

                <CardDescription className="mt-1">
                  Your scheduled examinations.
                </CardDescription>
              </div>

              <Badge variant="secondary">
                {upcomingExams.length} Scheduled
              </Badge>
            </div>
          </CardHeader>

          <Separator className="my-0" />

          <CardContent className="pt-5">
            {upcomingExams.length > 0 ? (
              <div className="space-y-4">
                {upcomingExams.map((exam, index) => (
                  <div key={exam._id} className="relative flex gap-3">
                    <div className="flex flex-col items-center">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-50 text-orange-600 dark:bg-orange-950/50 dark:text-orange-400">
                        <CalendarDays className="h-4 w-4" />
                      </div>

                      {index !== upcomingExams.length - 1 && (
                        <div className="mt-2 w-px flex-1 bg-border" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 rounded-xl border p-4 transition-colors hover:bg-muted/30">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate font-semibold">
                            {exam.title}
                          </h3>

                          <p className="mt-1 truncate text-sm text-muted-foreground">
                            {exam.subject?.name || "Unknown subject"}
                            {exam.subject?.code
                              ? ` (${exam.subject.code})`
                              : ""}
                          </p>
                        </div>

                        <Badge className="shrink-0 border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-50 dark:border-orange-900 dark:bg-orange-950 dark:text-orange-300">
                          Upcoming
                        </Badge>
                      </div>

                      <div className="mt-4 grid grid-cols-3 gap-2 border-t pt-3">
                        <div>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <CalendarDays className="h-3.5 w-3.5" />
                            Date
                          </div>

                          <p className="mt-1 text-xs font-medium sm:text-sm">
                            {formatDate(exam.startDate)}
                          </p>
                        </div>

                        <div>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="h-3.5 w-3.5" />
                            Duration
                          </div>

                          <p className="mt-1 text-xs font-medium sm:text-sm">
                            {exam.duration} min
                          </p>
                        </div>

                        <div>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <ClipboardList className="h-3.5 w-3.5" />
                            Marks
                          </div>

                          <p className="mt-1 text-xs font-medium sm:text-sm">
                            {exam.totalMarks}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center">
                <div className="mb-3 rounded-full bg-muted p-4">
                  <CalendarDays className="h-7 w-7 text-muted-foreground" />
                </div>

                <p className="font-medium">No upcoming exams</p>

                <p className="mt-1 text-sm text-muted-foreground">
                  Your scheduled examinations will appear here.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
