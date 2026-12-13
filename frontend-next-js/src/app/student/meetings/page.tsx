
"use client";

import { useEffect, useMemo, useState } from "react";
import api from "@/services/api";

import {
  CalendarDays,
  Clock,
  Video,
  Users,
  Search,
  ExternalLink,
  PlayCircle,
  CheckCircle2,
  XCircle,
  Loader2,
  BookOpen,
  User,
  CalendarCheck,
  Radio,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface Subject {
  _id: string;
  name: string;
  code?: string;
}

interface Teacher {
  _id: string;
  name: string;
  email?: string;
}

interface Meeting {
  _id: string;
  title: string;
  description?: string;
  subject: Subject | string;
  createdBy: Teacher | string;
  meetingLink: string;
  startTime: string;
  endTime: string;
  status: "scheduled" | "live" | "completed" | "cancelled";
  createdAt?: string;
}

type MeetingFilter = "all" | "upcoming" | "live" | "completed";

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

const formatDate = (date: string) => {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Invalid date";
  }

  return parsedDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTime = (date: string) => {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "--:--";
  }

  return parsedDate.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const getSubjectName = (subject: Meeting["subject"]) => {
  if (typeof subject === "object" && subject !== null) {
    return subject.name || "Subject";
  }

  return "Subject";
};

const getTeacherName = (teacher: Meeting["createdBy"]) => {
  if (typeof teacher === "object" && teacher !== null) {
    return teacher.name || "Teacher";
  }

  return "Teacher";
};

const getMeetingDuration = (meeting: Meeting) => {
  const start = new Date(meeting.startTime).getTime();
  const end = new Date(meeting.endTime).getTime();

  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return "Duration unavailable";
  }

  const minutes = Math.round((end - start) / 60000);

  if (minutes <= 0) {
    return "Duration unavailable";
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours && remainingMinutes) {
    return `${hours} hr ${remainingMinutes} min`;
  }

  if (hours) {
    return `${hours} hr`;
  }

  return `${remainingMinutes} min`;
};

const getMeetingCategory = (
  meeting: Meeting
): "upcoming" | "live" | "completed" => {
  const now = Date.now();
  const start = new Date(meeting.startTime).getTime();
  const end = new Date(meeting.endTime).getTime();

  if (meeting.status === "live") {
    return "live";
  }

  if (meeting.status === "completed") {
    return "completed";
  }

  if (meeting.status === "scheduled" && start > now) {
    return "upcoming";
  }

  if (meeting.status === "scheduled" && start <= now && end >= now) {
    return "live";
  }

  return "completed";
};

// --------------------------------------------------
// MAIN PAGE
// --------------------------------------------------

