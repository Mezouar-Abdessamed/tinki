import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authApi } from "@/lib/api-client";
import { sendFirebasePasswordResetEmail } from "@/lib/firebase-auth";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Reset your Tinki password" },
      {
        name: "description",
        content: "Get a one-time reset link to set a new password for your Tinki account.",
      },
      { property: "og:title", content: "Reset your Tinki password" },
      {
        property: "og:description",
        content: "Get a one-time reset link to set a new password for your Tinki account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    setSubmitting(true);
    try {
      const clientDispatched = await sendFirebasePasswordResetEmail(cleanEmail);
      await authApi.requestPasswordReset(cleanEmail, { clientDispatched });
    } catch {
      /* always show the same generic confirmation */
    } finally {
      setSent(true);
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="Enter your account email and we'll send a one-time reset link."
      footer={
        <Link to="/login" className="text-primary hover:underline">
          Back to log in
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-4">
          <p className="rounded-lg border border-border bg-surface p-4 text-sm leading-relaxed text-muted-foreground">
            If an account exists for that email, a password reset link has been sent to your inbox.
            The link works once and expires after an hour
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              dir="ltr"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              className="h-11 bg-surface"
              required
            />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={submitting}>
            {submitting ? "Sending…" : "Send reset link"}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
