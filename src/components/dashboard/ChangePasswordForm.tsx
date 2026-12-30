import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { KeyRound, Loader2, Mail, Save, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { PasswordMatchFeedback, PasswordStrengthFeedback } from "@/components/PasswordFeedback";
import { PasswordInput } from "@/components/PasswordInput";
import { Label } from "@/components/ui/label";
import { authApi } from "@/lib/api-client";
import { firstError, passwordSchema } from "@/lib/profile-validation";

export function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!currentPassword) {
      setError("Enter your current password");
      return;
    }
    const parsed = passwordSchema.safeParse(newPassword);
    if (!parsed.success) {
      setError(firstError(parsed.error));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("The new passwords don't match");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await authApi.updatePassword({ password: newPassword, currentPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Your password has been changed");
    } catch (updateError) {
      const message =
        updateError instanceof Error ? updateError.message : "Couldn't change the password";
      if (message.toLowerCase().includes("current password")) {
        setError(message);
      } else {
        toast.error(message);
      }
    } finally {
      setSaving(false);
    }
  }

  const hasInput = Boolean(currentPassword || newPassword || confirmPassword);

  function cancel() {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError(null);
  }

  return (
    <div className="grid gap-6">
      <section className="dash-card min-w-0 p-5 sm:p-7">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight">
          <KeyRound className="size-5 text-primary" />
          Change Password
        </h2>
        <form onSubmit={submit} className="mt-5 grid gap-4 sm:max-w-md" noValidate>
          <div className="space-y-2">
            <Label htmlFor="current-password">Current Password</Label>
            <PasswordInput
              id="current-password"
              value={currentPassword}
              onChange={(event) => {
                setCurrentPassword(event.target.value);
                if (error) setError(null);
              }}
              autoComplete="current-password"
              className="h-11 bg-[var(--dash-layer-3)]"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-password">New Password</Label>
            <PasswordInput
              id="new-password"
              value={newPassword}
              onChange={(event) => {
                setNewPassword(event.target.value);
                if (error) setError(null);
              }}
              autoComplete="new-password"
              className="h-11 bg-[var(--dash-layer-3)]"
            />
            <PasswordStrengthFeedback password={newPassword} currentPassword={currentPassword} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm-password">Confirm Password</Label>
            <PasswordInput
              id="confirm-password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                if (error) setError(null);
              }}
              autoComplete="new-password"
              className="h-11 bg-[var(--dash-layer-3)]"
            />
            <PasswordMatchFeedback password={newPassword} confirmPassword={confirmPassword} />
          </div>
          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex flex-col gap-3 rounded-xl bg-[color-mix(in_oklab,var(--dash-layer-1)_42%,var(--dash-layer-2))] p-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {saving
                ? "Saving changes…"
                : hasInput
                  ? "Ready to save your new password"
                  : "Clear the fields to undo your changes"}
            </p>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={!hasInput || saving}
                onClick={cancel}
                className="min-h-10 flex-1 gap-2 px-4 sm:flex-none"
              >
                <X className="size-4 shrink-0" aria-hidden="true" />
                <span>Cancel</span>
              </Button>
              <Button
                type="submit"
                disabled={!hasInput || saving}
                className="min-h-10 flex-1 gap-2 px-4 sm:flex-none"
              >
                {saving ? (
                  <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="size-4 shrink-0" aria-hidden="true" />
                )}
                <span>{saving ? "Saving…" : "Save password"}</span>
              </Button>
            </div>
          </div>
        </form>
        <div className="mt-6 space-y-3 rounded-xl bg-[color-mix(in_oklab,var(--dash-layer-1)_42%,var(--dash-layer-2))] p-4">
          <p className="text-sm text-muted-foreground">
            No current password? Set or reset it through your account email
          </p>
          <Button asChild variant="outline" className="h-auto min-h-9 whitespace-normal text-start">
            <Link to="/forgot-password">
              <Mail className="me-2 size-4 shrink-0" />
              Set or reset password by email
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
