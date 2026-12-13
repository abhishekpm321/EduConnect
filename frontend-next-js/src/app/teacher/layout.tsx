
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import type { ReactNode } from "react";

import {
  LayoutDashboard,
  BookOpen,
  Users,
  ClipboardList,
  MessageCircle,
  Video,
  Library,
  LogOut,
  GraduationCap,
  Menu,
  X,
  ChevronDown,
  Pencil,
  User,
  Lock,
  Save,
  Loader2,
  Award,
} from "lucide-react";

import { z } from "zod";
import api from "@/services/api";
import { getOpaquePath } from "@/lib/route-map";

interface TeacherLayoutProps {
  children: ReactNode;
}

const profileSchema = z.object({
  name: z.string().trim().min(3, "Name must contain at least 3 characters."),
  email: z.string().trim().email("Enter a valid email address."),
  phone: z.string().trim().regex(
    /^[0-9]{10}$/,
    "Phone number must contain exactly 10 digits."
  ),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required."),
  newPassword: z.string().min(
    6,
    "New password must contain at least 6 characters."
  ),
}).refine(
  (data) => data.currentPassword !== data.newPassword,
  {
    message: "New password must be different from current password.",
    path: ["newPassword"],
  }
);

type Profile = {
  name: string;
  email: string;
  phone: string;
};

type PasswordData = {
  currentPassword: string;
  newPassword: string;
};

