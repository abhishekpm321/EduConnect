
"use client";

import { useEffect, useState, type FormEvent } from "react";
import api from "@/services/api";

import { z } from "zod";

import { User, Lock, Save, Loader2 } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

const profileSchema = z.object({
  name: z.string().trim().min(3, "Name must contain at least 3 characters."),
  email: z.string().trim().email("Enter a valid email address."),
  phone: z.string().trim().refine(
    (value) => value === "" || /^[0-9+\-\s()]{7,20}$/.test(value),
    "Enter a valid phone number."
  ),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required."),
  newPassword: z.string().min(6, "New password must contain at least 6 characters."),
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

export default function TeacherProfilePage() {
  const [profile, setProfile] = useState<Profile>({
    name: "",
    email: "",
    phone: "",
  });

  const [passwordData, setPasswordData] = useState<PasswordData>({
    currentPassword: "",
    newPassword: "",
  });

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const [error, setError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");

  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await api.get("/teacher/profile");
        const data = response.data.profile;

        setProfile({
          name: data.name || "",
          email: data.email || "",
          phone: data.phone || "",
        });
      } catch (err: any) {
        setError(
          err.response?.data?.message || "Unable to load teacher profile."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const handleProfileChange = (field: keyof Profile, value: string) => {
    setProfile((previous) => ({ ...previous, [field]: value }));
    setProfileErrors({});
    setProfileMessage("");
    setError("");
  };

  const handlePasswordChange = (
    field: keyof PasswordData,
    value: string
  ) => {
    setPasswordData((previous) => ({ ...previous, [field]: value }));
    setPasswordErrors({});
    setPasswordMessage("");
    setError("");
  };

  const handleProfileSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setProfileMessage("");
    setError("");

    const result = profileSchema.safeParse(profile);

    if (!result.success) {
      const errors: Record<string, string> = {};

      result.error.issues.forEach((issue) => {
        const field = issue.path[0];
        if (field) errors[String(field)] = issue.message;
      });

      setProfileErrors(errors);
      return;
    }

    setSavingProfile(true);

    try {
      const response = await api.put("/teacher/profile", result.data);
      const updatedProfile = response.data.profile;

      const updated = {
        name: updatedProfile.name,
        email: updatedProfile.email,
        phone: updatedProfile.phone || "",
      };

      setProfile(updated);

      try {
        const storedUser = JSON.parse(
          localStorage.getItem("user") || "{}"
        );

        localStorage.setItem(
          "user",
          JSON.stringify({
            ...storedUser,
            name: updated.name,
            email: updated.email,
          })
        );
      } catch {
        // Profile was saved on the server even if local storage could not update.
      }

      setProfileMessage("Profile updated successfully.");
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Unable to update profile."
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setPasswordMessage("");
    setError("");

    const result = passwordSchema.safeParse(passwordData);

    if (!result.success) {
      const errors: Record<string, string> = {};

      result.error.issues.forEach((issue) => {
        const field = issue.path[0];
        if (field) errors[String(field)] = issue.message;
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
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Unable to change password."
      );
    } finally {
      setChangingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        <span>Loading teacher settings...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Teacher Profile & Settings
        </h1>
        <p className="text-muted-foreground">
          Manage your account information and password.
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-100 p-2 text-blue-700">
              <User className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Profile Information</CardTitle>
              <CardDescription>
                Update your personal account details.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleProfileSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                value={profile.name}
                onChange={(e) => handleProfileChange("name", e.target.value)}
                placeholder="Enter your full name"
              />
              {profileErrors.name && (
                <p className="text-sm text-red-600">{profileErrors.name}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                type="email"
                value={profile.email}
                onChange={(e) => handleProfileChange("email", e.target.value)}
                placeholder="Enter your email"
              />
              {profileErrors.email && (
                <p className="text-sm text-red-600">{profileErrors.email}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                value={profile.phone}
                onChange={(e) => handleProfileChange("phone", e.target.value)}
                placeholder="Enter your phone number"
              />
              {profileErrors.phone && (
                <p className="text-sm text-red-600">{profileErrors.phone}</p>
              )}
            </div>

            {profileMessage && (
              <p className="text-sm text-green-600">{profileMessage}</p>
            )}

            <Button type="submit" disabled={savingProfile}>
              {savingProfile ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              Save Profile
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-purple-100 p-2 text-purple-700">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Change Password</CardTitle>
              <CardDescription>
                Update your account password securely.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={handlePasswordSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">Current Password</Label>
              <Input
                id="currentPassword"
                type="password"
                autoComplete="current-password"
                value={passwordData.currentPassword}
                onChange={(e) =>
                  handlePasswordChange("currentPassword", e.target.value)
                }
                placeholder="Enter current password"
              />
              {passwordErrors.currentPassword && (
                <p className="text-sm text-red-600">
                  {passwordErrors.currentPassword}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="newPassword">New Password</Label>
              <Input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                value={passwordData.newPassword}
                onChange={(e) =>
                  handlePasswordChange("newPassword", e.target.value)
                }
                placeholder="Enter new password"
              />
              {passwordErrors.newPassword && (
                <p className="text-sm text-red-600">
                  {passwordErrors.newPassword}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Password must contain at least 6 characters.
              </p>
            </div>

            {passwordMessage && (
              <p className="text-sm text-green-600">{passwordMessage}</p>
            )}

            <Button type="submit" disabled={changingPassword}>
              {changingPassword && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Change Password
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
