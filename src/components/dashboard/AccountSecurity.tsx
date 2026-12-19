import { Mail, ShieldCheck } from "lucide-react";
import { ChangePasswordForm } from "@/components/dashboard/ChangePasswordForm";
import { useAuth } from "@/lib/auth";

export function AccountSecurity() {
  const { user } = useAuth();
  const providers = [...new Set(user?.identities?.map((identity) => identity.provider) ?? [])];
  const providerNames: Record<string, string> = { google: "Google", email: "Email and password" };
  return (
    <div className="space-y-6">
      <section
        aria-labelledby="account-security-title"
        className="min-w-0 rounded-2xl border border-border bg-surface p-5 shadow-2xs sm:p-7"
      >
        <h2
          id="account-security-title"
          className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight"
        >
          <ShieldCheck className="size-5 text-primary" />
          Account &amp; Security
        </h2>
        <dl className="mt-5 grid gap-5 sm:grid-cols-2">
          <div className="min-w-0 rounded-lg border border-border bg-background p-4">
            <dt className="flex items-center gap-2 text-xs text-muted-foreground">
              <Mail className="size-3.5" />
              Email
            </dt>
            <dd dir="ltr" className="mt-1.5 break-all font-mono text-sm">
              {user?.email}
            </dd>
          </div>
          <div className="min-w-0 rounded-lg border border-border bg-background p-4">
            <dt className="text-xs text-muted-foreground">Connected sign-in methods</dt>
            <dd className="mt-1.5 flex flex-wrap gap-2 text-sm font-medium">
              {providers.map((provider) => (
                <span key={provider} className="capitalize">
                  {providerNames[provider] ?? provider}
                </span>
              ))}
            </dd>
          </div>
        </dl>
      </section>
      <ChangePasswordForm />
    </div>
  );
}
