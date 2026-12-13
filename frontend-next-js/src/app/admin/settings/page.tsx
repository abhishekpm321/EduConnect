
"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import api from "@/services/api";

import { User, Lock, Save } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

// TypeScript interfaces
interface Profile {
  name: string;
  email: string;
  phone: string;
}

interface PasswordData {
  currentPassword: string;
  newPassword: string;
}

function Settings() {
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

  const [profileMessage, setProfileMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [error, setError] = useState("");

  // Fetch admin profile
  const fetchProfile = async () => {
    try {
      const response = await api.get("/admin/profile");

      setProfile({
        name: response.data.profile.name || "",
        email: response.data.profile.email || "",
        phone: response.data.profile.phone || "",
      });
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        setError(
          error.response?.data?.message ||
            "Failed to load admin profile."
        );
      } else {
        setError("Failed to load admin profile.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  // Handle profile input changes
  const handleProfileChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const { name, value } = e.target;

    setProfile((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // Handle password input changes
  const handlePasswordChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const { name, value } = e.target;

    setPasswordData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // Update profile
  const handleProfileSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    setSavingProfile(true);
    setProfileMessage("");
    setError("");

    try {
      const response = await api.put("/admin/profile", profile);

      setProfile({
        name: response.data.profile.name,
        email: response.data.profile.email,
        phone: response.data.profile.phone || "",
      });

      // Update stored user information
      const storedUser = JSON.parse(
        localStorage.getItem("user") || "{}"
      );

      localStorage.setItem(
        "user",
        JSON.stringify({
          ...storedUser,
          name: response.data.profile.name,
          email: response.data.profile.email,
        })
      );

      setProfileMessage(response.data.message);
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        setError(
          error.response?.data?.message ||
            "Failed to update profile."
        );
      } else {
        setError("Failed to update profile.");
      }
    } finally {
      setSavingProfile(false);
    }
  };

  // Change password
  const handlePasswordSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    setChangingPassword(true);
    setPasswordMessage("");
    setError("");

    try {
      const response = await api.patch(
        "/admin/profile/change-password",
        passwordData
      );

      setPasswordMessage(response.data.message);

      setPasswordData({
        currentPassword: "",
        newPassword: "",
      });
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        setError(
          error.response?.data?.message ||
            "Failed to change password."
        );
      } else {
        setError("Failed to change password.");
      }
    } finally {
      setChangingPassword(false);
    }
  };

  // Loading screen
  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <p className="text-muted-foreground">
          Loading admin settings...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">

      {/* Page Heading */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Admin Profile & Settings
        </h1>

        <p className="mt-1 text-muted-foreground">
          Manage your account information and password.
        </p>
      </div>

      {/* Error Message */}
      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Profile Information */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-100 p-3 text-blue-600">
              <User size={22} />
            </div>

            <div>
              <CardTitle>Profile Information</CardTitle>
              <CardDescription className="mt-1">
                Update your personal information.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <form
            onSubmit={handleProfileSubmit}
            className="max-w-2xl space-y-5"
          >
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>

              <Input
                id="name"
                type="text"
                name="name"
                value={profile.name}
                onChange={handleProfileChange}
                placeholder="Enter your full name"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email Address</Label>

              <Input
                id="email"
                type="email"
                name="email"
                value={profile.email}
                onChange={handleProfileChange}
                placeholder="Enter your email address"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>

              <Input
                id="phone"
                type="tel"
                name="phone"
                value={profile.phone}
                onChange={handleProfileChange}
                placeholder="Enter your phone number"
              />
            </div>

            {profileMessage && (
              <p className="text-sm text-green-600">
                {profileMessage}
              </p>
            )}

            <Button
              type="submit"
              disabled={savingProfile}
              className="gap-2"
            >
              <Save size={18} />
              {savingProfile ? "Saving..." : "Save Profile"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-purple-100 p-3 text-purple-600">
              <Lock size={22} />
            </div>

            <div>
              <CardTitle>Change Password</CardTitle>
              <CardDescription className="mt-1">
                Update your account password securely.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <form
            onSubmit={handlePasswordSubmit}
            className="max-w-2xl space-y-5"
          >
            <div className="space-y-2">
              <Label htmlFor="currentPassword">
                Current Password
              </Label>

              <Input
                id="currentPassword"
                type="password"
                name="currentPassword"
                value={passwordData.currentPassword}
                onChange={handlePasswordChange}
                placeholder="Enter current password"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="newPassword">
                New Password
              </Label>

              <Input
                id="newPassword"
                type="password"
                name="newPassword"
                value={passwordData.newPassword}
                onChange={handlePasswordChange}
                placeholder="Enter new password"
                minLength={6}
                required
              />

              <p className="text-xs text-muted-foreground">
                Password must contain at least 6 characters.
              </p>
            </div>

            {passwordMessage && (
              <p className="text-sm text-green-600">
                {passwordMessage}
              </p>
            )}

            <Button
              type="submit"
              disabled={changingPassword}
              className="gap-2"
            >
              <Lock size={18} />
              {changingPassword
                ? "Updating..."
                : "Change Password"}
            </Button>
          </form>
        </CardContent>
      </Card>

    </div>
  );
}

export default Settings;
