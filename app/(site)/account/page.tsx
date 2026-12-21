"use client";

import { useState } from "react";

import { PageHeader } from "@/components/dashboard-ui";
import { useToast } from "@/components/toast-provider";
import { changeBrokerPassword, errorMessage } from "@/lib/api";

export default function AccountPage() {
  const toast = useToast();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState({ current: "", next: "", confirm: "" });
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const found = { current: "", next: "", confirm: "" };
    if (currentPassword === "") found.current = "Enter your current password.";
    if (newPassword.length < 8) found.next = "The new password needs at least 8 characters.";
    if (confirmPassword !== newPassword) found.confirm = "The passwords do not match.";
    setErrors(found);
    if (found.current || found.next || found.confirm) return;

    setSaving(true);
    try {
      await changeBrokerPassword(currentPassword, newPassword);
      toast.showSuccess("Password changed.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      toast.showError(errorMessage(error));
    }
    setSaving(false);
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Settings" title="Change password" description="Use at least 8 characters. You stay signed in on this device." />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="rise-in flex max-w-md flex-col gap-6 rounded-[16px] border border-[var(--color-frame)] bg-white p-6 sm:p-8"
      >
        <label className="flex flex-col gap-2 text-sm font-medium">
          Current password
          <input
            type="password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            autoComplete="current-password"
            aria-invalid={errors.current !== ""}
            className="input input-lg"
          />
          {errors.current && <span className="text-[13px] font-normal text-[#b3261e]">{errors.current}</span>}
        </label>

        <label className="flex flex-col gap-2 text-sm font-medium">
          New password
          <input
            type="password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            autoComplete="new-password"
            aria-invalid={errors.next !== ""}
            className="input input-lg"
          />
          {errors.next && <span className="text-[13px] font-normal text-[#b3261e]">{errors.next}</span>}
        </label>

        <label className="flex flex-col gap-2 text-sm font-medium">
          Confirm new password
          <input
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
            aria-invalid={errors.confirm !== ""}
            className="input input-lg"
          />
          {errors.confirm && <span className="text-[13px] font-normal text-[#b3261e]">{errors.confirm}</span>}
        </label>

        <button type="submit" disabled={saving} className="btn btn-primary btn-lg w-full">
          {saving ? "Saving…" : "Change password"}
        </button>
      </form>
    </div>
  );
}
