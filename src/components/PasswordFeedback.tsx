import { AlertCircle, Check, Circle } from "lucide-react";

import { cn } from "@/lib/utils";

export type PasswordStrengthLevel = 0 | 1 | 2 | 3 | 4;

export interface PasswordRequirement {
  key: "length" | "letter" | "number";
  label: string;
  met: boolean;
}

export interface PasswordEvaluation {
  requirements: PasswordRequirement[];
  allMet: boolean;
  level: PasswordStrengthLevel;
  label: "Weak" | "Fair" | "Strong" | "Very strong" | "";
  hasBonus: boolean;
}

/**
 * Evaluates a password against Tinki's password rules (`passwordSchema`)
 * and returns requirement checks plus a 0–4 strength score.
 */
export function evaluatePassword(password: string): PasswordEvaluation {
  const hasMinLength = password.length >= 8;
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasSymbol = /[^a-zA-Z0-9]/.test(password);
  const hasBonus = password.length >= 12 || (hasUpper && hasLower && hasSymbol);

  const requirements: PasswordRequirement[] = [
    { key: "length", label: "At least 8 characters", met: hasMinLength },
    { key: "letter", label: "At least one letter", met: hasLetter },
    { key: "number", label: "At least one number", met: hasNumber },
  ];

  const metCount = requirements.filter((item) => item.met).length;
  const allMet = metCount === requirements.length;

  if (!password) {
    return { requirements, allMet: false, level: 0, label: "", hasBonus: false };
  }

  let level: PasswordStrengthLevel;
  let label: PasswordEvaluation["label"];

  if (allMet && hasBonus) {
    level = 4;
    label = "Very strong";
  } else if (allMet) {
    level = 3;
    label = "Strong";
  } else if (metCount >= 2 || (password.length >= 6 && metCount >= 1)) {
    level = 2;
    label = "Fair";
  } else {
    level = 1;
    label = "Weak";
  }

  return { requirements, allMet, level, label, hasBonus };
}

const STRENGTH_BAR_CLASS: Record<PasswordStrengthLevel, string> = {
  0: "bg-border",
  1: "bg-destructive",
  2: "bg-amber-500",
  3: "bg-emerald-500",
  4: "bg-emerald-600 dark:bg-emerald-400",
};

const STRENGTH_TEXT_CLASS: Record<PasswordStrengthLevel, string> = {
  0: "text-muted-foreground",
  1: "text-destructive",
  2: "text-amber-700 dark:text-amber-400",
  3: "text-emerald-700 dark:text-emerald-400",
  4: "text-emerald-700 dark:text-emerald-300",
};

export function PasswordStrengthFeedback({
  password,
  currentPassword,
  className,
}: {
  password: string;
  currentPassword?: string;
  className?: string;
}) {
  const evaluation = evaluatePassword(password);
  const matchesCurrent = Boolean(currentPassword && password && password === currentPassword);
  const showFeedback = password.length > 0;

  if (!showFeedback) {
    return (
      <p className={cn("text-xs text-muted-foreground", className)}>
        Use 8+ characters with at least one letter and one number.
      </p>
    );
  }

  return (
    <div
      className={cn(
        "feedback-reveal space-y-2 rounded-lg border border-border/80 bg-muted/40 p-3",
        className,
      )}
      aria-live="polite"
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground">Password strength</span>
          <span
            className={cn(
              "font-medium",
              matchesCurrent
                ? "text-amber-700 dark:text-amber-400"
                : STRENGTH_TEXT_CLASS[evaluation.level],
            )}
          >
            {matchesCurrent ? "Same as current" : evaluation.label}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1" aria-hidden="true">
          {[1, 2, 3, 4].map((segment) => (
            <span
              key={segment}
              className={cn(
                "h-1 rounded-full transition-colors duration-200",
                segment <= evaluation.level ? STRENGTH_BAR_CLASS[evaluation.level] : "bg-border",
              )}
            />
          ))}
        </div>
      </div>

      <ul className="grid gap-1 text-xs">
        {evaluation.requirements.map((req) => (
          <li
            key={req.key}
            className={cn(
              "flex items-center gap-2 transition-colors duration-150",
              req.met ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground",
            )}
          >
            {req.met ? (
              <Check className="size-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Circle className="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
            )}
            <span>{req.label}</span>
          </li>
        ))}
        {matchesCurrent ? (
          <li className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
            <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Choose a different password from your current one</span>
          </li>
        ) : null}
      </ul>
    </div>
  );
}

export function PasswordMatchFeedback({
  password,
  confirmPassword,
  className,
}: {
  password: string;
  confirmPassword: string;
  className?: string;
}) {
  if (!confirmPassword) return null;
  const matches = password.length > 0 && password === confirmPassword;

  return (
    <p
      aria-live="polite"
      className={cn(
        "feedback-reveal flex items-center gap-2 text-xs font-medium",
        matches ? "text-emerald-700 dark:text-emerald-400" : "text-destructive",
        className,
      )}
    >
      {matches ? (
        <Check className="size-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{matches ? "Passwords match" : "Passwords don't match"}</span>
    </p>
  );
}