function TeacherLayout({ children }: TeacherLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();

  const loginPath = getOpaquePath("/login") ?? "/login";

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [teacherName, setTeacherName] = useState("Teacher");
  const [loggingOut, setLoggingOut] = useState(false);

  // Profile modal states
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const [profile, setProfile] = useState<Profile>({
    name: "",
    email: "",
    phone: "",
  });

  const [passwordData, setPasswordData] = useState<PasswordData>({
    currentPassword: "",
    newPassword: "",
  });

  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});

  const [modalError, setModalError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");

  // Check authentication using the HttpOnly cookie
  useEffect(() => {
    let isMounted = true;

    const checkAuthentication = async () => {
      try {
        const response = await api.get("/teacher/profile");
        const data = response.data.profile;

        if (!data) {
          throw new Error("Teacher profile not found.");
        }

        if (isMounted) {
          setTeacherName(data.name || "Teacher");
          setAuthChecked(true);
        }
      } catch {
        if (isMounted) {
          localStorage.removeItem("user");
          router.replace(loginPath);
        }
      }
    };

    checkAuthentication();

    return () => {
      isMounted = false;
    };
  }, [router, loginPath]);

  // Sidebar menu items
  const menuItems = [
    {
      name: "Dashboard",
      path: "/teacher/dashboard",
      icon: LayoutDashboard,
    },
    {
      name: "My Subjects",
      path: "/teacher/subjects",
      icon: BookOpen,
    },
    {
      name: "My Students",
      path: "/teacher/students",
      icon: Users,
    },
    {
      name: "Learning Materials",
      path: "/teacher/learning-materials",
      icon: Library,
    },
    {
      name: "Exam Management",
      path: "/teacher/exams",
      icon: ClipboardList,
    },
    {
      name: "Results & Evaluation",
      path: "/teacher/results",
      icon: Award,
    },
    {
      name: "Student Chat",
      path: "/teacher/chat",
      icon: MessageCircle,
    },
    {
      name: "Meetings",
      path: "/teacher/meetings",
      icon: Video,
    },
  ];

  // Open profile modal and fetch profile
  const openProfileModal = async () => {
    setProfileMenuOpen(false);
    setProfileModalOpen(true);
    setLoadingProfile(true);

    setModalError("");
    setProfileMessage("");
    setPasswordMessage("");
    setProfileErrors({});
    setPasswordErrors({});

    try {
      const response = await api.get("/teacher/profile");
      const data = response.data.profile;

      setProfile({
        name: data.name || "",
        email: data.email || "",
        phone: data.phone || "",
      });
    } catch (err: any) {
      setModalError(
        err.response?.data?.message || "Unable to load teacher profile."
      );
    } finally {
      setLoadingProfile(false);
    }
  };

  // Close modal
  const closeProfileModal = () => {
    setProfileModalOpen(false);
    setModalError("");
    setProfileErrors({});
    setPasswordErrors({});
    setPasswordData({
      currentPassword: "",
      newPassword: "",
    });
  };

  // Update profile fields
  const handleProfileChange = (field: keyof Profile, value: string) => {
    setProfile((previous) => ({
      ...previous,
      [field]: value,
    }));

    setProfileErrors({});
    setProfileMessage("");
    setModalError("");
  };

  // Update password fields
  const handlePasswordChange = (
    field: keyof PasswordData,
    value: string
  ) => {
    setPasswordData((previous) => ({
      ...previous,
      [field]: value,
    }));

    setPasswordErrors({});
    setPasswordMessage("");
    setModalError("");
  };

  // Save teacher profile
  const handleProfileSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setProfileMessage("");
    setModalError("");

    const result = profileSchema.safeParse(profile);

    if (!result.success) {
      const errors: Record<string, string> = {};

      result.error.issues.forEach((issue) => {
        const field = issue.path[0];

        if (field) {
          errors[String(field)] = issue.message;
        }
      });

      setProfileErrors(errors);
      return;
    }

    setSavingProfile(true);

    try {
      const response = await api.put("/teacher/profile", result.data);
      const updatedProfile = response.data.profile;

      setProfile({
        name: updatedProfile.name,
        email: updatedProfile.email,
        phone: updatedProfile.phone || "",
      });

      setTeacherName(updatedProfile.name);

      // Update stored non-sensitive user information
      try {
        const storedUser = JSON.parse(
          localStorage.getItem("user") || "{}"
        );

        localStorage.setItem(
          "user",
          JSON.stringify({
            ...storedUser,
            name: updatedProfile.name,
            email: updatedProfile.email,
          })
        );
      } catch {
        // Server profile has already been updated.
      }

      setProfileMessage("Profile updated successfully.");
      setProfileErrors({});
    } catch (err: any) {
      setModalError(
        err.response?.data?.message || "Unable to update teacher profile."
      );
    } finally {
      setSavingProfile(false);
    }
  };

  // Change teacher password
  const handlePasswordSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setPasswordMessage("");
    setModalError("");

    const result = passwordSchema.safeParse(passwordData);

    if (!result.success) {
      const errors: Record<string, string> = {};

      result.error.issues.forEach((issue) => {
        const field = issue.path[0];

        if (field) {
          errors[String(field)] = issue.message;
        }
      });

      setPasswordErrors(errors);
      return;
    }

    setChangingPassword(true);

    try {
      const response = await api.patch(
        "/teacher/profile/change-password",
        result.data
      );

      setPasswordMessage(
        response.data.message || "Password changed successfully."
      );

      setPasswordData({
        currentPassword: "",
        newPassword: "",
      });

      setPasswordErrors({});
    } catch (err: any) {
      setModalError(
        err.response?.data?.message || "Unable to change password."
      );
    } finally {
      setChangingPassword(false);
    }
  };

  // Logout only the Teacher session
  const handleLogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      await api.post("/auth/logout", { role: "teacher" });

      localStorage.removeItem("user");

      router.replace(loginPath);
    } catch (error) {
      console.error("Logout failed:", error);
      setLoggingOut(false);
      alert("Unable to log out. Please try again.");
    }
  };

  // Authentication loading state
  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <p className="text-sm text-slate-600">
          Checking authorization...
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-slate-100">

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-72 shrink-0 flex-col overflow-hidden bg-slate-900 text-white transition-transform duration-300 lg:fixed lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >

        {/* Logo */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-700 px-5">

          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-600 p-2">
              <BookOpen className="h-5 w-5 text-white" />
            </div>

            <div>
              <h1 className="text-lg font-bold">EduConnect</h1>
              <p className="text-[11px] text-slate-400">
                Teacher Panel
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

        {/* Navigation */}
        <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-4">

          <p className="mb-3 shrink-0 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Main Menu
          </p>

          <div className="flex flex-col gap-1">
            {menuItems.map((item) => {
              const Icon = item.icon;

              const opaquePath = getOpaquePath(item.path) ?? item.path;

              const isActive =
                pathname === opaquePath ||
                (item.path === "/teacher/subjects" &&
                  pathname.startsWith(`${opaquePath}/`));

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

        {/* Teacher Profile and Logout */}
        <div className="shrink-0 border-t border-slate-700 p-3">

          {/* Clickable Teacher Profile */}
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
                  {teacherName}
                </p>
                <p className="text-xs text-slate-400">Teacher</p>
              </div>
            </div>

            <ChevronDown
              className={`h-4 w-4 text-slate-400 transition-transform ${
                profileMenuOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {/* Edit Profile Option */}
          {profileMenuOpen && (
            <button
              type="button"
              onClick={openProfileModal}
              className="mb-2 flex w-full items-center gap-3 rounded-lg px-4 py-2.5 text-sm text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              <Pencil className="h-4 w-4" />
              Edit Profile
            </button>
          )}

          {/* Logout */}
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

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden lg:ml-72">

        {/* Top Navbar */}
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
              Teacher Panel
            </h2>
          </div>

          <div className="text-sm text-slate-500">
            Teacher
          </div>
        </header>

        {/* Page Content */}
        <main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {children}
        </main>
      </div>

      {/* EDIT PROFILE MODAL */}
      {profileModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              closeProfileModal();
            }
          }}
        >
          <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-2xl">

            {/* Modal Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Edit Profile
                </h2>
                <p className="text-sm text-slate-500">
                  Manage your personal information and password.
                </p>
              </div>

              <button
                type="button"
                onClick={closeProfileModal}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                aria-label="Close edit profile"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-6 p-6">

              {modalError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {modalError}
                </div>
              )}

              {loadingProfile ? (
                <div className="flex min-h-40 items-center justify-center gap-2 text-sm text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Loading profile...
                </div>
              ) : (
                <>
                  {/* Profile Information */}
                  <section className="rounded-xl border border-slate-200 p-5">
                    <div className="mb-5 flex items-center gap-3">
                      <div className="rounded-lg bg-blue-100 p-2 text-blue-700">
                        <User className="h-5 w-5" />
                      </div>

                      <div>
                        <h3 className="font-semibold text-slate-900">
                          Profile Information
                        </h3>
                        <p className="text-xs text-slate-500">
                          Update your personal account details.
                        </p>
                      </div>
                    </div>

                    <form
                      onSubmit={handleProfileSubmit}
                      className="space-y-4"
                    >
                      <div className="space-y-1.5">
                        <label
                          htmlFor="teacher-name"
                          className="text-sm font-medium text-slate-700"
                        >
                          Full Name
                        </label>

                        <input
                          id="teacher-name"
                          type="text"
                          value={profile.name}
                          onChange={(e) =>
                            handleProfileChange("name", e.target.value)
                          }
                          placeholder="Enter your full name"
                          className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />

                        {profileErrors.name && (
                          <p className="text-xs text-red-600">
                            {profileErrors.name}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="teacher-email"
                          className="text-sm font-medium text-slate-700"
                        >
                          Email Address
                        </label>

                        <input
                          id="teacher-email"
                          type="email"
                          value={profile.email}
                          onChange={(e) =>
                            handleProfileChange("email", e.target.value)
                          }
                          placeholder="Enter your email"
                          className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />

                        {profileErrors.email && (
                          <p className="text-xs text-red-600">
                            {profileErrors.email}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="teacher-phone"
                          className="text-sm font-medium text-slate-700"
                        >
                          Phone Number
                        </label>

                        <input
                          id="teacher-phone"
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          value={profile.phone}
                          onChange={(e) =>
                            handleProfileChange(
                              "phone",
                              e.target.value.replace(/\D/g, "").slice(0, 10)
                            )
                          }
                          placeholder="Enter 10-digit phone number"
                          className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />

                        <p className="text-xs text-slate-500">
                          Enter exactly 10 digits.
                        </p>

                        {profileErrors.phone && (
                          <p className="text-xs text-red-600">
                            {profileErrors.phone}
                          </p>
                        )}
                      </div>

                      {profileMessage && (
                        <p className="text-sm text-green-600">
                          {profileMessage}
                        </p>
                      )}

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={savingProfile}
                          className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {savingProfile ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Save className="h-4 w-4" />
                          )}
                          Save Profile
                        </button>
                      </div>
                    </form>
                  </section>

                  {/* Change Password */}
                  <section className="rounded-xl border border-slate-200 p-5">
                    <div className="mb-5 flex items-center gap-3">
                      <div className="rounded-lg bg-purple-100 p-2 text-purple-700">
                        <Lock className="h-5 w-5" />
                      </div>

                      <div>
                        <h3 className="font-semibold text-slate-900">
                          Change Password
                        </h3>
                        <p className="text-xs text-slate-500">
                          Update your account password securely.
                        </p>
                      </div>
                    </div>

                    <form
                      onSubmit={handlePasswordSubmit}
                      className="space-y-4"
                    >
                      <div className="space-y-1.5">
                        <label
                          htmlFor="teacher-current-password"
                          className="text-sm font-medium text-slate-700"
                        >
                          Current Password
                        </label>

                        <input
                          id="teacher-current-password"
                          type="password"
                          autoComplete="current-password"
                          value={passwordData.currentPassword}
                          onChange={(e) =>
                            handlePasswordChange(
                              "currentPassword",
                              e.target.value
                            )
                          }
                          placeholder="Enter current password"
                          className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />

                        {passwordErrors.currentPassword && (
                          <p className="text-xs text-red-600">
                            {passwordErrors.currentPassword}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="teacher-new-password"
                          className="text-sm font-medium text-slate-700"
                        >
                          New Password
                        </label>

                        <input
                          id="teacher-new-password"
                          type="password"
                          autoComplete="new-password"
                          value={passwordData.newPassword}
                          onChange={(e) =>
                            handlePasswordChange(
                              "newPassword",
                              e.target.value
                            )
                          }
                          placeholder="Enter new password"
                          className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />

                        <p className="text-xs text-slate-500">
                          Password must contain at least 6 characters.
                        </p>

                        {passwordErrors.newPassword && (
                          <p className="text-xs text-red-600">
                            {passwordErrors.newPassword}
                          </p>
                        )}
                      </div>

                      {passwordMessage && (
                        <p className="text-sm text-green-600">
                          {passwordMessage}
                        </p>
                      )}

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={changingPassword}
                          className="inline-flex items-center gap-2 rounded-md bg-purple-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {changingPassword && (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          )}
                          Change Password
                        </button>
                      </div>
                    </form>
                  </section>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TeacherLayout;
