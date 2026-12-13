
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import axios from "axios";
import api from "@/services/api";

import {
  LayoutDashboard,
  Users,
  UserCheck,
  BookOpen,
  LogOut,
  GraduationCap,
  Menu,
  X,
  ChartNoAxesCombined,
  ChevronDown,
  Pencil,
  Save,
} from "lucide-react";

import { getOpaquePath } from "@/lib/route-map";

interface AdminLayoutProps {
  children: ReactNode;
}

const profileSchema = z.object({
  name: z.string().trim().min(2, "Name must contain at least 2 characters.").max(50, "Name cannot exceed 50 characters."),
  email: z.string().trim().email("Please enter a valid email address."),
  phone: z.string().trim().refine(
    (value) => value === "" || /^[6-9]\d{9}$/.test(value),
    "Enter a valid 10-digit Indian mobile number."
  ),
});

type ProfileForm = z.infer<typeof profileSchema>;

function AdminLayout({ children }: AdminLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();

  const loginPath = getOpaquePath("/login") ?? "/login";

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: "", email: "", phone: "" },
    mode: "onBlur",
  });

  // Verify Super Admin authentication through the HttpOnly cookie.
  useEffect(() => {
    let isMounted = true;

    const checkAuthentication = async () => {
      try {
        const response = await api.get("/admin/profile");
        const adminProfile = response.data.profile;

        if (!adminProfile) {
          throw new Error("Admin profile not found.");
        }

        if (isMounted) {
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

  const menuItems = [
    { name: "Dashboard", path: "/admin/dashboard", icon: LayoutDashboard },
    { name: "Registration Approvals", path: "/admin/approvals", icon: UserCheck },
    { name: "Student Management", path: "/admin/students", icon: Users },
    { name: "Teacher Management", path: "/admin/teachers", icon: GraduationCap },
    { name: "Subject Management", path: "/admin/subjects", icon: BookOpen },
    { name: "Reports & Statistics", path: "/admin/reports", icon: ChartNoAxesCombined },
  ];

  const openEditProfile = async () => {
    setProfileMenuOpen(false);
    setEditModalOpen(true);
    setProfileLoading(true);
    setProfileError("");
    setProfileMessage("");

    try {
      const response = await api.get("/admin/profile");
      const adminProfile = response.data.profile;

      reset({
        name: adminProfile.name || "",
        email: adminProfile.email || "",
        phone: adminProfile.phone || "",
      });
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        setProfileError(error.response?.data?.message || "Failed to load admin profile.");
      } else {
        setProfileError("Failed to load admin profile.");
      }
    } finally {
      setProfileLoading(false);
    }
  };

  const closeEditProfile = () => {
    if (savingProfile) return;
    setEditModalOpen(false);
    setProfileError("");
    setProfileMessage("");
  };

  const handleProfileSubmit = async (data: ProfileForm) => {
    setSavingProfile(true);
    setProfileError("");
    setProfileMessage("");

    try {
      const response = await api.put("/admin/profile", data);
      const updatedProfile = response.data.profile;

      reset({
        name: updatedProfile.name,
        email: updatedProfile.email,
        phone: updatedProfile.phone || "",
      });

      const storedUser = JSON.parse(localStorage.getItem("user") || "{}");

      localStorage.setItem(
        "user",
        JSON.stringify({
          ...storedUser,
          name: updatedProfile.name,
          email: updatedProfile.email,
          phone: updatedProfile.phone || "",
        })
      );

      setProfileMessage(response.data.message || "Profile updated successfully.");

      setTimeout(() => {
        setEditModalOpen(false);
        setProfileMessage("");
      }, 1000);
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        setProfileError(error.response?.data?.message || "Failed to update profile.");
      } else {
        setProfileError("Failed to update profile.");
      }
    } finally {
      setSavingProfile(false);
    }
  };

  // Logout only the Super Admin session.
  const handleLogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      await api.post("/auth/logout", {
        role: "superadmin",
      });

      localStorage.removeItem("user");
      router.replace(loginPath);
    } catch (error) {
      console.error("Logout failed:", error);
      setLoggingOut(false);
      alert("Unable to log out. Please try again.");
    }
  };

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <p className="text-sm text-slate-600">Checking authorization...</p>
      </div>
    );
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-slate-100">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-72 shrink-0 flex-col overflow-hidden bg-slate-900 text-white transition-transform duration-300 lg:fixed lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-700 px-5">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-600 p-2">
              <BookOpen className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold">EduConnect</h1>
              <p className="text-[11px] text-slate-400">Administration Panel</p>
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

        <nav className="flex min-h-0 flex-1 flex-col overflow-hidden px-3 py-4">
          <p className="mb-3 shrink-0 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Main Menu
          </p>

          <div className="flex flex-col gap-1">
            {menuItems.map((item) => {
              const Icon = item.icon;

              const opaquePath = getOpaquePath(item.path) ?? item.path;
              const isActive = pathname === opaquePath;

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
              <div>
                <p className="text-sm font-semibold">Super Admin</p>
                <p className="text-xs text-slate-400">Administrator</p>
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
              onClick={openEditProfile}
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

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden lg:ml-72">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="text-slate-600 lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-6 w-6" />
            </button>
            <h2 className="text-lg font-semibold text-slate-800">Admin Panel</h2>
          </div>
          <div className="text-sm text-slate-500">Super Admin</div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {children}
        </main>
      </div>

      {editModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeEditProfile();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-profile-title"
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
          >
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 id="edit-profile-title" className="text-xl font-bold text-slate-800">
                  Edit Profile
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Update your administrator information.
                </p>
              </div>

              <button
                type="button"
                onClick={closeEditProfile}
                disabled={savingProfile}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {profileLoading ? (
              <div className="flex min-h-40 items-center justify-center">
                <p className="text-sm text-slate-500">Loading profile...</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit(handleProfileSubmit)} className="space-y-4">
                <div>
                  <label htmlFor="profile-name" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Full Name
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    {...register("name")}
                    className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 ${
                      errors.name ? "border-red-400" : "border-slate-300"
                    }`}
                    placeholder="Enter your full name"
                  />
                  {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
                </div>

                <div>
                  <label htmlFor="profile-email" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Email Address
                  </label>
                  <input
                    id="profile-email"
                    type="email"
                    {...register("email")}
                    className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 ${
                      errors.email ? "border-red-400" : "border-slate-300"
                    }`}
                    placeholder="Enter your email"
                  />
                  {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
                </div>

                <div>
                  <label htmlFor="profile-phone" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Phone Number
                  </label>
                  <input
                    id="profile-phone"
                    type="tel"
                    {...register("phone")}
                    className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 ${
                      errors.phone ? "border-red-400" : "border-slate-300"
                    }`}
                    placeholder="Enter your 10-digit phone number"
                  />
                  {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>}
                </div>

                {profileError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
                    {profileError}
                  </div>
                )}

                {profileMessage && (
                  <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
                    {profileMessage}
                  </div>
                )}

                <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={closeEditProfile}
                    disabled={savingProfile}
                    className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    {savingProfile ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminLayout;
