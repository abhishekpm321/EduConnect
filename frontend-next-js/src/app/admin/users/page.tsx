
"use client";

import { useEffect, useState } from "react";
import axios from "axios";

import {
  Users as UsersIcon,
  Search,
  UserRound,
  UserCheck,
  UserX,
  CheckCircle,
  XCircle,
  Clock,
  Loader2,
  BookOpen,
  History,
  ClipboardList,
} from "lucide-react";

import api from "@/services/api";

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

interface User {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: "teacher" | "student";
  status: "active" | "inactive";
  approvalStatus: "pending" | "approved" | "rejected";
  createdAt: string;
}

type EnrollmentStatus = "pending" | "approved" | "rejected";
type TabType = "accounts" | "enrollments" | "history";
type StatusFilter = "all" | "pending" | "approved" | "rejected";

interface Student {
  _id: string;
  name: string;
  email: string;
}

interface Subject {
  _id: string;
  name: string;
  code: string;
}

interface Enrollment {
  _id: string;
  student?: Student | null;
  subject?: Subject | null;
  status: EnrollmentStatus;
  createdAt?: string;
}

interface UsersResponse {
  users: User[];
}

interface StatusUpdateResponse {
  message: string;
  user: User;
}

interface EnrollmentsResponse {
  enrollments: Enrollment[];
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }

  return fallback;
}

