
"use client";

import { useEffect, useState } from "react";
import axios from "axios";

import {
  Check,
  X,
  RefreshCw,
  Users,
  Clock,
} from "lucide-react";

import api from "@/services/api";

interface ApprovalUser {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: "student";
  createdAt: string;
}

interface RegistrationsResponse {
  users: ApprovalUser[];
}

type ApprovalAction = "approve" | "reject";

export default function ApprovalsPage() {
  const [users, setUsers] = useState<ApprovalUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [success, setSuccess] = useState("");

  // Fetch pending student registrations
  const fetchRegistrations = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get<RegistrationsResponse>(
        "/admin/registrations/pending"
      );

      setUsers(response.data.users || []);
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        setError(
          error.response?.data?.message ||
            "Unable to load pending student registrations."
        );
      } else {
        setError("Unable to load pending student registrations.");
      }
    } finally {
      setLoading(false);
    }
  };

  // Fetch registrations when page loads
  useEffect(() => {
    fetchRegistrations();
  }, []);

  // Approve or reject student registration
  const handleAction = async (
    id: string,
    action: ApprovalAction
  ) => {
    try {
      setProcessingId(id);
      setError("");
      setSuccess("");

      await api.patch(`/admin/registrations/${id}/${action}`);

      setSuccess(
        action === "approve"
          ? "Student registration approved successfully."
          : "Student registration rejected successfully."
      );

      // Remove reviewed student from pending list
      setUsers((prevUsers) =>
        prevUsers.filter((user) => user._id !== id)
      );
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        setError(
          error.response?.data?.message ||
            `Unable to ${action} student registration.`
        );
      } else {
        setError(`Unable to ${action} student registration.`);
      }
    } finally {
      setProcessingId(null);
    }
  };

  // Calculate pending student count
  const totalPending = users.length;

  return (
    <div className="space-y-8">

      {/* Page Heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Registration Approvals
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Review and manage student registration requests.
          </p>
        </div>

        <button
          onClick={fetchRegistrations}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
          />
          Refresh
        </button>
      </div>

      {/* Summary Card */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">
                Total Pending Students
              </p>

              <h2 className="mt-2 text-2xl font-bold text-slate-900">
                {totalPending}
              </h2>
            </div>

            <div className="rounded-lg bg-yellow-100 p-3 text-yellow-600">
              <Clock className="h-6 w-6" />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">
                Students Awaiting Review
              </p>

              <h2 className="mt-2 text-2xl font-bold text-slate-900">
                {totalPending}
              </h2>
            </div>

            <div className="rounded-lg bg-blue-100 p-3 text-blue-600">
              <Users className="h-6 w-6" />
            </div>
          </div>
        </div>

      </div>

      {/* Success Message */}
      {success && (
        <div className="rounded-lg bg-green-50 p-4 text-sm text-green-700">
          {success}
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Registration Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="text-lg font-semibold text-slate-900">
            Pending Student Registrations
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Approve or reject the student registration requests below.
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <p className="text-sm text-slate-500">
              Loading student registrations...
            </p>
          </div>
        ) : users.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <Check className="mb-3 h-12 w-12 text-green-500" />

            <h3 className="text-lg font-semibold text-slate-800">
              No Pending Student Registrations
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              All student registration requests have been reviewed.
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
                  <th className="px-6 py-4 font-semibold">Role</th>
                  <th className="px-6 py-4 font-semibold">Registered</th>
                  <th className="px-6 py-4 text-center font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {users.map((user) => (
                  <tr
                    key={user._id}
                    className="transition hover:bg-slate-50"
                  >
                    <td className="whitespace-nowrap px-6 py-4">
                      <div className="font-medium text-slate-900">
                        {user.name}
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600">
                      {user.email}
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600">
                      {user.phone || "Not provided"}
                    </td>

                    <td className="whitespace-nowrap px-6 py-4">
                      <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700">
                        Student
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </td>

                    <td className="whitespace-nowrap px-6 py-4">
                      <div className="flex items-center justify-center gap-2">

                        <button
                          onClick={() =>
                            handleAction(user._id, "approve")
                          }
                          disabled={processingId !== null}
                          title="Approve registration"
                          className="rounded-lg bg-green-100 p-2 text-green-700 transition hover:bg-green-200 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Check className="h-4 w-4" />
                        </button>

                        <button
                          onClick={() =>
                            handleAction(user._id, "reject")
                          }
                          disabled={processingId !== null}
                          title="Reject registration"
                          className="rounded-lg bg-red-100 p-2 text-red-700 transition hover:bg-red-200 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <X className="h-4 w-4" />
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
    </div>
  );
}
