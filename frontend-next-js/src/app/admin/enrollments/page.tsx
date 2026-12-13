
"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import {
  Search,
  GraduationCap,
  CheckCircle,
  XCircle,
  Clock,
  Loader2,
  X,
} from "lucide-react";

import api from "@/services/api";

type EnrollmentStatus = "pending" | "approved" | "rejected";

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

interface EnrollmentsResponse {
  enrollments: Enrollment[];
}

interface StatusUpdatePayload {
  status: EnrollmentStatus;
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }

  return fallback;
}

export default function EnrollmentsPage() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);

  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<
    "all" | EnrollmentStatus
  >("all");

  const [search, setSearch] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Fetch all enrollment requests
  const fetchEnrollments = async () => {
    try {
      setLoading(true);
      setError("");

      const response =
        await api.get<EnrollmentsResponse>("/admin/enrollments");

      setEnrollments(response.data.enrollments || []);
    } catch (error: unknown) {
      console.error("Fetch enrollments error:", error);

      setError(
        getErrorMessage(
          error,
          "Failed to load enrollment requests."
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEnrollments();
  }, []);

  // Approve or reject an enrollment
  const handleStatusChange = async (
    enrollment: Enrollment,
    newStatus: EnrollmentStatus
  ) => {
    const confirmed = window.confirm(
      `Are you sure you want to ${newStatus} this enrollment request?`
    );

    if (!confirmed) return;

    try {
      setProcessingId(enrollment._id);
      setError("");
      setSuccess("");

      const payload: StatusUpdatePayload = {
        status: newStatus,
      };

      await api.patch(
        `/admin/enrollments/${enrollment._id}/status`,
        payload
      );

      setSuccess(`Enrollment ${newStatus} successfully.`);

      await fetchEnrollments();
    } catch (error: unknown) {
      console.error("Update enrollment error:", error);

      setError(
        getErrorMessage(error, "Failed to update enrollment.")
      );
    } finally {
      setProcessingId(null);
    }
  };

  // Calculate enrollment statistics
  const pendingCount = enrollments.filter(
    (item) => item.status === "pending"
  ).length;

  const approvedCount = enrollments.filter(
    (item) => item.status === "approved"
  ).length;

  const rejectedCount = enrollments.filter(
    (item) => item.status === "rejected"
  ).length;

  // Filter enrollments
  const filteredEnrollments = enrollments.filter((item) => {
    const matchesStatus =
      statusFilter === "all" || item.status === statusFilter;

    const searchValue = search.toLowerCase();

    const matchesSearch =
      (item.student?.name || "").toLowerCase().includes(searchValue) ||
      (item.student?.email || "").toLowerCase().includes(searchValue) ||
      (item.subject?.name || "").toLowerCase().includes(searchValue) ||
      (item.subject?.code || "").toLowerCase().includes(searchValue);

    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6">

      {/* Page heading */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Enrollment Management
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Monitor and manage student subject enrollment requests.
        </p>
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
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">
            Total Requests
          </p>

          <h2 className="mt-3 text-3xl font-bold">
            {enrollments.length}
          </h2>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Pending
            </p>

            <Clock className="text-orange-500" size={21} />
          </div>

          <h2 className="mt-3 text-3xl font-bold">
            {pendingCount}
          </h2>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Approved
            </p>

            <CheckCircle className="text-green-600" size={21} />
          </div>

          <h2 className="mt-3 text-3xl font-bold">
            {approvedCount}
          </h2>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Rejected
            </p>

            <XCircle className="text-red-500" size={21} />
          </div>

          <h2 className="mt-3 text-3xl font-bold">
            {rejectedCount}
          </h2>
        </div>

      </div>

      {/* Search and filter */}
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm sm:flex-row">

        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />

          <input
            type="text"
            placeholder="Search student or subject..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border bg-background py-2.5 pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | EnrollmentStatus)
          }
          className="rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="all">All Requests</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>

      </div>

      {/* Enrollment table */}
      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">

        <div className="border-b px-5 py-4">
          <h2 className="font-semibold">
            All Enrollment Requests
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            {filteredEnrollments.length} requests found
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
            <Loader2 size={20} className="animate-spin" />
            Loading enrollment requests...
          </div>
        ) : filteredEnrollments.length === 0 ? (
          <div className="py-16 text-center">
            <GraduationCap
              size={35}
              className="mx-auto mb-3 text-muted-foreground"
            />

            <p className="font-medium">
              No enrollment requests found
            </p>

            <p className="mt-1 text-sm text-muted-foreground">
              Enrollment requests will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">

              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium">Subject</th>
                  <th className="px-5 py-3 font-medium">Requested On</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y">

                {filteredEnrollments.map((item) => (
                  <tr key={item._id} className="hover:bg-muted/30">

                    <td className="px-5 py-4">
                      <p className="font-medium">
                        {item.student?.name || "Unknown student"}
                      </p>

                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.student?.email || "No email"}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <p className="font-medium">
                        {item.subject?.name || "Unknown subject"}
                      </p>

                      <p className="mt-1 font-mono text-xs text-muted-foreground">
                        {item.subject?.code || "N/A"}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-muted-foreground">
                      {item.createdAt
                        ? new Date(item.createdAt).toLocaleDateString()
                        : "N/A"}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          item.status === "approved"
                            ? "bg-green-500/10 text-green-700 dark:text-green-400"
                            : item.status === "rejected"
                              ? "bg-red-500/10 text-red-700 dark:text-red-400"
                              : "bg-orange-500/10 text-orange-700 dark:text-orange-400"
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">

                        {item.status === "pending" ? (
                          <>
                            <button
                              onClick={() =>
                                handleStatusChange(item, "approved")
                              }
                              disabled={processingId === item._id}
                              className="rounded-lg border border-green-500/30 px-3 py-2 text-xs font-medium text-green-700 hover:bg-green-500/10 disabled:opacity-50 dark:text-green-400"
                            >
                              {processingId === item._id ? (
                                <Loader2 size={15} className="animate-spin" />
                              ) : (
                                "Approve"
                              )}
                            </button>

                            <button
                              onClick={() =>
                                handleStatusChange(item, "rejected")
                              }
                              disabled={processingId === item._id}
                              className="rounded-lg border border-red-500/30 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-500/10 disabled:opacity-50 dark:text-red-400"
                            >
                              {processingId === item._id ? (
                                <Loader2 size={15} className="animate-spin" />
                              ) : (
                                "Reject"
                              )}
                            </button>
                          </>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Reviewed
                          </span>
                        )}

                      </div>
                    </td>

                  </tr>
                ))}

              </tbody>
            </table>
          </div>
        )}

      </div>

    </div>
  );
}
