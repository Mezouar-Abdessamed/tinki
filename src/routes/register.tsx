import { Link, createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AuthShell } from "@/components/AuthShell";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { IosInAppBrowserNotice } from "@/components/IosInAppBrowserNotice";
import { PasswordMatchFeedback, PasswordStrengthFeedback } from "@/components/PasswordFeedback";
import { PasswordInput } from "@/components/PasswordInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth";
import {
  completeGoogleRedirectIfPending,
  signInWithGooglePopup,
  warmUpFirebaseAuth,
  signUpWithEmailPasswordFirebase,
} from "@/lib/firebase-auth";
import { AUTH_PRECONNECT_LINKS } from "@/lib/font-loading";
import { useLanguage } from "@/lib/i18n";
import { signUpDirectly } from "@/lib/signup-flows";
import { EMAIL_SIGNUP_ENABLED, registrationEntryPath } from "@/lib/signup-config";
import { emailSchema, firstError, passwordSchema, usernameSchema } from "@/lib/profile-validation";

export const Route = createFileRoute("/register")({
  beforeLoad: () => {
    if (!EMAIL_SIGNUP_ENABLED) throw redirect({ to: registrationEntryPath(), replace: true });
  },
  head: () => ({
    meta: [
      { title: "Create your Tinki page" },
      {
        name: "description",
        content:
          "Claim your personal Tinki link, bring every social account together, and share a custom QR code.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { property: "og:title", content: "Create your Tinki page" },
      {
        property: "og:description",
        content:
          "Claim your personal Tinki link, bring every social account together, and share a custom QR code.",
      },
    ],
    links: [...AUTH_PRECONNECT_LINKS],
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { session, loading: authLoading } = useAuth();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<
    Partial<Record<"username" | "email" | "password" | "confirm", string>>
  >({});
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && session) navigate({ to: "/dashboard" });
  }, [authLoading, session, navigate]);

  useEffect(() => {
    let active = true;
    void warmUpFirebaseAuth();
    completeGoogleRedirectIfPending()
      .then((redirectSession) => {
        if (!active || !redirectSession) return;
        toast.success(t("Signed in with Google"));
        navigate({ to: "/dashboard" });
      })
      .catch((error: unknown) => {
        if (!active) return;
        toast.error(
          t(
            error instanceof Error ? error.message : "Google sign-in didn't work. Please try again",
          ),
        );
      });
    return () => {
      active = false;
    };
  }, [navigate, t]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!EMAIL_SIGNUP_ENABLED) return;
    type FieldKey = "username" | "email" | "password" | "confirm";
    const nextErrors: Partial<Record<FieldKey, string>> = {};

    const parsedUsername = usernameSchema.safeParse(username);
    if (!parsedUsername.success) nextErrors.username = firstError(parsedUsername.error);

    const parsedEmail = emailSchema.safeParse(email);
    if (!parsedEmail.success) nextErrors.email = firstError(parsedEmail.error);

    const parsedPassword = passwordSchema.safeParse(password);
    if (!parsedPassword.success) nextErrors.password = firstError(parsedPassword.error);

    if (password !== confirm) nextErrors.confirm = "Passwords don't match";

    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.keys(nextErrors).length > 0 || !parsedUsername.success || !parsedEmail.success)
      return;

    setSubmitting(true);
    try {
      const cleanUsername = parsedUsername.data;
      const cleanEmail = parsedEmail.data;

      await signUpDirectly(
        {
          email: cleanEmail,
          password,
          username: cleanUsername,
          origin: window.location.origin,
        },
        signUpWithEmailPasswordFirebase,
      );
      toast.success("Welcome to Tinki!");
      navigate({ to: "/dashboard" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong";
      const lower = message.toLowerCase();
      if (lower.includes("already registered") || lower.includes("already has an account")) {
        setErrors({ email: "That email already has an account. Try logging in instead" });
      } else if (lower.includes("already taken")) {
        setErrors({ username: "That username is already taken" });
      } else {
        setSubmitError(message);
        toast.error(message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogle() {
    setGoogleLoading(true);
    try {
      await signInWithGooglePopup();
      toast.success(t("Signed in with Google"));
      navigate({ to: "/dashboard" });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Google sign-in didn't work. Please try again";
      if (message.toLowerCase().includes("cancelled")) return;
      toast.error(t(message));
    } finally {
      setGoogleLoading(false);
    }
  }

  return (
    <AuthShell
      title="Create your page"
      subtitle="Pick a username — it becomes your public link"
      footer={
        <>
          Already have a page?{" "}
          <Link to="/login" className="text-primary hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="username">Username</Label>
          <div
            dir="ltr"
            className="flex h-11 items-center gap-2 rounded-lg bg-[oklch(0.952_0.008_250)] px-3 shadow-[inset_0_1px_2px_oklch(0.2_0.015_250/0.06)] transition-colors focus-within:bg-[oklch(0.992_0.003_250)] focus-within:ring-2 focus-within:ring-ring/45 dark:bg-[oklch(0.232_0.016_250)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_1px_2px_rgba(0,0,0,0.32)] dark:focus-within:bg-[oklch(0.248_0.017_250)]"
          >
            <span className="text-sm text-muted-foreground">/</span>
            <Input
              id="username"
              value={username}
              onChange={(event) => setUsername(event.target.value.toLowerCase())}
              placeholder="yourname"
              autoComplete="username"
              className="h-full bg-transparent px-0 shadow-none focus-visible:bg-transparent focus-visible:ring-0 dark:bg-transparent dark:shadow-none dark:focus-visible:bg-transparent"
            />
          </div>
          {errors.username ? <p className="text-xs text-destructive">{errors.username}</p> : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            dir="ltr"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            className="h-11 rounded-lg"
          />
          {errors.email ? <p className="text-xs text-destructive">{errors.email}</p> : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <PasswordInput
            id="password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
            }}
            autoComplete="new-password"
            className="h-11 rounded-lg"
          />
          <PasswordStrengthFeedback password={password} />
          {errors.password ? <p className="text-xs text-destructive">{errors.password}</p> : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirm">Confirm password</Label>
          <PasswordInput
            id="confirm"
            value={confirm}
            onChange={(event) => {
              setConfirm(event.target.value);
              if (errors.confirm) setErrors((prev) => ({ ...prev, confirm: undefined }));
            }}
            autoComplete="new-password"
            className="h-11 rounded-lg"
          />
          <PasswordMatchFeedback password={password} confirmPassword={confirm} />
          {errors.confirm ? <p className="text-xs text-destructive">{errors.confirm}</p> : null}
        </div>

        {submitError ? (
          <div
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-3 text-xs text-destructive"
          >
            {submitError}
          </div>
        ) : null}

        <Button
          type="submit"
          size="lg"
          className="w-full rounded-lg"
          disabled={submitting || googleLoading}
        >
          {submitting ? "Sending confirmation email…" : "Create my page"}
        </Button>
      </form>

      <div className="my-5 flex items-center justify-center text-xs text-muted-foreground">
        <span>or</span>
      </div>

      <GoogleSignInButton
        loading={googleLoading}
        disabled={submitting}
        onClick={() => void handleGoogle()}
      />
      <IosInAppBrowserNotice />
    </AuthShell>
  );
}
