const TRUTHY_FLAG_VALUES = new Set(["1", "true", "yes", "on"]);

export const DEFAULT_MAINTENANCE_RETRY_AFTER_SECONDS = 600;
export const DEFAULT_MAINTENANCE_MESSAGE =
  "Tinki is currently undergoing scheduled maintenance. Please check back in a few minutes.";

export function isMaintenanceModeEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  const raw = (env["MAINTENANCE_MODE"] ?? "").trim().toLowerCase();
  return TRUTHY_FLAG_VALUES.has(raw);
}

export function getMaintenanceRetryAfterSeconds(
  env: Record<string, string | undefined> = process.env,
): number {
  const raw = (env["MAINTENANCE_RETRY_AFTER_SECONDS"] ?? "").trim();
  if (!raw) return DEFAULT_MAINTENANCE_RETRY_AFTER_SECONDS;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 30 || parsed > 86_400) {
    return DEFAULT_MAINTENANCE_RETRY_AFTER_SECONDS;
  }
  return parsed;
}

export function getMaintenanceMessage(
  env: Record<string, string | undefined> = process.env,
): string {
  const raw = (env["MAINTENANCE_MESSAGE"] ?? "").trim();
  return raw ? raw.slice(0, 300) : DEFAULT_MAINTENANCE_MESSAGE;
}

export function isMaintenanceBypassPath(pathname: string): boolean {
  return pathname === "/api/health";
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderMaintenancePage(options?: {
  retryAfterSeconds?: number;
  message?: string;
}): string {
  const retryAfterSeconds =
    options?.retryAfterSeconds ?? getMaintenanceRetryAfterSeconds(process.env);
  const message = escapeHtml(options?.message ?? getMaintenanceMessage(process.env));
  const waitMinutes = Math.max(1, Math.round(retryAfterSeconds / 60));

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Tinki — Scheduled Maintenance</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <style>
      :root {
        color-scheme: light dark;
      }
      * {
        box-sizing: border-box;
      }
      body {
        margin: 0;
        min-height: 100dvh;
        display: grid;
        place-items: center;
        padding: 1.5rem;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        background: #f8fafc;
        color: #0f172a;
      }
      @media (prefers-color-scheme: dark) {
        body {
          background: #09090b;
          color: #f8fafc;
        }
        .card {
          background: #18181b;
          border-color: #27272a;
        }
        .muted {
          color: #a1a1aa;
        }
        .badge {
          background: #0c4a6e;
          color: #bae6fd;
        }
        .btn {
          background: #f8fafc;
          color: #09090b;
        }
      }
      .card {
        width: 100%;
        max-width: 28rem;
        padding: 2rem;
        border-radius: 1rem;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        text-align: center;
        box-shadow: 0 10px 30px rgba(15, 23, 42, 0.06);
      }
      .badge {
        display: inline-block;
        padding: 0.25rem 0.75rem;
        border-radius: 9999px;
        font-size: 0.75rem;
        font-weight: 600;
        letter-spacing: 0.02em;
        background: #e0f2fe;
        color: #0369a1;
        margin-bottom: 1rem;
      }
      h1 {
        margin: 0 0 0.75rem;
        font-size: 1.375rem;
        line-height: 1.3;
      }
      .muted {
        margin: 0 0 1rem;
        color: #475569;
        font-size: 0.95rem;
        line-height: 1.6;
      }
      .meta {
        margin: 0 0 1.5rem;
        font-size: 0.85rem;
        color: #64748b;
      }
      .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0.625rem 1.25rem;
        border-radius: 0.5rem;
        border: none;
        background: #0f172a;
        color: #ffffff;
        font: inherit;
        font-size: 0.9rem;
        font-weight: 600;
        cursor: pointer;
      }
    </style>
  </head>
  <body>
    <main class="card" role="status" aria-live="polite">
      <div class="badge">Maintenance</div>
      <h1>We&apos;ll be right back</h1>
      <p class="muted">${message}</p>
      <p class="meta">Estimated window: about ${waitMinutes} min</p>
      <button class="btn" type="button" onclick="location.reload()">Refresh page</button>
    </main>
  </body>
</html>`;
}

export function createMaintenanceResponse(
  request: Request,
  options?: {
    retryAfterSeconds?: number;
    message?: string;
  },
): Response {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method.toUpperCase();
  const retryAfterSeconds =
    options?.retryAfterSeconds ?? getMaintenanceRetryAfterSeconds(process.env);
  const message = options?.message ?? getMaintenanceMessage(process.env);

  const accept = (request.headers.get("accept") ?? "").toLowerCase();
  const wantsJson =
    pathname.startsWith("/api/") ||
    pathname.startsWith("/media/") ||
    pathname.startsWith("/_server") ||
    (method !== "GET" && method !== "HEAD") ||
    (accept.includes("application/json") && !accept.includes("text/html"));

  const baseHeaders: Record<string, string> = {
    "cache-control": "no-store, no-cache, must-revalidate",
    pragma: "no-cache",
    "retry-after": String(retryAfterSeconds),
    "x-robots-tag": "noindex, nofollow",
    "x-maintenance-mode": "1",
  };

  if (wantsJson) {
    return new Response(
      method === "HEAD"
        ? null
        : JSON.stringify({
            error: message,
            code: "maintenance_mode",
            maintenance: true,
            retry_after_seconds: retryAfterSeconds,
          }),
      {
        status: 503,
        headers: {
          "content-type": "application/json; charset=utf-8",
          ...baseHeaders,
        },
      },
    );
  }

  return new Response(
    method === "HEAD" ? null : renderMaintenancePage({ retryAfterSeconds, message }),
    {
      status: 503,
      headers: {
        "content-type": "text/html; charset=utf-8",
        ...baseHeaders,
      },
    },
  );
}
