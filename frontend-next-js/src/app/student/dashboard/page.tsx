"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  BookOpen,
  GraduationCap,
  ClipboardCheck,
  CalendarDays,
  Clock,
  ArrowRight,
  FileText,
  Video,
  MessageCircle,
  Sparkles,
  Target,
  BookMarked,
  Users,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface StudentUser {
  name?: string;
  email?: string;
}

const quickActions = [
  {
    title: "My Courses",
    description: "Continue your learning journey",
    href: "/student/courses",
    icon: BookOpen,
  },
  {
    title: "Study Materials",
    description: "Access your learning resources",
    href: "/student/materials",
    icon: FileText,
  },
  {
    title: "Exams & Results",
    description: "View exams and results",
    href: "/student/exams",
    icon: ClipboardCheck,
  },
  {
    title: "Meetings",
    description: "Check your scheduled classes",
    href: "/student/meetings",
    icon: Video,
  },
];

export default function StudentDashboard() {
  const router = useRouter();

  const [student, setStudent] = useState<StudentUser | null>(null);

  useEffect(() => {
    try {
      const storedUser = localStorage.getItem("user");

      if (storedUser) {
        setStudent(JSON.parse(storedUser));
      }
    } catch {
      setStudent(null);
    }
  }, []);

  const studentName = student?.name?.trim() || "Student";

  const stats = [
    {
      title: "Enrolled Courses",
      value: "—",
      description: "Your active courses",
      icon: BookOpen,
      color: "text-blue-600",
      background: "bg-blue-100",
    },
    {
      title: "Completed Courses",
      value: "—",
      description: "Courses completed",
      icon: GraduationCap,
      color: "text-green-600",
      background: "bg-green-100",
    },
    {
      title: "Pending Exams",
      value: "—",
      description: "Exams awaiting completion",
      icon: ClipboardCheck,
      color: "text-orange-600",
      background: "bg-orange-100",
    },
    {
      title: "Upcoming Meetings",
      value: "—",
      description: "Your scheduled classes",
      icon: CalendarDays,
      color: "text-purple-600",
      background: "bg-purple-100",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl space-y-8 p-4 sm:p-6 lg:p-8">

        {/* Welcome Banner */}
        <Card className="relative overflow-hidden border-0 bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-600 text-white shadow-lg">
          <CardContent className="relative z-10 flex flex-col justify-between gap-6 p-6 sm:p-8 md:flex-row md:items-center">
            <div className="max-w-2xl">
              <Badge
                variant="secondary"
                className="mb-4 border border-white/20 bg-white/15 text-white hover:bg-white/20"
              >
                <Sparkles className="mr-2 h-3.5 w-3.5" />
                YOUR LEARNING SPACE
              </Badge>

              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Welcome back, {studentName}! 👋
              </h1>

              <p className="mt-3 text-sm leading-6 text-blue-100 sm:text-base">
                Every step you take brings you closer to your goals.
                Continue learning, explore your courses and track your progress.
              </p>

              <Button
                className="mt-6 bg-white text-blue-700 hover:bg-blue-50"
                onClick={() => router.push("/student/courses")}
              >
                Explore My Courses
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>

            <div className="hidden md:block">
              <GraduationCap
                className="h-36 w-36 text-white/20"
                strokeWidth={1}
              />
            </div>
          </CardContent>

          <div className="pointer-events-none absolute -right-12 -top-16 h-64 w-64 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute -bottom-28 right-32 h-64 w-64 rounded-full bg-white/10" />
        </Card>

        {/* Learning Overview */}
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-800">
              Learning Overview
            </h2>
            <p className="text-sm text-muted-foreground">
              A quick look at your learning activity
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => {
              const Icon = stat.icon;

              return (
                <Card
                  key={stat.title}
                  className="transition-shadow hover:shadow-md"
                >
                  <CardContent className="flex items-center justify-between p-5">
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-muted-foreground">
                        {stat.title}
                      </p>

                      <p className="text-3xl font-bold tracking-tight text-slate-800">
                        {stat.value}
                      </p>

                      <p className="text-xs text-muted-foreground">
                        {stat.description}
                      </p>
                    </div>

                    <div className={`rounded-xl p-3 ${stat.background}`}>
                      <Icon className={`h-6 w-6 ${stat.color}`} />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Main Dashboard Content */}
        <div className="grid gap-6 lg:grid-cols-3">

          {/* Continue Learning */}
          <section className="space-y-4 lg:col-span-2">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-800">
                  Continue Learning
                </h2>
                <p className="text-sm text-muted-foreground">
                  Pick up where you left off
                </p>
              </div>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.push("/student/courses")}
              >
                View all
                <ArrowRight className="ml-1 h-4 w-4" />
              </Button>
            </div>

            <Card className="flex min-h-72 items-center justify-center border-dashed">
              <CardContent className="flex flex-col items-center px-6 py-10 text-center">
                <div className="rounded-full bg-blue-100 p-4">
                  <BookMarked className="h-8 w-8 text-blue-600" />
                </div>

                <CardTitle className="mt-4 text-lg">
                  Your learning journey starts here
                </CardTitle>

                <CardDescription className="mt-2 max-w-sm leading-6">
                  Your enrolled courses and learning progress will appear here
                  once your course data is connected.
                </CardDescription>

                <Button
                  className="mt-5"
                  onClick={() => router.push("/student/courses")}
                >
                  Browse Courses
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          </section>

          {/* Right Column */}
          <div className="space-y-6">

            {/* Learning Goals */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-indigo-100 p-2.5">
                    <Target className="h-5 w-5 text-indigo-700" />
                  </div>

                  <div>
                    <CardTitle className="text-base">
                      Learning Goals
                    </CardTitle>
                    <CardDescription>
                      Stay focused and keep growing
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent>
                <div className="rounded-lg bg-indigo-50 p-4">
                  <p className="text-sm font-semibold text-indigo-900">
                    Small steps, big achievements!
                  </p>

                  <p className="mt-2 text-xs leading-5 text-indigo-700">
                    Set aside some time every day to learn something new and
                    improve your skills.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Upcoming Schedule */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="h-5 w-5 text-blue-600" />
                    <CardTitle className="text-base">
                      Upcoming Schedule
                    </CardTitle>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => router.push("/student/meetings")}
                  >
                    View all
                  </Button>
                </div>

                <CardDescription>
                  Your upcoming learning activities
                </CardDescription>
              </CardHeader>

              <CardContent>
                <div className="flex flex-col items-center py-5 text-center">
                  <div className="rounded-full bg-slate-100 p-3">
                    <Clock className="h-6 w-6 text-slate-500" />
                  </div>

                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    No schedule displayed yet
                  </p>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Upcoming exams and meetings will appear here.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Quick Access */}
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-bold text-slate-800">
              Quick Access
            </h2>
            <p className="text-sm text-muted-foreground">
              Everything you need to keep learning
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {quickActions.map((action) => {
              const Icon = action.icon;

              return (
                <Card
                  key={action.title}
                  className="transition-all hover:-translate-y-1 hover:border-blue-200 hover:shadow-md"
                >
                  <CardContent className="flex items-center gap-4 p-5">
                    <div className="rounded-xl bg-blue-100 p-3">
                      <Icon className="h-6 w-6 text-blue-700" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-slate-800">
                        {action.title}
                      </h3>

                      <p className="mt-1 text-xs leading-5 text-muted-foreground">
                        {action.description}
                      </p>
                    </div>

                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Open ${action.title}`}
                      onClick={() => router.push(action.href)}
                    >
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Contact Teacher */}
        <Card className="border-blue-100 bg-blue-50/70">
          <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-100 p-3">
                <Users className="h-6 w-6 text-blue-700" />
              </div>

              <div>
                <h3 className="font-semibold text-blue-950">
                  Need help with your studies?
                </h3>

                <p className="mt-1 text-sm text-blue-700">
                  Connect with your teachers and get the support you need.
                </p>
              </div>
            </div>

            <Button
              className="shrink-0"
              onClick={() => router.push("/student/chat")}
            >
              <MessageCircle className="mr-2 h-4 w-4" />
              Contact Teacher
            </Button>
          </CardContent>
        </Card>

      </div>
    </div>
  );
}