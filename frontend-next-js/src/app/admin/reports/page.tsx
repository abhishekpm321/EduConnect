
"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import api from "@/services/api";

import {
  Download,
  Search,
  FileSpreadsheet,
  CalendarIcon,
  X,
} from "lucide-react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from "@/components/ui/chart";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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

import { Calendar } from "@/components/ui/calendar";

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

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

// Types
interface UserStats {
  total: number;
  teachers: number;
  students: number;
  active: number;
  inactive: number;
}

interface MonthlyRegistration {
  _id: {
    year: number;
    month: number;
  };
  teachers: number;
  students: number;
  total: number;
}

interface UserRecord {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  status: string;
  approvalStatus: string;
  createdAt: string;
}

interface ReportsData {
  users: UserStats;
  registrations: {
    pending: number;
    approved: number;
    rejected: number;
  };
  monthlyRegistrations: MonthlyRegistration[];
  userRecords: UserRecord[];
}

// Chart configuration
const chartConfig = {
  Teachers: {
    label: "Teachers",
    color: "#3B82F6",
  },
  Students: {
    label: "Students",
    color: "#10B981",
  },
} satisfies ChartConfig;

// Convert Date to YYYY-MM-DD using local date
const formatDateForInput = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

// Convert YYYY-MM-DD to a local Date
const parseInputDate = (value: string) => {
  if (!value) return undefined;

  const [year, month, day] = value.split("-").map(Number);

  return new Date(year, month - 1, day);
};

