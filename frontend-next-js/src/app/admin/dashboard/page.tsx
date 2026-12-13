
"use client";

import { useEffect, useState } from "react";

import {
  Users,
  GraduationCap,
  BookOpen,
} from "lucide-react";

import {
  PieChart,
  Pie,
  Cell,
} from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from "@/components/ui/chart";

import axios from "axios";
import api from "@/services/api";

interface DashboardStats {
  totalUsers: number;
  totalTeachers: number;
  totalStudents: number;
  pendingRegistrations: number;
  approvedRegistrations: number;
  rejectedRegistrations: number;
}

interface DashboardResponse {
  stats: DashboardStats;
}

const COLORS = ["#EAB308", "#10B981", "#EF4444"];

const chartConfig = {
  pending: {
    label: "Pending",
    color: "#EAB308",
  },
  approved: {
    label: "Approved",
    color: "#10B981",
  },
  rejected: {
    label: "Rejected",
    color: "#EF4444",
  },
} satisfies ChartConfig;

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await api.get<DashboardResponse>(
          "/admin/dashboard-stats"
        );

        setStats(response.data.stats);
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          setError(
            error.response?.data?.message ||
              "Unable to load dashboard statistics."
          );
        } else {
          setError("Unable to load dashboard statistics.");
        }
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-slate-500">Loading dashboard...</p>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="rounded-lg bg-red-50 p-4 text-red-600">
        {error || "Dashboard statistics are unavailable."}
      </div>
    );
  }

  const dashboardCards = [
    {
      title: "Total Users",
      value: stats.totalUsers,
      icon: Users,
      color: "bg-blue-100 text-blue-600",
    },
    {
      title: "Total Teachers",
      value: stats.totalTeachers,
      icon: GraduationCap,
      color: "bg-purple-100 text-purple-600",
    },
    {
      title: "Total Students",
      value: stats.totalStudents,
      icon: BookOpen,
      color: "bg-green-100 text-green-600",
    },
  ];

  const chartData = [
    {
      status: "pending",
      name: "Pending",
      value: stats.pendingRegistrations,
      fill: "#EAB308",
    },
    {
      status: "approved",
      name: "Approved",
      value: stats.approvedRegistrations,
      fill: "#10B981",
    },
    {
      status: "rejected",
      name: "Rejected",
      value: stats.rejectedRegistrations,
      fill: "#EF4444",
    },
  ];

  const totalRegistrations = chartData.reduce(
    (total, item) => total + item.value,
    0
  );

  return (
    <div className="space-y-8">
      {/* Dashboard Heading */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Dashboard Overview
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Welcome to your EduConnect administration dashboard.
        </p>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {dashboardCards.map((card) => {
          const Icon = card.icon;

          return (
            <div
              key={card.title}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500">
                    {card.title}
                  </p>

                  <h2 className="mt-3 text-3xl font-bold text-slate-900">
                    {card.value}
                  </h2>
                </div>

                <div className={`rounded-xl p-3 ${card.color}`}>
                  <Icon className="h-6 w-6" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Registration Statistics */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Registration Statistics
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Overview of user registration approvals.
          </p>

          <div className="mt-6">
            {totalRegistrations > 0 ? (
              <ChartContainer
                config={chartConfig}
                className="mx-auto h-72 w-full"
              >
                <PieChart>
                  <Pie
                    data={chartData}
                    dataKey="value"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    outerRadius={95}
                    strokeWidth={3}
                    label
                  >
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.status}
                        fill={entry.fill}
                        stroke="white"
                      />
                    ))}
                  </Pie>

                  <ChartTooltip
                    content={<ChartTooltipContent />}
                  />

                  <ChartLegend
                    content={<ChartLegendContent />}
                  />
                </PieChart>
              </ChartContainer>
            ) : (
              <div className="flex h-72 items-center justify-center text-sm text-slate-500">
                No registration data available yet.
              </div>
            )}
          </div>
        </div>

        {/* Registration Summary */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Registration Summary
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Current registration approval status.
          </p>

          <div className="mt-6 space-y-6">
            {chartData.map((item, index) => {
              const percentage =
                totalRegistrations > 0
                  ? (item.value / totalRegistrations) * 100
                  : 0;

              return (
                <div key={item.status}>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-700">
                      {item.name}
                    </span>

                    <span className="text-sm font-semibold text-slate-900">
                      {item.value}
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${percentage}%`,
                        backgroundColor: COLORS[index],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
