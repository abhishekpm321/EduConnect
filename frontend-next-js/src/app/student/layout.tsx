
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode, FormEvent } from "react";
import { z } from "zod";

import {
  LayoutDashboard,
  BookOpen,
  FileText,
  ClipboardList,
  MessageCircle,
  Video,
  LogOut,
  GraduationCap,
  Menu,
  X,
  ChevronDown,
  Pencil,
  User,
  Mail,
  Phone,
  Lock,
  Loader2,
} from "lucide-react";

import api from "@/services/api";
import { getInternalPath, getOpaquePath } from "@/lib/route-map";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// ==========================================
// TYPES
// ==========================================

interface StudentLayoutProps {
  children: ReactNode;
}

// ==========================================
// ZOD VALIDATION
// ==========================================

const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Name must contain at least 3 characters.")
    .max(50, "Name cannot exceed 50 characters."),

  email: z
    .string()
    .trim()
    .email("Please enter a valid email address."),

  phone: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || /^\d{10}$/.test(value),
      "Phone number must contain exactly 10 digits."
    ),
});

const passwordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Current password is required."),

    newPassword: z
      .string()
      .min(6, "New password must contain at least 6 characters."),

    confirmPassword: z
      .string()
      .min(1, "Please confirm your new password."),
  })
  .refine(
    (data) => data.newPassword === data.confirmPassword,
    {
      message: "Passwords do not match.",
      path: ["confirmPassword"],
    }
  );

// ==========================================
// COMPONENT
// ==========================================