export default function Reports() {
  const [reports, setReports] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [roleFilter, setRoleFilter] = useState("all");
  const [approvalFilter, setApprovalFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Fetch reports
  const fetchReports = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/admin/reports");

      setReports(response.data.reports);
    } catch (err) {
      console.error("Reports fetching error:", err);

      if (axios.isAxiosError(err)) {
        setError(
          err.response?.data?.message ||
            "Unable to load reports."
        );
      } else {
        setError("Something went wrong while loading reports.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  // Filter user records
  const filteredUsers = (reports?.userRecords || []).filter(
    (user) => {
      const matchesRole =
        roleFilter === "all" || user.role === roleFilter;

      const matchesApproval =
        approvalFilter === "all" ||
        user.approvalStatus === approvalFilter;

      const search = searchTerm.toLowerCase();

      const matchesSearch =
        user.name.toLowerCase().includes(search) ||
        user.email.toLowerCase().includes(search) ||
        (user.phone || "").toLowerCase().includes(search);

      const userDate = new Date(user.createdAt);

      const startDateValue = parseInputDate(startDate);
      const endDateValue = parseInputDate(endDate);

      if (endDateValue) {
        endDateValue.setHours(23, 59, 59, 999);
      }

      const matchesStartDate =
        !startDateValue || userDate >= startDateValue;

      const matchesEndDate =
        !endDateValue || userDate <= endDateValue;

      return (
        matchesRole &&
        matchesApproval &&
        matchesSearch &&
        matchesStartDate &&
        matchesEndDate
      );
    }
  );

  // Monthly registration chart data
  const monthlyData = (
    reports?.monthlyRegistrations || []
  ).map((item) => ({
    month: new Date(
      item._id.year,
      item._id.month - 1
    ).toLocaleString("en-US", {
      month: "short",
      year: "numeric",
    }),

    Teachers:
      roleFilter === "all" || roleFilter === "teacher"
        ? item.teachers
        : 0,

    Students:
      roleFilter === "all" || roleFilter === "student"
        ? item.students
        : 0,
  }));

  // Export Excel
  const exportToExcel = () => {
    if (!reports) return;

    const userSheetData = filteredUsers.map((user, index) => ({
      "Sl No": index + 1,
      Name: user.name,
      Email: user.email,
      Phone: user.phone || "-",
      Role: user.role,
      Status: user.status,
      "Approval Status": user.approvalStatus,
      "Registered Date": new Date(
        user.createdAt
      ).toLocaleDateString(),
    }));

    const summaryData = [
      {
        Category: "Total Users",
        Count: reports.users.total,
      },
      {
        Category: "Teachers",
        Count: reports.users.teachers,
      },
      {
        Category: "Students",
        Count: reports.users.students,
      },
      {
        Category: "Active Users",
        Count: reports.users.active,
      },
      {
        Category: "Inactive Users",
        Count: reports.users.inactive,
      },
      {
        Category: "Pending Registrations",
        Count: reports.registrations.pending,
      },
      {
        Category: "Approved Registrations",
        Count: reports.registrations.approved,
      },
      {
        Category: "Rejected Registrations",
        Count: reports.registrations.rejected,
      },
    ];

    const workbook = XLSX.utils.book_new();

    const userWorksheet = XLSX.utils.json_to_sheet(
      userSheetData
    );

    const summaryWorksheet = XLSX.utils.json_to_sheet(
      summaryData
    );

    XLSX.utils.book_append_sheet(
      workbook,
      userWorksheet,
      "User Reports"
    );

    XLSX.utils.book_append_sheet(
      workbook,
      summaryWorksheet,
      "Summary"
    );

    XLSX.writeFile(workbook, "EduConnect_Reports.xlsx");
  };

  // Clear filters
  const clearFilters = () => {
    setRoleFilter("all");
    setApprovalFilter("all");
    setSearchTerm("");
    setStartDate("");
    setEndDate("");
  };

  const hasActiveFilters =
    roleFilter !== "all" ||
    approvalFilter !== "all" ||
    searchTerm !== "" ||
    startDate !== "" ||
    endDate !== "";

  // Loading state
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-4 w-64" />
          </div>

          <Skeleton className="h-10 w-28" />
        </div>

        <Skeleton className="h-[420px] w-full rounded-xl" />
        <Skeleton className="h-[500px] w-full rounded-xl" />
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-4 py-12">
          <p className="text-center text-sm text-destructive">
            {error}
          </p>

          <Button onClick={fetchReports}>
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!reports) return null;

  return (
    <div className="space-y-6">

      {/* Page Heading */}
      <div>
        <h1 className="text-2xl font-bold text-gray-800">
          Reports
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          View registration reports and user information
        </p>
      </div>

      {/* Monthly Registration Chart */}
      <Card>
        <CardHeader>
          <CardTitle>
            Monthly Registrations
          </CardTitle>

          <CardDescription>
            Teacher and student registration overview
          </CardDescription>
        </CardHeader>

        <CardContent>
          <div className="min-h-[350px] w-full">
            {monthlyData.length > 0 ? (
              <ChartContainer
                config={chartConfig}
                className="h-[350px] w-full"
              >
                <BarChart
                  accessibilityLayer
                  data={monthlyData}
                  margin={{
                    top: 10,
                    right: 20,
                    left: 0,
                    bottom: 10,
                  }}
                  barGap={8}
                >
                  <CartesianGrid
                    vertical={false}
                    strokeDasharray="3 3"
                  />

                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={10}
                  />

                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                  />

                  <ChartTooltip
                    cursor={false}
                    content={<ChartTooltipContent />}
                  />

                  <ChartLegend
                    content={<ChartLegendContent />}
                  />

                  {(roleFilter === "all" ||
                    roleFilter === "teacher") && (
                    <Bar
                      dataKey="Teachers"
                      fill="var(--color-Teachers)"
                      radius={[5, 5, 0, 0]}
                    />
                  )}

                  {(roleFilter === "all" ||
                    roleFilter === "student") && (
                    <Bar
                      dataKey="Students"
                      fill="var(--color-Students)"
                      radius={[5, 5, 0, 0]}
                    />
                  )}
                </BarChart>
              </ChartContainer>
            ) : (
              <div className="flex h-[350px] items-center justify-center text-sm text-muted-foreground">
                No monthly registration data available.
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* User Reports */}
      <Card>
        <CardHeader>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <CardTitle>
                User Reports
              </CardTitle>

              <CardDescription className="mt-1">
                Search, filter and export user information
              </CardDescription>
            </div>

            <Button
              onClick={exportToExcel}
              className="bg-green-600 text-white hover:bg-green-700"
            >
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              Export Excel
              <Download className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </CardHeader>

        <CardContent>

          {/* Filters */}
          <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

              <Input
                type="text"
                placeholder="Search users..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Role Filter */}
            <Select
              value={roleFilter}
              onValueChange={setRoleFilter}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select role" />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="all">
                  All Roles
                </SelectItem>

                <SelectItem value="teacher">
                  Teachers
                </SelectItem>

                <SelectItem value="student">
                  Students
                </SelectItem>
              </SelectContent>
            </Select>

            {/* Approval Filter */}
            <Select
              value={approvalFilter}
              onValueChange={setApprovalFilter}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Registration status" />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="all">
                  All Registration Status
                </SelectItem>

                <SelectItem value="approved">
                  Approved
                </SelectItem>

                <SelectItem value="pending">
                  Pending
                </SelectItem>

                <SelectItem value="rejected">
                  Rejected
                </SelectItem>
              </SelectContent>
            </Select>

            {/* Start Date */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="w-full justify-start text-left font-normal"
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />

                  {startDate
                    ? parseInputDate(startDate)?.toLocaleDateString()
                    : "Start Date"}
                </Button>
              </PopoverTrigger>

              <PopoverContent
                className="w-auto p-0"
                align="start"
              >
                <Calendar
                  mode="single"
                  selected={parseInputDate(startDate)}
                  onSelect={(date) =>
                    setStartDate(
                      date ? formatDateForInput(date) : ""
                    )
                  }
                  disabled={(date) =>
                    !!endDate &&
                    date > (parseInputDate(endDate) || date)
                  }
                />
              </PopoverContent>
            </Popover>

            {/* End Date */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="w-full justify-start text-left font-normal"
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />

                  {endDate
                    ? parseInputDate(endDate)?.toLocaleDateString()
                    : "End Date"}
                </Button>
              </PopoverTrigger>

              <PopoverContent
                className="w-auto p-0"
                align="start"
              >
                <Calendar
                  mode="single"
                  selected={parseInputDate(endDate)}
                  onSelect={(date) =>
                    setEndDate(
                      date ? formatDateForInput(date) : ""
                    )
                  }
                  disabled={(date) =>
                    !!startDate &&
                    date < (parseInputDate(startDate) || date)
                  }
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Filter Actions */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Showing{" "}
              <span className="font-semibold text-foreground">
                {filteredUsers.length}
              </span>{" "}
              users
            </p>

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
              >
                <X className="mr-2 h-4 w-4" />
                Clear Filters
              </Button>
            )}
          </div>

          {/* Users Table */}
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-14">
                    #
                  </TableHead>

                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Approval</TableHead>
                  <TableHead>Registered Date</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {filteredUsers.length > 0 ? (
                  filteredUsers.map((user, index) => (
                    <TableRow key={user._id}>
                      <TableCell className="text-muted-foreground">
                        {index + 1}
                      </TableCell>

                      <TableCell className="font-medium">
                        {user.name}
                      </TableCell>

                      <TableCell>
                        {user.email}
                      </TableCell>

                      <TableCell>
                        {user.phone || "-"}
                      </TableCell>

                      <TableCell className="capitalize">
                        {user.role}
                      </TableCell>

                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            user.status === "active"
                              ? "border-green-200 bg-green-50 text-green-700"
                              : "border-red-200 bg-red-50 text-red-700"
                          }
                        >
                          {user.status}
                        </Badge>
                      </TableCell>

                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            user.approvalStatus === "approved"
                              ? "border-green-200 bg-green-50 text-green-700"
                              : user.approvalStatus === "pending"
                              ? "border-yellow-200 bg-yellow-50 text-yellow-700"
                              : "border-red-200 bg-red-50 text-red-700"
                          }
                        >
                          {user.approvalStatus}
                        </Badge>
                      </TableCell>

                      <TableCell>
                        {new Date(
                          user.createdAt
                        ).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="h-32 text-center text-muted-foreground"
                    >
                      No users found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
