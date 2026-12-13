"use client";

import { useEffect, useState, type FormEvent } from "react";
import api from "@/services/api";
import { z } from "zod";

import {
  CalendarDays,
  Clock,
  Video,
  Plus,
  ExternalLink,
  Play,
  CheckCircle,
  XCircle,
  Loader2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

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
  Alert,
  AlertDescription,
  AlertTitle,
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

// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface Subject {
  _id: string;
  name: string;
  code?: string;
}

interface Meeting {
  _id: string;
  title: string;
  description?: string;
  subject: Subject | string;
  meetingLink: string;
  startTime: string;
  endTime: string;
  status: "scheduled" | "live" | "completed" | "cancelled";
}

type MeetingForm = {
  title: string;
  description: string;
  subjectId: string;
  startTime: string;
  endTime: string;
};

interface DateTimePickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  defaultHour: string;
}

// --------------------------------------------------
// DATE HELPERS
// --------------------------------------------------

const pad = (value: number) => String(value).padStart(2, "0");

const toLocalDateTime = (
  date: Date,
  hour: string,
  minute: string
) => {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${hour}:${minute}`;
};

const getSelectedDate = (value: string) => {
  if (!value) return undefined;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? undefined : date;
};

// --------------------------------------------------
// SHADCN DATE AND TIME PICKER
// --------------------------------------------------

function DateTimePicker({
  value,
  onChange,
  placeholder,
  defaultHour,
}: DateTimePickerProps) {
  const selectedDate = getSelectedDate(value);

  const timeParts = value ? value.split("T")[1]?.split(":") : [];

  const selectedHour = timeParts?.[0] || defaultHour;
  const selectedMinute = timeParts?.[1] || "00";

  const handleDateSelect = (date: Date | undefined) => {
    if (!date) return;

    onChange(
      toLocalDateTime(date, selectedHour, selectedMinute)
    );
  };

  const handleTimeChange = (hour: string, minute: string) => {
    if (!selectedDate) return;

    onChange(toLocalDateTime(selectedDate, hour, minute));
  };

  return (
    <div className="space-y-3">
      {/* DATE PICKER */}

      <Popover>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className="w-full justify-start text-left font-normal"
          >
            <CalendarDays className="mr-2 h-4 w-4" />

            {selectedDate
              ? selectedDate.toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })
              : placeholder}
          </Button>
        </PopoverTrigger>

        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={selectedDate}
            onSelect={handleDateSelect}
            disabled={(date) => {
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              return date < today;
            }}
          />
        </PopoverContent>
      </Popover>

      {/* TIME PICKER */}

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">
            Hour
          </Label>

          <Select
            value={selectedHour}
            disabled={!selectedDate}
            onValueChange={(hour) =>
              handleTimeChange(hour, selectedMinute)
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Hour" />
            </SelectTrigger>

            <SelectContent>
              {Array.from({ length: 24 }, (_, index) => {
                const hour = pad(index);

                return (
                  <SelectItem key={hour} value={hour}>
                    {hour}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">
            Minute
          </Label>

          <Select
            value={selectedMinute}
            disabled={!selectedDate}
            onValueChange={(minute) =>
              handleTimeChange(selectedHour, minute)
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Minute" />
            </SelectTrigger>

            <SelectContent>
              {Array.from({ length: 60 }, (_, index) => {
                const minute = pad(index);

                return (
                  <SelectItem key={minute} value={minute}>
                    {minute}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!selectedDate && (
        <p className="text-xs text-muted-foreground">
          Select a date first to choose the time.
        </p>
      )}
    </div>
  );
}

// --------------------------------------------------
// ZOD VALIDATION
// --------------------------------------------------

const meetingSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Meeting title must contain at least 3 characters.")
      .max(100, "Meeting title cannot exceed 100 characters."),

    description: z
      .string()
      .max(500, "Description cannot exceed 500 characters."),

    subjectId: z
      .string()
      .min(1, "Please select a subject."),

    startTime: z
      .string()
      .min(1, "Please select a start date and time."),

    endTime: z
      .string()
      .min(1, "Please select an end date and time."),
  })
  .superRefine((data, context) => {
    const start = new Date(data.startTime);
    const end = new Date(data.endTime);

    if (data.startTime && Number.isNaN(start.getTime())) {
      context.addIssue({
        code: "custom",
        path: ["startTime"],
        message: "Please select a valid start date and time.",
      });
    } else if (
      data.startTime &&
      !Number.isNaN(start.getTime()) &&
      start <= new Date()
    ) {
      context.addIssue({
        code: "custom",
        path: ["startTime"],
        message: "Meeting must be scheduled in the future.",
      });
    }

    if (data.endTime && Number.isNaN(end.getTime())) {
      context.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "Please select a valid end date and time.",
      });
    } else if (
      data.startTime &&
      data.endTime &&
      !Number.isNaN(start.getTime()) &&
      !Number.isNaN(end.getTime()) &&
      end <= start
    ) {
      context.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "End time must be after start time.",
      });
    }
  });

// --------------------------------------------------
// INITIAL FORM
// --------------------------------------------------

const initialForm: MeetingForm = {
  title: "",
  description: "",
  subjectId: "",
  startTime: "",
  endTime: "",
};

// --------------------------------------------------
// MAIN PAGE
// --------------------------------------------------

export default function TeacherMeetingsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState<MeetingForm>(initialForm);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [selectedMeeting, setSelectedMeeting] =
    useState<Meeting | null>(null);

  // --------------------------------------------------
  // FETCH DATA
  // --------------------------------------------------

  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");

      const [subjectResponse, meetingResponse] = await Promise.all([
        api.get("/teacher/subjects"),
        api.get("/meetings/teacher"),
      ]);

      const subjectData = subjectResponse.data;
      const meetingData = meetingResponse.data;

      const subjectList = Array.isArray(subjectData)
        ? subjectData
        : subjectData.subjects || subjectData.data || [];

      const meetingList = Array.isArray(meetingData)
        ? meetingData
        : meetingData.meetings || meetingData.data || [];

      setSubjects(subjectList);
      setMeetings(meetingList);
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          "Failed to load meeting information."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // --------------------------------------------------
  // FORM CHANGE
  // --------------------------------------------------

  const handleChange = (field: keyof MeetingForm, value: string) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: "",
    }));

    setError("");
    setSuccess("");
  };

  // --------------------------------------------------
  // SCHEDULE MEETING
  // --------------------------------------------------

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    const result = meetingSchema.safeParse(form);

    if (!result.success) {
      const fieldErrors: Record<string, string> = {};

      result.error.issues.forEach((issue) => {
        const field = String(issue.path[0]);

        if (!fieldErrors[field]) {
          fieldErrors[field] = issue.message;
        }
      });

      setErrors(fieldErrors);
      return;
    }

    try {
      setSubmitting(true);

      const response = await api.post("/meetings/teacher", {
        title: result.data.title,
        description: result.data.description,
        subjectId: result.data.subjectId,
        startTime: new Date(result.data.startTime).toISOString(),
        endTime: new Date(result.data.endTime).toISOString(),
      });

      setSuccess(
        response.data.message || "Meeting scheduled successfully."
      );

      setForm(initialForm);
      setErrors({});

      await fetchData();
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          "Failed to schedule meeting."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // --------------------------------------------------
  // UPDATE MEETING STATUS
  // --------------------------------------------------

  const updateMeetingStatus = async (
    meeting: Meeting,
    status: "live" | "completed" | "cancelled"
  ) => {
    try {
      setUpdatingId(meeting._id);
      setError("");
      setSuccess("");

      const response = await api.patch(
        `/meetings/${meeting._id}/status`,
        { status }
      );

      setSuccess(
        response.data.message ||
          "Meeting status updated successfully."
      );

      setSelectedMeeting(null);

      await fetchData();

      if (status === "live") {
        window.open(
          meeting.meetingLink,
          "_blank",
          "noopener,noreferrer"
        );
      }
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          "Failed to update meeting status."
      );
    } finally {
      setUpdatingId("");
    }
  };

  // --------------------------------------------------
  // HELPERS
  // --------------------------------------------------

  const getSubjectName = (subject: Meeting["subject"]) => {
    if (typeof subject === "object" && subject !== null) {
      return subject.name;
    }

    return "Subject";
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const formatTime = (date: string) => {
    return new Date(date).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getStatusVariant = (
    status: Meeting["status"]
  ): "default" | "secondary" | "destructive" | "outline" => {
    switch (status) {
      case "scheduled":
        return "outline";
      case "live":
        return "default";
      case "completed":
        return "secondary";
      case "cancelled":
        return "destructive";
      default:
        return "secondary";
    }
  };

  const upcomingMeetings = meetings.filter(
    (meeting) =>
      meeting.status === "scheduled" &&
      new Date(meeting.startTime) >= new Date()
  );

  const liveMeetings = meetings.filter(
    (meeting) => meeting.status === "live"
  );

  const completedMeetings = meetings.filter(
    (meeting) => meeting.status === "completed"
  );

  // --------------------------------------------------
  // LOADING
  // --------------------------------------------------

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center gap-3 p-6">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">
          Loading meetings...
        </p>
      </div>
    );
  }

  // --------------------------------------------------
  // MAIN UI
  // --------------------------------------------------

  return (
    <div className="space-y-6 p-4 md:p-6">
      {/* PAGE HEADER */}

      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">
          Meeting Management
        </h1>

        <p className="text-sm text-muted-foreground">
          Schedule and manage online meetings with your students.
        </p>
      </div>

      {/* ERROR */}

      {error && (
        <Alert variant="destructive">
          <XCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* SUCCESS */}

      {success && (
        <Alert>
          <CheckCircle className="h-4 w-4" />
          <AlertTitle>Success</AlertTitle>
          <AlertDescription>{success}</AlertDescription>
        </Alert>
      )}

      {/* STATISTICS */}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">
                Total Meetings
              </p>
              <p className="text-2xl font-bold tabular-nums">
                {meetings.length}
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
                {upcomingMeetings.length}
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
                {liveMeetings.length}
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
                {completedMeetings.length}
              </p>
            </div>
            <CheckCircle className="h-8 w-8 text-muted-foreground" />
          </CardContent>
        </Card>
      </div>

      {/* SCHEDULE MEETING */}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            Schedule a Meeting
          </CardTitle>

          <CardDescription>
            Create an online meeting for one of your assigned subjects.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="meeting-title">
                  Meeting Title <span className="text-destructive">*</span>
                </Label>

                <Input
                  id="meeting-title"
                  placeholder="Example: React Introduction"
                  value={form.title}
                  onChange={(event) =>
                    handleChange("title", event.target.value)
                  }
                  maxLength={100}
                  aria-invalid={Boolean(errors.title)}
                />

                {errors.title && (
                  <p className="text-sm font-medium text-destructive">
                    {errors.title}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label>
                  Select Subject <span className="text-destructive">*</span>
                </Label>

                <Select
                  value={form.subjectId}
                  onValueChange={(value) =>
                    handleChange("subjectId", value)
                  }
                >
                  <SelectTrigger
                    className="w-full"
                    aria-invalid={Boolean(errors.subjectId)}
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
                  <p className="text-sm font-medium text-destructive">
                    {errors.subjectId}
                  </p>
                )}

                {subjects.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    No assigned subjects found.
                  </p>
                )}
              </div>
            </div>

            {/* DESCRIPTION */}

            <div className="space-y-2">
              <Label htmlFor="meeting-description">
                Description
              </Label>

              <Textarea
                id="meeting-description"
                placeholder="Enter meeting details..."
                value={form.description}
                onChange={(event) =>
                  handleChange("description", event.target.value)
                }
                maxLength={500}
                rows={3}
                aria-invalid={Boolean(errors.description)}
              />

              <div className="flex justify-between">
                {errors.description ? (
                  <p className="text-sm font-medium text-destructive">
                    {errors.description}
                  </p>
                ) : (
                  <span />
                )}

                <p className="text-xs text-muted-foreground">
                  {form.description.length}/500
                </p>
              </div>
            </div>

            {/* START AND END DATE/TIME */}

            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <Label>
                  Start Date and Time{" "}
                  <span className="text-destructive">*</span>
                </Label>

                <DateTimePicker
                  value={form.startTime}
                  onChange={(value) =>
                    handleChange("startTime", value)
                  }
                  placeholder="Select start date"
                  defaultHour="09"
                />

                {errors.startTime && (
                  <p className="text-sm font-medium text-destructive">
                    {errors.startTime}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label>
                  End Date and Time{" "}
                  <span className="text-destructive">*</span>
                </Label>

                <DateTimePicker
                  value={form.endTime}
                  onChange={(value) =>
                    handleChange("endTime", value)
                  }
                  placeholder="Select end date"
                  defaultHour="10"
                />

                {errors.endTime && (
                  <p className="text-sm font-medium text-destructive">
                    {errors.endTime}
                  </p>
                )}
              </div>
            </div>

            {/* SUBMIT */}

            <div className="flex justify-end border-t pt-4">
              <Button
                type="submit"
                disabled={submitting || subjects.length === 0}
              >
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Scheduling...
                  </>
                ) : (
                  <>
                    <Plus className="mr-2 h-4 w-4" />
                    Schedule Meeting
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* MY MEETINGS */}

      <Card>
        <CardHeader>
          <CardTitle>My Meetings</CardTitle>

          <CardDescription>
            View and manage all meetings you have scheduled.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {meetings.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <CalendarDays className="h-12 w-12 text-muted-foreground" />

              <h3 className="font-semibold">
                No meetings yet
              </h3>

              <p className="max-w-sm text-sm text-muted-foreground">
                Schedule your first meeting using the form above.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Meeting</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {meetings.map((meeting) => (
                    <TableRow key={meeting._id}>
                      <TableCell>
                        <div className="space-y-1">
                          <p className="font-medium">
                            {meeting.title}
                          </p>

                          {meeting.description && (
                            <p className="max-w-[200px] truncate text-xs text-muted-foreground">
                              {meeting.description}
                            </p>
                          )}
                        </div>
                      </TableCell>

                      <TableCell>
                        {getSubjectName(meeting.subject)}
                      </TableCell>

                      <TableCell className="whitespace-nowrap">
                        {formatDate(meeting.startTime)}
                      </TableCell>

                      <TableCell className="whitespace-nowrap">
                        {formatTime(meeting.startTime)} –{" "}
                        {formatTime(meeting.endTime)}
                      </TableCell>

                      <TableCell>
                        <Badge variant={getStatusVariant(meeting.status)}>
                          {meeting.status}
                        </Badge>
                      </TableCell>

                      <TableCell>
                        <div className="flex justify-end gap-2">
                          {meeting.status === "scheduled" && (
                            <>
                              <Button
                                size="sm"
                                onClick={() =>
                                  updateMeetingStatus(meeting, "live")
                                }
                                disabled={updatingId === meeting._id}
                              >
                                {updatingId === meeting._id ? (
                                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Play className="mr-1 h-3.5 w-3.5" />
                                )}
                                Start
                              </Button>

                              <Button
                                size="icon"
                                variant="ghost"
                                title="Cancel meeting"
                                aria-label="Cancel meeting"
                                onClick={() =>
                                  setSelectedMeeting(meeting)
                                }
                                disabled={updatingId === meeting._id}
                              >
                                <XCircle className="h-4 w-4 text-destructive" />
                              </Button>
                            </>
                          )}

                          {meeting.status === "live" && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  window.open(
                                    meeting.meetingLink,
                                    "_blank",
                                    "noopener,noreferrer"
                                  )
                                }
                              >
                                <ExternalLink className="mr-1 h-3.5 w-3.5" />
                                Join
                              </Button>

                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  updateMeetingStatus(meeting, "completed")
                                }
                                disabled={updatingId === meeting._id}
                              >
                                <CheckCircle className="mr-1 h-3.5 w-3.5" />
                                Complete
                              </Button>
                            </>
                          )}

                          {(meeting.status === "completed" ||
                            meeting.status === "cancelled") && (
                            <span className="text-xs text-muted-foreground">
                              No actions
                            </span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* CANCEL CONFIRMATION */}

      <AlertDialog
        open={Boolean(selectedMeeting)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedMeeting(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Cancel this meeting?
            </AlertDialogTitle>

            <AlertDialogDescription>
              Are you sure you want to cancel{" "}
              <strong>{selectedMeeting?.title}</strong>?
              Students will no longer see this meeting as an active meeting.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={updatingId !== ""}>
              Keep Meeting
            </AlertDialogCancel>

            <AlertDialogAction
              disabled={updatingId !== ""}
              onClick={(event) => {
                event.preventDefault();

                if (selectedMeeting) {
                  updateMeetingStatus(selectedMeeting, "cancelled");
                }
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {updatingId ? "Cancelling..." : "Yes, Cancel Meeting"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}