export default function StudentMeetingsPage() {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<MeetingFilter>("all");

  // --------------------------------------------------
  // FETCH MEETINGS
  // --------------------------------------------------

  const fetchMeetings = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/meetings/student");

      const data = response.data;

      const meetingList = Array.isArray(data)
        ? data
        : data.meetings || data.data || [];

      setMeetings(meetingList);
    } catch (err: any) {
      console.error("Student meetings error:", err);

      setError(
        err.response?.data?.message ||
          "Failed to load meetings. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchMeetings();
  }, []);

  // --------------------------------------------------
  // MEETING STATISTICS
  // --------------------------------------------------

  const statistics = useMemo(() => {
    return {
      total: meetings.length,

      upcoming: meetings.filter(
        (meeting) => getMeetingCategory(meeting) === "upcoming"
      ).length,

      live: meetings.filter(
        (meeting) => getMeetingCategory(meeting) === "live"
      ).length,

      completed: meetings.filter(
        (meeting) => getMeetingCategory(meeting) === "completed"
      ).length,
    };
  }, [meetings]);

  // --------------------------------------------------
  // FILTER AND SEARCH
  // --------------------------------------------------

  const filteredMeetings = useMemo(() => {
    return meetings
      .filter((meeting) => {
        const category = getMeetingCategory(meeting);

        if (filter !== "all" && category !== filter) {
          return false;
        }

        const searchText = search.toLowerCase().trim();

        if (!searchText) {
          return true;
        }

        const subjectName = getSubjectName(meeting.subject);
        const teacherName = getTeacherName(meeting.createdBy);

        return (
          meeting.title.toLowerCase().includes(searchText) ||
          (meeting.description || "")
            .toLowerCase()
            .includes(searchText) ||
          subjectName.toLowerCase().includes(searchText) ||
          teacherName.toLowerCase().includes(searchText)
        );
      })
      .sort(
        (a, b) =>
          new Date(a.startTime).getTime() -
          new Date(b.startTime).getTime()
      );
  }, [meetings, filter, search]);

  // --------------------------------------------------
  // JOIN MEETING
  // --------------------------------------------------

  const joinMeeting = (meeting: Meeting) => {
    if (!meeting.meetingLink) {
      setError("Meeting link is not available.");
      return;
    }

    try {
      const url = new URL(meeting.meetingLink);

      if (
        url.protocol !== "https:" ||
        url.hostname !== "meet.jit.si"
      ) {
        setError("This meeting link is not valid.");
        return;
      }

      window.open(
        url.toString(),
        "_blank",
        "noopener,noreferrer"
      );
    } catch {
      setError("Unable to open the meeting link.");
    }
  };

  // --------------------------------------------------
  // STATUS BADGE
  // --------------------------------------------------

  const getStatusBadge = (meeting: Meeting) => {
    const category = getMeetingCategory(meeting);

    if (category === "live") {
      return (
        <Badge className="gap-1 bg-green-600 hover:bg-green-700">
          <Radio className="h-3 w-3" />
          Live
        </Badge>
      );
    }

    if (category === "upcoming") {
      return (
        <Badge variant="outline" className="gap-1 text-blue-600">
          <Clock className="h-3 w-3" />
          Upcoming
        </Badge>
      );
    }

    return (
      <Badge variant="secondary" className="gap-1">
        <CheckCircle2 className="h-3 w-3" />
        Completed
      </Badge>
    );
  };

  // --------------------------------------------------
  // MEETING CARD
  // --------------------------------------------------

  const renderMeetingCard = (meeting: Meeting) => {
    const category = getMeetingCategory(meeting);

    return (
      <Card
        key={meeting._id}
        className="flex h-full flex-col transition-shadow hover:shadow-md"
      >
        <CardHeader className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
              <Video className="h-5 w-5" />
            </div>

            {getStatusBadge(meeting)}
          </div>

          <div className="space-y-1">
            <CardTitle className="text-lg">
              {meeting.title}
            </CardTitle>

            <CardDescription className="line-clamp-2 min-h-10">
              {meeting.description || "No description provided."}
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="flex flex-1 flex-col gap-4">
          <div className="space-y-3 rounded-lg bg-slate-50 p-3">
            <div className="flex items-center gap-3 text-sm">
              <BookOpen className="h-4 w-4 shrink-0 text-blue-600" />

              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">
                  Subject
                </p>

                <p className="truncate font-medium">
                  {getSubjectName(meeting.subject)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-sm">
              <User className="h-4 w-4 shrink-0 text-blue-600" />

              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">
                  Teacher
                </p>

                <p className="truncate font-medium">
                  {getTeacherName(meeting.createdBy)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-sm">
              <CalendarDays className="h-4 w-4 shrink-0 text-blue-600" />

              <div>
                <p className="text-xs text-muted-foreground">
                  Date
                </p>

                <p className="font-medium">
                  {formatDate(meeting.startTime)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-sm">
              <Clock className="h-4 w-4 shrink-0 text-blue-600" />

              <div>
                <p className="text-xs text-muted-foreground">
                  Time
                </p>

                <p className="font-medium">
                  {formatTime(meeting.startTime)} –{" "}
                  {formatTime(meeting.endTime)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-sm">
              <CalendarCheck className="h-4 w-4 shrink-0 text-blue-600" />

              <div>
                <p className="text-xs text-muted-foreground">
                  Duration
                </p>

                <p className="font-medium">
                  {getMeetingDuration(meeting)}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-auto">
            {category === "live" ? (
              <Button
                className="w-full bg-green-600 hover:bg-green-700"
                onClick={() => joinMeeting(meeting)}
              >
                <PlayCircle className="mr-2 h-4 w-4" />
                Join Meeting
                <ExternalLink className="ml-2 h-4 w-4" />
              </Button>
            ) : category === "upcoming" ? (
              <Button
                className="w-full"
                variant="outline"
                disabled
              >
                <Clock className="mr-2 h-4 w-4" />
                Not Started Yet
              </Button>
            ) : (
              <Button
                className="w-full"
                variant="secondary"
                disabled
              >
                <CheckCircle2 className="mr-2 h-4 w-4" />
                Meeting Completed
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  // --------------------------------------------------
  // LOADING
  // --------------------------------------------------

  if (loading) {
    return (
      <div className="flex min-h-[350px] items-center justify-center gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />

        <p className="text-sm text-muted-foreground">
          Loading your meetings...
        </p>
      </div>
    );
  }

  // --------------------------------------------------
  // MAIN UI
  // --------------------------------------------------

  return (
    <div className="space-y-6">
      {/* HEADER */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">
            My Meetings
          </h1>

          <p className="text-sm text-muted-foreground">
            View your scheduled classes and join live online meetings.
          </p>
        </div>
      </div>

      {/* ERROR */}

      {error && (
        <Alert variant="destructive">
          <XCircle className="h-4 w-4" />

          <AlertTitle>Something went wrong</AlertTitle>

          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* STATISTICS */}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">
                Total Meetings
              </p>

              <p className="text-2xl font-bold tabular-nums">
                {statistics.total}
              </p>
            </div>

            <CalendarDays className="h-8 w-8 text-blue-600" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">
                Upcoming
              </p>

              <p className="text-2xl font-bold tabular-nums">
                {statistics.upcoming}
              </p>
            </div>

            <Clock className="h-8 w-8 text-orange-600" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">
                Live Meetings
              </p>

              <p className="text-2xl font-bold tabular-nums">
                {statistics.live}
              </p>
            </div>

            <Video className="h-8 w-8 text-green-600" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">
                Completed
              </p>

              <p className="text-2xl font-bold tabular-nums">
                {statistics.completed}
              </p>
            </div>

            <CheckCircle2 className="h-8 w-8 text-muted-foreground" />
          </CardContent>
        </Card>
      </div>

      {/* FILTERS */}

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

              <Input
                placeholder="Search meetings, subjects or teachers..."
                className="pl-9"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <Select
              value={filter}
              onValueChange={(value) =>
                setFilter(value as MeetingFilter)
              }
            >
              <SelectTrigger className="w-full sm:w-[190px]">
                <SelectValue placeholder="Filter meetings" />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="all">
                  All Meetings
                </SelectItem>

                <SelectItem value="upcoming">
                  Upcoming
                </SelectItem>

                <SelectItem value="live">
                  Live
                </SelectItem>

                <SelectItem value="completed">
                  Completed
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* MEETINGS LIST */}

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">
              Meeting Schedule
            </h2>

            <p className="text-sm text-muted-foreground">
              {filteredMeetings.length} meeting
              {filteredMeetings.length !== 1 ? "s" : ""} found
            </p>
          </div>
        </div>

        {filteredMeetings.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100">
                {meetings.length === 0 ? (
                  <CalendarDays className="h-7 w-7 text-slate-500" />
                ) : (
                  <Search className="h-7 w-7 text-slate-500" />
                )}
              </div>

              <h3 className="font-semibold">
                {meetings.length === 0
                  ? "No meetings available"
                  : "No matching meetings"}
              </h3>

              <p className="max-w-sm text-sm text-muted-foreground">
                {meetings.length === 0
                  ? "Your teachers have not scheduled any meetings for your approved enrolled subjects yet."
                  : "Try changing your search term or meeting filter."}
              </p>

              {meetings.length > 0 && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearch("");
                    setFilter("all");
                  }}
                >
                  Clear Filters
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredMeetings.map((meeting) =>
              renderMeetingCard(meeting)
            )}
          </div>
        )}
      </div>

      {/* FOOTER INFORMATION */}

      <div className="flex items-start gap-3 rounded-lg border bg-white p-4">
        <Users className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />

        <div className="space-y-1">
          <p className="text-sm font-medium">
            Meeting access information
          </p>

          <p className="text-xs leading-relaxed text-muted-foreground">
            Meetings are displayed based on your approved subject
            enrollments. You can join a meeting when it is live.
            If you cannot see a meeting, contact your teacher.
          </p>
        </div>
      </div>
    </div>
  );
}
