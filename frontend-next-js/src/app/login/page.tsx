
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import axios from "axios";

import { z } from "zod";
import { useForm, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  BookOpen,
} from "lucide-react";

import api from "@/services/api";
import { getOpaquePath } from "@/lib/route-map";

// ==========================================
// LOGIN VALIDATION
// ==========================================

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Enter a valid email address."),

  password: z
    .string()
    .min(1, "Password is required.")
    .max(100, "Password cannot exceed 100 characters."),
});

type LoginForm = z.infer<typeof loginSchema>;

// ==========================================
// LOGIN RESPONSE
// ==========================================

interface LoginUser {
  id: string;
  name: string;
  email: string;
  role: "superadmin" | "teacher" | "student";
}

interface LoginResponse {
  success: boolean;
  message: string;
  user: LoginUser;
}

// ==========================================
// LOGIN PAGE
// ==========================================

export default function LoginPage() {
  const router = useRouter();

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const homePath = getOpaquePath("/") ?? "/";
  const registerPath = getOpaquePath("/register") ?? "/register";

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  // ==========================================
  // HANDLE LOGIN
  // ==========================================

  const handleLogin: SubmitHandler<LoginForm> = async (data) => {
    try {
      setLoading(true);
      setError("");

      const response = await api.post<LoginResponse>(
        "/auth/login",
        {
          email: data.email.trim().toLowerCase(),
          password: data.password,
        }
      );

      const user = response.data.user;

      localStorage.setItem(
        "user",
        JSON.stringify(user)
      );

      // Role-based opaque dashboard redirects
      if (user.role === "superadmin") {
        router.push(getOpaquePath("/admin/dashboard") ?? "/admin/dashboard");
      } else if (user.role === "teacher") {
        router.push(getOpaquePath("/teacher/dashboard") ?? "/teacher/dashboard");
      } else if (user.role === "student") {
        router.push(getOpaquePath("/student/dashboard") ?? "/student/dashboard");
      }
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        setError(
          error.response?.data?.message ||
            "Unable to login. Please try again."
        );
      } else {
        setError("Unable to login. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">

        {/* Logo */}
        <Link
          href={homePath}
          className="mb-8 flex items-center justify-center gap-2"
        >
          <BookOpen className="h-8 w-8 text-blue-600" />

          <span className="text-2xl font-bold text-slate-900">
            EduConnect
          </span>
        </Link>

        {/* Heading */}
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-slate-900">
            Welcome Back
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Sign in to continue your learning journey.
          </p>
        </div>

        {/* Login Form */}
        <form
          onSubmit={handleSubmit(handleLogin)}
          className="space-y-5"
          noValidate
        >

          {/* Email */}
          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Email Address
            </label>

            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

              <input
                id="email"
                type="email"
                placeholder="Enter your email"
                autoComplete="email"
                {...register("email")}
                className="w-full rounded-lg border border-slate-300 py-3 pl-11 pr-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            {errors.email && (
              <p className="mt-1 text-sm text-red-600">
                {errors.email.message}
              </p>
            )}
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Password
            </label>

            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                autoComplete="current-password"
                {...register("password")}
                className="w-full rounded-lg border border-slate-300 py-3 pl-11 pr-12 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label={
                  showPassword ? "Hide password" : "Show password"
                }
              >
                {showPassword ? (
                  <EyeOff className="h-5 w-5" />
                ) : (
                  <Eye className="h-5 w-5" />
                )}
              </button>
            </div>

            {errors.password && (
              <p className="mt-1 text-sm text-red-600">
                {errors.password.message}
              </p>
            )}
          </div>

          {/* Backend Error Message */}
          {error && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
              {error}
            </div>
          )}

          {/* Login Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        {/* Register Link */}
        <p className="mt-6 text-center text-sm text-slate-600">
          Don't have an account?{" "}

          <Link
            href={registerPath}
            className="font-semibold text-blue-600 hover:text-blue-700"
          >
            Create Account
          </Link>
        </p>

        {/* Home Link */}
        <div className="mt-4 text-center">
          <Link
            href={homePath}
            className="text-sm text-slate-500 hover:text-blue-600"
          >
            ← Back to Home
          </Link>
        </div>

      </div>
    </div>
  );
}