function StudentLayout({ children }: StudentLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();

  const loginPath = getOpaquePath("/login") ?? "/login";

  // Convert the current opaque URL back to its internal route
  // for identifying the correct page and sidebar item.
  const internalPath = getInternalPath(pathname) ?? pathname;

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [studentName, setStudentName] = useState("Student");
  const [loggingOut, setLoggingOut] = useState(false);

  // Profile dialog
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: "",
    email: "",
    phone: "",
  });

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [profileErrors, setProfileErrors] = useState<
    Record<string, string>
  >({});

  const [passwordErrors, setPasswordErrors] = useState<
    Record<string, string>
  >({});

  const [profileMessage, setProfileMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  // ==========================================
  // AUTHENTICATION
  // ==========================================

  useEffect(() => {
    let isMounted = true;

    const checkAuthentication = async () => {
      try {
        const response = await api.get("/student/profile");

        const data = response.data.profile;

        if (!data) {
          throw new Error("Student profile not found.");
        }

        const role = data.role ?? response.data.user?.role;

        if (role !== "student") {
          throw new Error(
            "Invalid account. Please log in using a student account."
          );
        }

        if (isMounted) {
          setStudentName(data.name || "Student");

          setProfileForm({
            name: data.name || "",
            email: data.email || "",
            phone: data.phone || "",
          });

          setAuthChecked(true);
        }
      } catch (error: any) {
        console.error(
          "Student authentication failed:",
          error.response?.status,
          error.response?.data || error.message
        );

        if (isMounted) {
          localStorage.removeItem("user");
          localStorage.removeItem("token");

          router.replace(loginPath);
        }
      }
    };

    checkAuthentication();

    return () => {
      isMounted = false;
    };
  }, [router, loginPath]);

  // ==========================================
  // NAVIGATION
  // ==========================================

  const menuItems = [
    {
      name: "Dashboard",
      path: "/student/dashboard",
      icon: LayoutDashboard,
    },
    {
      name: "My Courses",
      path: "/student/courses",
      icon: BookOpen,
    },
    {
      name: "Study Materials",
      path: "/student/materials",
      icon: FileText,
    },
    {
      name: "Exams & Results",
      path: "/student/exams",
      icon: ClipboardList,
    },
    {
      name: "Student Chat",
      path: "/student/chat",
      icon: MessageCircle,
    },
    {
      name: "Meetings",
      path: "/student/meetings",
      icon: Video,
    },
  ];

  // ==========================================
  // EDIT PROFILE DIALOG
  // ==========================================

  const openProfileDialog = async () => {
    setProfileMenuOpen(false);
    setProfileOpen(true);

    setProfileMessage("");
    setProfileSuccess("");
    setPasswordMessage("");
    setPasswordSuccess("");

    setProfileErrors({});
    setPasswordErrors({});

    setPasswordForm({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });

    try {
      setProfileLoading(true);

      const response = await api.get("/student/profile");

      const data = response.data.profile;

      if (!data || data.role !== "student") {
        throw new Error("Unable to load student profile.");
      }

      setProfileForm({
        name: data.name || "",
        email: data.email || "",
        phone: data.phone || "",
      });
    } catch (error: any) {
      setProfileMessage(
        error.response?.data?.message ||
          error.message ||
          "Unable to load profile."
      );
    } finally {
      setProfileLoading(false);
    }
  };

  // ==========================================
  // UPDATE PROFILE
  // ==========================================

  const handleProfileUpdate = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setProfileMessage("");
    setProfileSuccess("");
    setProfileErrors({});

    const validation = profileSchema.safeParse(profileForm);

    if (!validation.success) {
      const errors: Record<string, string> = {};

      validation.error.issues.forEach((issue) => {
        const field = String(issue.path[0]);
        errors[field] = issue.message;
      });

      setProfileErrors(errors);
      return;
    }

    try {
      setProfileSaving(true);

      const response = await api.put(
        "/student/profile",
        validation.data
      );

      const updatedProfile = response.data.profile;

      setStudentName(updatedProfile.name);

      setProfileForm({
        name: updatedProfile.name || "",
        email: updatedProfile.email || "",
        phone: updatedProfile.phone || "",
      });

      // Update locally stored user details if available.
      try {
        const storedUser = localStorage.getItem("user");

        if (storedUser) {
          const parsedUser = JSON.parse(storedUser);

          localStorage.setItem(
            "user",
            JSON.stringify({
              ...parsedUser,
              name: updatedProfile.name,
              email: updatedProfile.email,
              phone: updatedProfile.phone,
              role: "student",
            })
          );
        }
      } catch (storageError) {
        console.error("Unable to update stored user:", storageError);
      }

      setProfileSuccess(
        response.data.message || "Profile updated successfully."
      );
    } catch (error: any) {
      setProfileMessage(
        error.response?.data?.message ||
          "Unable to update profile. Please try again."
      );
    } finally {
      setProfileSaving(false);
    }
  };

  // ==========================================
  // CHANGE PASSWORD
  // ==========================================

  const handlePasswordChange = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setPasswordMessage("");
    setPasswordSuccess("");
    setPasswordErrors({});

    const validation = passwordSchema.safeParse(passwordForm);

    if (!validation.success) {
      const errors: Record<string, string> = {};

      validation.error.issues.forEach((issue) => {
        const field = String(issue.path[0]);
        errors[field] = issue.message;
      });

      setPasswordErrors(errors);
      return;
    }

    try {
      setPasswordSaving(true);

      const response = await api.patch(
        "/student/profile/change-password",
        {
          currentPassword: validation.data.currentPassword,
          newPassword: validation.data.newPassword,
        }
      );

      setPasswordSuccess(
        response.data.message || "Password changed successfully."
      );

      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (error: any) {
      setPasswordMessage(
        error.response?.data?.message ||
          "Unable to change password. Please try again."
      );
    } finally {
      setPasswordSaving(false);
    }
  };

  // ==========================================
  // LOGOUT
  // ==========================================

  const handleLogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      await api.post("/auth/logout", {
        role: "student",
      });

      localStorage.removeItem("user");
      localStorage.removeItem("token");

      router.replace(loginPath);
    } catch (error) {
      console.error("Logout failed:", error);
      setLoggingOut(false);
      alert("Unable to log out. Please try again.");
    }
  };

  // ==========================================
  // LOADING
  // ==========================================

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <p className="text-sm text-slate-600">
          Checking authorization...
        </p>
      </div>
    );
  }

  const currentPage =
    menuItems.find(
      (item) =>
        internalPath === item.path ||
        internalPath.startsWith(`${item.path}/`)
    )?.name || "Student Portal";

  // ==========================================
  // UI
  // ==========================================

  return (
    <div className="flex h-dvh overflow-hidden bg-slate-100">

      {/* MOBILE OVERLAY */}

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR */}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-72 shrink-0 flex-col overflow-hidden bg-slate-900 text-white transition-transform duration-300 lg:fixed lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* LOGO */}

        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-700 px-5">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-600 p-2">
              <BookOpen className="h-5 w-5 text-white" />
            </div>

            <div>
              <h1 className="text-lg font-bold">EduConnect</h1>
              <p className="text-[11px] text-slate-400">
                Student Portal
              </p>
            </div>
          </div>

          <button
            onClick={() => setSidebarOpen(false)}
            className="text-slate-400 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* NAVIGATION */}

        <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-4">
          <p className="mb-3 shrink-0 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Main Menu
          </p>

          <div className="flex flex-col gap-1">
            {menuItems.map((item) => {
              const Icon = item.icon;

              const opaquePath = getOpaquePath(item.path) ?? item.path;

              const isActive =
                internalPath === item.path ||
                internalPath.startsWith(`${item.path}/`);

              return (
                <Link
                  key={item.path}
                  href={opaquePath}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex min-h-10 shrink-0 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? "bg-blue-600 text-white"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        {/* PROFILE AND LOGOUT */}

        <div className="shrink-0 border-t border-slate-700 p-3">
          <button
            type="button"
            onClick={() => setProfileMenuOpen((prev) => !prev)}
            aria-expanded={profileMenuOpen}
            className="mb-2 flex w-full items-center justify-between rounded-lg px-2 py-2 text-left transition hover:bg-slate-800"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600">
                <GraduationCap className="h-5 w-5" />
              </div>

              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {studentName}
                </p>

                <p className="text-xs text-slate-400">
                  Student
                </p>
              </div>
            </div>

            <ChevronDown
              className={`h-4 w-4 text-slate-400 transition-transform ${
                profileMenuOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {profileMenuOpen && (
            <button
              type="button"
              onClick={openProfileDialog}
              className="mb-2 flex w-full items-center gap-3 rounded-lg px-4 py-2.5 text-sm text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              <Pencil className="h-4 w-4" />
              Edit Profile
            </button>
          )}

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-red-400 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LogOut className="h-5 w-5" />

            {loggingOut ? "Logging out..." : "Logout"}
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden lg:ml-72">

        {/* HEADER */}

        <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="text-slate-600 lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-6 w-6" />
            </button>

            <h2 className="text-lg font-semibold text-slate-800">
              {currentPage}
            </h2>
          </div>

          <div className="text-sm text-slate-500">
            Student Portal
          </div>
        </header>

        {/* PAGE CONTENT */}

        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {children}
        </main>
      </div>

      {/* EDIT PROFILE DIALOG */}

      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[550px]">

          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <User className="h-5 w-5 text-blue-600" />
              Edit Profile
            </DialogTitle>

            <DialogDescription>
              Update your personal information and account password.
            </DialogDescription>
          </DialogHeader>

          {profileLoading ? (
            <div className="flex items-center justify-center gap-2 py-12">
              <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
              <span className="text-sm text-muted-foreground">
                Loading profile...
              </span>
            </div>
          ) : (
            <div className="space-y-7">

              {/* PROFILE FORM */}

              <form
                onSubmit={handleProfileUpdate}
                className="space-y-4"
              >
                <div>
                  <h3 className="font-semibold">
                    Personal Information
                  </h3>

                  <p className="text-sm text-muted-foreground">
                    Update your name, email and phone number.
                  </p>
                </div>

                {profileMessage && (
                  <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {profileMessage}
                  </div>
                )}

                {profileSuccess && (
                  <div className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-700">
                    {profileSuccess}
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="student-name">
                    Full Name
                  </Label>

                  <div className="relative">
                    <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                    <Input
                      id="student-name"
                      className="pl-9"
                      value={profileForm.name}
                      onChange={(event) =>
                        setProfileForm({
                          ...profileForm,
                          name: event.target.value,
                        })
                      }
                      placeholder="Enter your full name"
                    />
                  </div>

                  {profileErrors.name && (
                    <p className="text-xs text-red-600">
                      {profileErrors.name}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="student-email">
                    Email Address
                  </Label>

                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                    <Input
                      id="student-email"
                      type="email"
                      className="pl-9"
                      value={profileForm.email}
                      onChange={(event) =>
                        setProfileForm({
                          ...profileForm,
                          email: event.target.value,
                        })
                      }
                      placeholder="Enter your email"
                    />
                  </div>

                  {profileErrors.email && (
                    <p className="text-xs text-red-600">
                      {profileErrors.email}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="student-phone">
                    Phone Number
                  </Label>

                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                    <Input
                      id="student-phone"
                      type="tel"
                      maxLength={10}
                      className="pl-9"
                      value={profileForm.phone}
                      onChange={(event) =>
                        setProfileForm({
                          ...profileForm,
                          phone: event.target.value.replace(/\D/g, ""),
                        })
                      }
                      placeholder="Enter 10-digit phone number"
                    />
                  </div>

                  {profileErrors.phone && (
                    <p className="text-xs text-red-600">
                      {profileErrors.phone}
                    </p>
                  )}
                </div>

                <DialogFooter>
                  <Button
                    type="submit"
                    disabled={profileSaving}
                  >
                    {profileSaving && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}

                    {profileSaving ? "Saving..." : "Save Profile"}
                  </Button>
                </DialogFooter>
              </form>

              <div className="border-t" />

              {/* PASSWORD FORM */}

              <form
                onSubmit={handlePasswordChange}
                className="space-y-4"
              >
                <div>
                  <h3 className="font-semibold">
                    Change Password
                  </h3>

                  <p className="text-sm text-muted-foreground">
                    Choose a new password for your account.
                  </p>
                </div>

                {passwordMessage && (
                  <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {passwordMessage}
                  </div>
                )}

                {passwordSuccess && (
                  <div className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-700">
                    {passwordSuccess}
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="current-password">
                    Current Password
                  </Label>

                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                    <Input
                      id="current-password"
                      type="password"
                      className="pl-9"
                      value={passwordForm.currentPassword}
                      onChange={(event) =>
                        setPasswordForm({
                          ...passwordForm,
                          currentPassword: event.target.value,
                        })
                      }
                      placeholder="Enter current password"
                    />
                  </div>

                  {passwordErrors.currentPassword && (
                    <p className="text-xs text-red-600">
                      {passwordErrors.currentPassword}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="new-password">
                    New Password
                  </Label>

                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                    <Input
                      id="new-password"
                      type="password"
                      className="pl-9"
                      value={passwordForm.newPassword}
                      onChange={(event) =>
                        setPasswordForm({
                          ...passwordForm,
                          newPassword: event.target.value,
                        })
                      }
                      placeholder="Enter new password"
                    />
                  </div>

                  {passwordErrors.newPassword && (
                    <p className="text-xs text-red-600">
                      {passwordErrors.newPassword}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirm-password">
                    Confirm New Password
                  </Label>

                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                    <Input
                      id="confirm-password"
                      type="password"
                      className="pl-9"
                      value={passwordForm.confirmPassword}
                      onChange={(event) =>
                        setPasswordForm({
                          ...passwordForm,
                          confirmPassword: event.target.value,
                        })
                      }
                      placeholder="Confirm new password"
                    />
                  </div>

                  {passwordErrors.confirmPassword && (
                    <p className="text-xs text-red-600">
                      {passwordErrors.confirmPassword}
                    </p>
                  )}
                </div>

                <DialogFooter>
                  <Button
                    type="submit"
                    variant="outline"
                    disabled={passwordSaving}
                  >
                    {passwordSaving && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}

                    {passwordSaving
                      ? "Updating..."
                      : "Change Password"}
                  </Button>
                </DialogFooter>
              </form>

            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default StudentLayout;
