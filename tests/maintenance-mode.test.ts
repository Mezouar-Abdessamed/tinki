import { afterEach, describe, expect, it } from "vitest";

import {
  DEFAULT_MAINTENANCE_RETRY_AFTER_SECONDS,
  createMaintenanceResponse,
  getMaintenanceRetryAfterSeconds,
  isMaintenanceBypassPath,
  isMaintenanceModeEnabled,
  renderMaintenancePage,
} from "../src/lib/maintenance";
import { handleApiOrMediaRequest } from "../src/server/api-router.server";
import server from "../src/server";

describe("maintenance mode gating and 503 responses", () => {
  const prevMaintenanceMode = process.env["MAINTENANCE_MODE"];
  const prevRetryAfter = process.env["MAINTENANCE_RETRY_AFTER_SECONDS"];

  afterEach(() => {
    if (prevMaintenanceMode === undefined) delete process.env["MAINTENANCE_MODE"];
    else process.env["MAINTENANCE_MODE"] = prevMaintenanceMode;

    if (prevRetryAfter === undefined) delete process.env["MAINTENANCE_RETRY_AFTER_SECONDS"];
    else process.env["MAINTENANCE_RETRY_AFTER_SECONDS"] = prevRetryAfter;
  });

  it("parses MAINTENANCE_MODE flags and retry-after bounds safely", () => {
    expect(isMaintenanceModeEnabled({})).toBe(false);
    expect(isMaintenanceModeEnabled({ MAINTENANCE_MODE: "false" })).toBe(false);
    expect(isMaintenanceModeEnabled({ MAINTENANCE_MODE: "0" })).toBe(false);
    expect(isMaintenanceModeEnabled({ MAINTENANCE_MODE: "true" })).toBe(true);
    expect(isMaintenanceModeEnabled({ MAINTENANCE_MODE: "1" })).toBe(true);
    expect(isMaintenanceModeEnabled({ MAINTENANCE_MODE: "ON" })).toBe(true);

    expect(getMaintenanceRetryAfterSeconds({})).toBe(DEFAULT_MAINTENANCE_RETRY_AFTER_SECONDS);
    expect(getMaintenanceRetryAfterSeconds({ MAINTENANCE_RETRY_AFTER_SECONDS: "900" })).toBe(900);
    expect(getMaintenanceRetryAfterSeconds({ MAINTENANCE_RETRY_AFTER_SECONDS: "5" })).toBe(
      DEFAULT_MAINTENANCE_RETRY_AFTER_SECONDS,
    );
    expect(isMaintenanceBypassPath("/api/health")).toBe(true);
    expect(isMaintenanceBypassPath("/api/events")).toBe(false);
    expect(isMaintenanceBypassPath("/")).toBe(false);
  });

  it("escapes custom MAINTENANCE_MESSAGE in self-contained 503 HTML responses", async () => {
    const html = renderMaintenancePage({
      retryAfterSeconds: 600,
      message: 'Upgrading <script>alert("xss")</script> storage',
    });
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");

    const res = createMaintenanceResponse(
      new Request("https://tinki-my.ai.studio/abdessamed", {
        headers: { accept: "text/html" },
      }),
      { retryAfterSeconds: 600 },
    );
    expect(res.status).toBe(503);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(res.headers.get("retry-after")).toBe("600");
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
  });

  it("keeps /api/health open (200) and blocked paths (404) while returning 503 JSON for /api/* and /media/* during maintenance", async () => {
    const healthRes = await handleApiOrMediaRequest(new Request("https://tinki.test/api/health"), {
      maintenanceMode: true,
    });
    expect(healthRes?.status).toBe(200);
    expect(await healthRes?.json()).toEqual({ ok: true, maintenance: true });

    const blockedRes = await handleApiOrMediaRequest(new Request("https://tinki.test/.env"), {
      maintenanceMode: true,
    });
    expect(blockedRes?.status).toBe(404);

    for (const targetUrl of [
      "https://tinki.test/api/events",
      "https://tinki.test/api/og/abdessamed.png",
      "https://tinki.test/media/avatars/uid/pic.jpg",
    ]) {
      const res = await handleApiOrMediaRequest(new Request(targetUrl), {
        maintenanceMode: true,
        maintenanceRetryAfterSeconds: 600,
      });
      expect(res?.status).toBe(503);
      expect(res?.headers.get("retry-after")).toBe("600");
      expect(res?.headers.get("cache-control")).toContain("no-store");
      const body = (await res?.json()) as { code: string; maintenance: boolean };
      expect(body.code).toBe("maintenance_mode");
      expect(body.maintenance).toBe(true);
    }

    const normalHealthRes = await handleApiOrMediaRequest(
      new Request("https://tinki.test/api/health"),
      { maintenanceMode: false },
    );
    expect(normalHealthRes?.status).toBe(200);
    expect(await normalHealthRes?.json()).toEqual({ ok: true, maintenance: false });
  });

  it("blocks page routes in src/server.ts with 503 HTML while allowing /api/health", async () => {
    process.env["MAINTENANCE_MODE"] = "true";
    process.env["MAINTENANCE_RETRY_AFTER_SECONDS"] = "600";

    const pageRes = await server.fetch(
      new Request("https://tinki.test/abdessamed", {
        headers: { accept: "text/html" },
      }),
      {},
      {},
    );
    expect(pageRes.status).toBe(503);
    expect(pageRes.headers.get("content-type")).toContain("text/html");
    expect(pageRes.headers.get("retry-after")).toBe("600");
    const html = await pageRes.text();
    expect(html).toContain("We&apos;ll be right back");

    const healthRes = await server.fetch(new Request("https://tinki.test/api/health"), {}, {});
    expect(healthRes.status).toBe(200);
    expect(await healthRes.json()).toEqual({ ok: true, maintenance: true });
  });
});