export default function UsersPage() {
  const [activeTab, setActiveTab] = useState<TabType>("accounts");

  const [users, setUsers] = useState<User[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);

  const [loading, setLoading] = useState(true);
  const [enrollmentsLoading, setEnrollmentsLoading] = useState(true);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [enrollmentError, setEnrollmentError] = useState("");
  const [enrollmentSuccess, setEnrollmentSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [enrollmentSearch, setEnrollmentSearch] = useState("");

  const [processingId, setProcessingId] = useState<string | null>(null);
  const [enrollmentProcessingId, setEnrollmentProcessingId] =
    useState<string | null>(null);

  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [selectedEnrollment, setSelectedEnrollment] =
    useState<Enrollment | null>(null);

  const [enrollmentAction, setEnrollmentAction] =
    useState<EnrollmentStatus | null>(null);

  // Fetch registered users and keep only students
  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get<UsersResponse>("/admin/users");

      const studentUsers = (response.data.users || []).filter(
        (user) => user.role === "student"
      );

      setUsers(studentUsers);
    } catch (error: unknown) {
      setError(getErrorMessage(error, "Unable to load students."));
    } finally {
      setLoading(false);
    }
  };

  // Fetch course enrollments
  const fetchEnrollments = async () => {
    try {
      setEnrollmentsLoading(true);
      setEnrollmentError("");

      const response =
        await api.get<EnrollmentsResponse>("/admin/enrollments");

      setEnrollments(response.data.enrollments || []);
    } catch (error: unknown) {
      setEnrollmentError(
        getErrorMessage(error, "Unable to load enrollment requests.")
      );
    } finally {
      setEnrollmentsLoading(false);
    }
  };

  useEffect(() => {
    void fetchUsers();
    void fetchEnrollments();
  }, []);

  // Open activate/deactivate dialog
  const handleStatusChange = (user: User) => {
    setSelectedUser(user);
    setError("");
    setSuccess("");
  };

  // Activate or deactivate student account
  const confirmStatusChange = async () => {
    if (!selectedUser) return;

    const user = selectedUser;
    const newStatus =
      user.status === "active" ? "inactive" : "active";

    try {
      setProcessingId(user._id);
      setError("");
      setSuccess("");

      const response = await api.patch<StatusUpdateResponse>(
        `/admin/users/${user._id}/status`,
        { status: newStatus }
      );

      setUsers((prevUsers) =>
        prevUsers.map((item) =>
          item._id === user._id
            ? { ...item, status: response.data.user.status }
            : item
        )
      );

      setSuccess(response.data.message);
      setSelectedUser(null);
    } catch (error: unknown) {
      setError(
        getErrorMessage(error, "Unable to update student status.")
      );
    } finally {
      setProcessingId(null);
    }
  };

  // Open enrollment approval dialog
  const handleEnrollmentAction = (
    enrollment: Enrollment,
    newStatus: EnrollmentStatus
  ) => {
    setSelectedEnrollment(enrollment);
    setEnrollmentAction(newStatus);
    setEnrollmentError("");
    setEnrollmentSuccess("");
  };

  // Approve or reject an enrollment
  const confirmEnrollmentAction = async () => {
    if (!selectedEnrollment || !enrollmentAction) return;

    const enrollment = selectedEnrollment;
    const newStatus = enrollmentAction;

    try {
      setEnrollmentProcessingId(enrollment._id);
      setEnrollmentError("");
      setEnrollmentSuccess("");

      await api.patch(
        `/admin/enrollments/${enrollment._id}/status`,
        { status: newStatus }
      );

      setEnrollmentSuccess(
        `Enrollment ${newStatus} successfully.`
      );

      setSelectedEnrollment(null);
      setEnrollmentAction(null);

      await fetchEnrollments();
    } catch (error: unknown) {
      setEnrollmentError(
        getErrorMessage(error, "Unable to update enrollment.")
      );
    } finally {
      setEnrollmentProcessingId(null);
    }
  };

  // Filter student accounts
  const filteredUsers = users.filter((user) => {
    const searchValue = search.toLowerCase();

    const matchesSearch =
      user.name.toLowerCase().includes(searchValue) ||
      user.email.toLowerCase().includes(searchValue);

    const matchesStatus =
      statusFilter === "all" ||
      user.approvalStatus === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Search enrollment records
  const searchEnrollments = (items: Enrollment[]) => {
    const searchValue = enrollmentSearch.toLowerCase();

    return items.filter((item) => {
      return (
        (item.student?.name || "").toLowerCase().includes(searchValue) ||
        (item.student?.email || "").toLowerCase().includes(searchValue) ||
        (item.subject?.name || "").toLowerCase().includes(searchValue) ||
        (item.subject?.code || "").toLowerCase().includes(searchValue)
      );
    });
  };

  const pendingEnrollmentList = searchEnrollments(
    enrollments.filter((item) => item.status === "pending")
  );

  const enrollmentHistoryList = searchEnrollments(
    enrollments.filter(
      (item) =>
        item.status === "approved" || item.status === "rejected"
    )
  );

  // Student statistics
  const totalStudents = users.length;

  const pendingRegistrations = users.filter(
    (user) => user.approvalStatus === "pending"
  ).length;

  const activeStudents = users.filter(
    (user) => user.status === "active"
  ).length;

  const pendingEnrollments = enrollments.filter(
    (item) => item.status === "pending"
  ).length;

  const approvedEnrollments = enrollments.filter(
    (item) => item.status === "approved"
  ).length;

  const rejectedEnrollments = enrollments.filter(
    (item) => item.status === "rejected"
  ).length;

  // Tab styling
  const tabButtonClass = (tab: TabType) =>
    `flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-4 text-sm font-semibold transition ${
      activeTab === tab
        ? "border-blue-600 text-blue-700"
        : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800"
    }`;

  return (
    <div className="space-y-8">

      {/* Page Heading */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Student Management
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Manage student accounts and course enrollment requests.
        </p>
      </div>

      {/* Student Summary Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">Total Students</p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900">
                {totalStudents}
              </h2>
            </div>
            <div className="rounded-lg bg-blue-100 p-3 text-blue-600">
              <UserRound className="h-6 w-6" />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">Active Students</p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900">
                {activeStudents}
              </h2>
            </div>
            <div className="rounded-lg bg-green-100 p-3 text-green-600">
              <UserCheck className="h-6 w-6" />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">
                Pending Registrations
              </p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900">
                {pendingRegistrations}
              </h2>
            </div>
            <div className="rounded-lg bg-orange-100 p-3 text-orange-600">
              <Clock className="h-6 w-6" />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">
                Pending Enrollments
              </p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900">
                {pendingEnrollments}
              </h2>
            </div>
            <div className="rounded-lg bg-yellow-100 p-3 text-yellow-600">
              <BookOpen className="h-6 w-6" />
            </div>
          </div>
        </div>

      </div>

      {/* Tab Navigation */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex min-w-max items-center px-2">

          <button
            type="button"
            onClick={() => setActiveTab("accounts")}
            className={tabButtonClass("accounts")}
          >
            <UsersIcon className="h-4 w-4" />
            Student Accounts
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("enrollments")}
            className={tabButtonClass("enrollments")}
          >
            <ClipboardList className="h-4 w-4" />
            Enrollment Management

            {pendingEnrollments > 0 && (
              <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs text-orange-700">
                {pendingEnrollments}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={tabButtonClass("history")}
          >
            <History className="h-4 w-4" />
            Enrollment History
          </button>

        </div>
      </div>

      {/* Student Accounts Tab */}
      {activeTab === "accounts" && (
        <section className="space-y-5">

          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Student Accounts
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              View registered students and manage their account access.
              Student registration approvals remain in the Approvals page.
            </p>
          </div>

          {success && (
            <div className="rounded-lg bg-green-50 p-4 text-sm text-green-700">
              {success}
            </div>
          )}

          {error && (
            <div className="rounded-lg bg-red-50 p-4 text-sm text-red-600">
              {error}
            </div>
          )}

          {/* Search and Approval Filter */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  id="student-search"
                  name="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student by name or email..."
                  className="w-full rounded-lg border border-slate-300 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <select
                id="status-filter"
                name="statusFilter"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as StatusFilter)
                }
                className="rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
              >
                <option value="all">All Approval Statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>

            </div>
          </div>

          {/* Student Accounts Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

            <div className="border-b border-slate-200 px-6 py-5">
              <h3 className="text-lg font-semibold text-slate-900">
                Registered Students
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Showing {filteredUsers.length} of {users.length} students.
              </p>
            </div>

            {loading ? (
              <div className="flex justify-center py-16">
                <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="py-16 text-center">
                <UsersIcon className="mx-auto mb-3 h-12 w-12 text-slate-300" />
                <h3 className="text-lg font-semibold text-slate-800">
                  No Students Found
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Try changing your search or approval filter.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-6 py-4 font-semibold">Student</th>
                      <th className="px-6 py-4 font-semibold">Email</th>
                      <th className="px-6 py-4 font-semibold">Phone</th>
                      <th className="px-6 py-4 font-semibold">Approval</th>
                      <th className="px-6 py-4 font-semibold">Account</th>
                      <th className="px-6 py-4 font-semibold">Registered</th>
                      <th className="px-6 py-4 text-center font-semibold">
                        Action
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.map((user) => (
                      <tr
                        key={user._id}
                        className="transition hover:bg-slate-50"
                      >
                        <td className="whitespace-nowrap px-6 py-4">
                          <span className="font-medium text-slate-900">
                            {user.name}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600">
                          {user.email}
                        </td>

                        <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600">
                          {user.phone || "Not provided"}
                        </td>

                        <td className="whitespace-nowrap px-6 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              user.approvalStatus === "approved"
                                ? "bg-green-100 text-green-700"
                                : user.approvalStatus === "pending"
                                  ? "bg-yellow-100 text-yellow-700"
                                  : "bg-red-100 text-red-700"
                            }`}
                          >
                            {user.approvalStatus}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-6 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              user.status === "active"
                                ? "bg-green-100 text-green-700"
                                : "bg-red-100 text-red-700"
                            }`}
                          >
                            {user.status}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600">
                          {new Date(user.createdAt).toLocaleDateString()}
                        </td>

                        <td className="whitespace-nowrap px-6 py-4 text-center">
                          <button
                            onClick={() => handleStatusChange(user)}
                            disabled={processingId !== null}
                            title={
                              user.status === "active"
                                ? "Deactivate student"
                                : "Activate student"
                            }
                            className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                              user.status === "active"
                                ? "bg-red-100 text-red-700 hover:bg-red-200"
                                : "bg-green-100 text-green-700 hover:bg-green-200"
                            }`}
                          >
                            {user.status === "active" ? (
                              <>
                                <UserX className="h-4 w-4" />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-4 w-4" />
                                Activate
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

          </div>
        </section>
      )}

      {/* Enrollment Management Tab */}
      {activeTab === "enrollments" && (
        <section className="space-y-5">

          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Enrollment Management
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Review pending student requests to join subjects.
            </p>
          </div>

          {/* Enrollment Statistics */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

            <div className="rounded-xl border border-orange-200 bg-orange-50 p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-orange-700">
                  Pending
                </p>
                <Clock className="h-5 w-5 text-orange-600" />
              </div>
              <h3 className="mt-2 text-2xl font-bold text-orange-800">
                {pendingEnrollments}
              </h3>
            </div>

            <div className="rounded-xl border border-green-200 bg-green-50 p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-green-700">
                  Approved
                </p>
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
              <h3 className="mt-2 text-2xl font-bold text-green-800">
                {approvedEnrollments}
              </h3>
            </div>

            <div className="rounded-xl border border-red-200 bg-red-50 p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-red-700">
                  Rejected
                </p>
                <XCircle className="h-5 w-5 text-red-600" />
              </div>
              <h3 className="mt-2 text-2xl font-bold text-red-800">
                {rejectedEnrollments}
              </h3>
            </div>

          </div>

          {enrollmentSuccess && (
            <div className="rounded-lg bg-green-50 p-4 text-sm text-green-700">
              {enrollmentSuccess}
            </div>
          )}

          {enrollmentError && (
            <div className="rounded-lg bg-red-50 p-4 text-sm text-red-600">
              {enrollmentError}
            </div>
          )}

          {/* Search */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                id="enrollment-search"
                name="enrollmentSearch"
                value={enrollmentSearch}
                onChange={(e) => setEnrollmentSearch(e.target.value)}
                placeholder="Search student or subject..."
                className="w-full rounded-lg border border-slate-300 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          {/* Pending Enrollment Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

            <div className="border-b border-slate-200 px-6 py-5">
              <h3 className="text-lg font-semibold text-slate-900">
                Pending Enrollment Requests
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Showing {pendingEnrollmentList.length} pending requests.
              </p>
            </div>

            {enrollmentsLoading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin" />
                Loading enrollment requests...
              </div>
            ) : pendingEnrollmentList.length === 0 ? (
              <div className="py-16 text-center">
                <BookOpen className="mx-auto mb-3 h-12 w-12 text-slate-300" />
                <h3 className="text-lg font-semibold text-slate-800">
                  No Pending Requests
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  New student enrollment requests will appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-6 py-4 font-semibold">Student</th>
                      <th className="px-6 py-4 font-semibold">Subject</th>
                      <th className="px-6 py-4 font-semibold">Requested On</th>
                      <th className="px-6 py-4 font-semibold">Status</th>
                      <th className="px-6 py-4 text-right font-semibold">
                        Actions
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {pendingEnrollmentList.map((item) => (
                      <tr
                        key={item._id}
                        className="transition hover:bg-slate-50"
                      >
                        <td className="px-6 py-4">
                          <p className="font-medium text-slate-900">
                            {item.student?.name || "Unknown student"}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {item.student?.email || "No email"}
                          </p>
                        </td>

                        <td className="px-6 py-4">
                          <p className="font-medium text-slate-900">
                            {item.subject?.name || "Unknown subject"}
                          </p>
                          <p className="mt-1 font-mono text-xs text-slate-500">
                            {item.subject?.code || "N/A"}
                          </p>
                        </td>

                        <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600">
                          {item.createdAt
                            ? new Date(item.createdAt).toLocaleDateString()
                            : "N/A"}
                        </td>

                        <td className="whitespace-nowrap px-6 py-4">
                          <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700">
                            Pending
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-6 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() =>
                                handleEnrollmentAction(item, "approved")
                              }
                              disabled={enrollmentProcessingId !== null}
                              className="rounded-lg border border-green-500/30 px-3 py-2 text-xs font-semibold text-green-700 transition hover:bg-green-50 disabled:opacity-50"
                            >
                              Approve
                            </button>

                            <button
                              onClick={() =>
                                handleEnrollmentAction(item, "rejected")
                              }
                              disabled={enrollmentProcessingId !== null}
                              className="rounded-lg border border-red-500/30 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                            >
                              Reject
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
        </section>
      )}

      {/* Enrollment History Tab */}
      {activeTab === "history" && (
        <section className="space-y-5">

          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Enrollment History
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              View previously approved and rejected student enrollment requests.
            </p>
          </div>

          {enrollmentError && (
            <div className="rounded-lg bg-red-50 p-4 text-sm text-red-600">
              {enrollmentError}
            </div>
          )}

          {/* History Statistics */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

            <div className="rounded-xl border border-green-200 bg-green-50 p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-green-700">
                  Approved Enrollments
                </p>
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
              <h3 className="mt-2 text-2xl font-bold text-green-800">
                {approvedEnrollments}
              </h3>
            </div>

            <div className="rounded-xl border border-red-200 bg-red-50 p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-red-700">
                  Rejected Enrollments
                </p>
                <XCircle className="h-5 w-5 text-red-600" />
              </div>
              <h3 className="mt-2 text-2xl font-bold text-red-800">
                {rejectedEnrollments}
              </h3>
            </div>

          </div>

          {/* History Search */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                id="history-search"
                name="historySearch"
                value={enrollmentSearch}
                onChange={(e) => setEnrollmentSearch(e.target.value)}
                placeholder="Search student or subject..."
                className="w-full rounded-lg border border-slate-300 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          {/* History Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

            <div className="border-b border-slate-200 px-6 py-5">
              <h3 className="text-lg font-semibold text-slate-900">
                Reviewed Enrollment Requests
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Showing {enrollmentHistoryList.length} reviewed requests.
              </p>
            </div>

            {enrollmentsLoading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin" />
                Loading enrollment history...
              </div>
            ) : enrollmentHistoryList.length === 0 ? (
              <div className="py-16 text-center">
                <History className="mx-auto mb-3 h-12 w-12 text-slate-300" />
                <h3 className="text-lg font-semibold text-slate-800">
                  No Enrollment History
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Approved and rejected enrollment requests will appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-6 py-4 font-semibold">Student</th>
                      <th className="px-6 py-4 font-semibold">Subject</th>
                      <th className="px-6 py-4 font-semibold">Request Date</th>
                      <th className="px-6 py-4 font-semibold">Final Status</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {enrollmentHistoryList.map((item) => (
                      <tr
                        key={item._id}
                        className="transition hover:bg-slate-50"
                      >
                        <td className="px-6 py-4">
                          <p className="font-medium text-slate-900">
                            {item.student?.name || "Unknown student"}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {item.student?.email || "No email"}
                          </p>
                        </td>

                        <td className="px-6 py-4">
                          <p className="font-medium text-slate-900">
                            {item.subject?.name || "Unknown subject"}
                          </p>
                          <p className="mt-1 font-mono text-xs text-slate-500">
                            {item.subject?.code || "N/A"}
                          </p>
                        </td>

                        <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600">
                          {item.createdAt
                            ? new Date(item.createdAt).toLocaleDateString()
                            : "N/A"}
                        </td>

                        <td className="whitespace-nowrap px-6 py-4">
                          {item.status === "approved" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                              <CheckCircle className="h-3.5 w-3.5" />
                              Approved
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-700">
                              <XCircle className="h-3.5 w-3.5" />
                              Rejected
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

          </div>
        </section>
      )}

      {/* Activate / Deactivate Student Dialog */}
      <AlertDialog
        open={selectedUser !== null}
        onOpenChange={(open) => {
          if (!open && processingId === null) {
            setSelectedUser(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {selectedUser?.status === "active"
                ? "Deactivate Student?"
                : "Activate Student?"}
            </AlertDialogTitle>

            <AlertDialogDescription>
              Are you sure you want to{" "}
              <span className="font-semibold">
                {selectedUser?.status === "active"
                  ? "deactivate"
                  : "activate"}
              </span>{" "}
              <span className="font-semibold text-foreground">
                {selectedUser?.name}
              </span>
              ?
              {selectedUser?.status === "active"
                ? " This student will no longer be able to access their account."
                : " This student will be able to access their account again."}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={processingId !== null}>
              Cancel
            </AlertDialogCancel>

            <AlertDialogAction
              disabled={processingId !== null}
              onClick={(event) => {
                event.preventDefault();
                void confirmStatusChange();
              }}
              className={
                selectedUser?.status === "active"
                  ? "bg-red-600 text-white hover:bg-red-700"
                  : ""
              }
            >
              {processingId !== null
                ? "Updating..."
                : selectedUser?.status === "active"
                  ? "Deactivate"
                  : "Activate"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Enrollment Approval Dialog */}
      <AlertDialog
        open={selectedEnrollment !== null}
        onOpenChange={(open) => {
          if (!open && enrollmentProcessingId === null) {
            setSelectedEnrollment(null);
            setEnrollmentAction(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {enrollmentAction === "approved"
                ? "Approve Enrollment?"
                : "Reject Enrollment?"}
            </AlertDialogTitle>

            <AlertDialogDescription>
              Are you sure you want to{" "}
              <span className="font-semibold">
                {enrollmentAction}
              </span>{" "}
              the enrollment request for{" "}
              <span className="font-semibold text-foreground">
                {selectedEnrollment?.student?.name || "this student"}
              </span>{" "}
              in{" "}
              <span className="font-semibold text-foreground">
                {selectedEnrollment?.subject?.name || "this subject"}
              </span>
              ?
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={enrollmentProcessingId !== null}
            >
              Cancel
            </AlertDialogCancel>

            <AlertDialogAction
              disabled={enrollmentProcessingId !== null}
              onClick={(event) => {
                event.preventDefault();
                void confirmEnrollmentAction();
              }}
              className={
                enrollmentAction === "rejected"
                  ? "bg-red-600 text-white hover:bg-red-700"
                  : ""
              }
            >
              {enrollmentProcessingId !== null ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : enrollmentAction === "approved" ? (
                "Approve Enrollment"
              ) : (
                "Reject Enrollment"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
}
