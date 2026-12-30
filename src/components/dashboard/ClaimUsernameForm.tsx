import { useState } from "react";
import { toast } from "sonner";

import { PasswordMatchFeedback, PasswordStrengthFeedback } from "@/components/PasswordFeedback";
import { PasswordInput } from "@/components/PasswordInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authApi } from "@/lib/api-client";
import { refreshCurrentFirebaseSession } from "@/lib/firebase-auth";
import { createMyProfile, isUsernameAvailable, isUsernameTakenError } from "@/lib/profiles";
import { firstError, passwordSchema, usernameSchema } from "@/lib/profile-validation";

export function ClaimUsernameForm({
  userId: _userId,
  requirePassword,
  onDone,
}: {
  userId: string;
  requirePassword: boolean;
  onDone: () => void;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const parsed = usernameSchema.safeParse(username);
    if (!parsed.success) {
      setError(firstError(parsed.error));
      return;
    }
    setError(null);

    if (requirePassword) {
      const parsedPassword = passwordSchema.safeParse(password);
      if (!parsedPassword.success) {
        setPasswordError(firstError(parsedPassword.error));
        return;
      }
      if (password !== confirmPassword) {
        setPasswordError("Passwords don't match");
        return;
      }
      setPasswordError(null);
    }

    setSaving(true);
    try {
      if (!(await isUsernameAvailable(parsed.data))) {
        setError("That username is already taken");
        return;
      }

      await createMyProfile(parsed.data);

      if (requirePassword) {
        try {
          await authApi.updatePassword({ password });
        } catch (passwordSaveError) {
          const message =
            passwordSaveError instanceof Error ? passwordSaveError.message.toLowerCase() : "";
          await refreshCurrentFirebaseSession().catch(() => null);
          toast.warning(
            message.includes("current password")
              ? "Your page is ready! Your account already has an email password."
              : "Your page is ready! You can set your email password in Account & Security.",
          );
          onDone();
          return;
        }
      }

      toast.success("Your page is ready!");
      onDone();
    } catch (insertError) {
      if (isUsernameTakenError(insertError)) {
        setError("That username is already taken");
        return;
      }
      const message = insertError instanceof Error ? insertError.message : "";
      const isRawFirestoreError =
        message.includes('"authInfo"') ||
        /permission-denied|missing or insufficient permissions/i.test(message);
      toast.error(
        isRawFirestoreError
          ? "We couldn't create your page. Please try again"
          : message || "Something went wrong",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="dash-card mx-auto max-w-md p-6 sm:p-8">
      <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
        Pick your username
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {requirePassword
          ? "This becomes your public link. Add a password too so you can sign in with email anytime."
          : "This becomes your public link — pick a name people will remember."}
      </p>
      <form onSubmit={save} className="mt-6 space-y-5">
        <div className="space-y-2">
          <Label htmlFor="claim-username">Username</Label>
          <div
            dir="ltr"
            className="flex items-center rounded-md bg-[var(--dash-layer-3)] px-3 shadow-[inset_0_1px_2px_oklch(0.2_0.015_250/0.06)] focus-within:ring-2 focus-within:ring-ring/45 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_1px_2px_rgba(0,0,0,0.32)]"
          >
            <span className="font-mono text-sm text-muted-foreground">/</span>
            <Input
              id="claim-username"
              value={username}
              onChange={(event) => setUsername(event.target.value.toLowerCase())}
              placeholder="yourname"
              className="h-11 bg-transparent px-2 shadow-none focus-visible:bg-transparent focus-visible:ring-0 dark:bg-transparent dark:shadow-none dark:focus-visible:bg-transparent"
            />
          </div>
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
        </div>
        {requirePassword ? (
          <>
            <div className="space-y-2">
              <Label htmlFor="claim-password">Password</Label>
              <PasswordInput
                id="claim-password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (passwordError) setPasswordError(null);
                }}
                placeholder="At least 8 characters"
                autoComplete="new-password"
                className="h-11 bg-[var(--dash-layer-3)]"
              />
              <PasswordStrengthFeedback password={password} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="claim-password-confirm">Confirm password</Label>
              <PasswordInput
                id="claim-password-confirm"
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  if (passwordError) setPasswordError(null);
                }}
                placeholder="Repeat your password"
                autoComplete="new-password"
                className="h-11 bg-[var(--dash-layer-3)]"
              />
              <PasswordMatchFeedback password={password} confirmPassword={confirmPassword} />
              {passwordError ? <p className="text-xs text-destructive">{passwordError}</p> : null}
            </div>
          </>
        ) : null}
        <Button type="submit" size="lg" className="w-full" disabled={saving}>
          {saving ? "Saving…" : "Claim it"}
        </Button>
      </form>
    </div>
  );
}
