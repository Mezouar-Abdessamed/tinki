import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { isBlockedPublicPath } from "../src/lib/hidden-paths";
import { handleApiOrMediaRequest } from "../src/server/api-router.server";

const ROOT = path.resolve(process.cwd());

describe("repository privacy, .gitignore coverage, and HTTP hidden-path blocking", () => {
  it("ignores secrets, local databases, internal workspace directories, and uploaded aistudio assets in .gitignore", () => {
    const gitignore = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8");
    const lines = new Set(
      gitignore
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith("#")),
    );

    const requiredEntries = [
      ".env",
      ".env.*",
      "*.env",
      "!.env.example",
      "*.pem",
      "*.key",
      "*service-account*.json",
      "db.json",
      "*.db",
      "*.sqlite",
      "tinki-data/",
      ".aistudio/",
      ".lovable/",
      ".playwright-cli/",
      "AGENT SKILLS/",
      "AGENTS.md",
      "roadmap.md",
      "security_spec.md",
      "DRAFT_firestore.rules",
      "public/assets/aistudio/",
      "supabase/",
      "backups/",
      ".tinki-backups/",
      "*firestore-backup*.json",
      "*migration-backup*.json",
    ];

    for (const entry of requiredEntries) {
      expect(lines.has(entry)).toBe(true);
    }
  });

  it("keeps .env.example free of secret values", () => {
    const envExample = fs.readFileSync(path.join(ROOT, ".env.example"), "utf8");
    const nonEmptyAssignments = envExample
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"))
      .filter((line) => {
        const idx = line.indexOf("=");
        return idx !== -1 && line.slice(idx + 1).trim().length > 0;
      });

    expect(nonEmptyAssignments).toEqual([]);
  });

  it("blocks direct HTTP access to sensitive paths, traversal variants, and private upload archives while keeping app/asset routes open", async () => {
    const blockedPaths = [
      "/.env",
      "/.env.local",
      "/%2eenv",
      "/foo/../.env",
      "/.git/config",
      "/.aistudio/state.json",
      "/.lovable/project.json",
      "/.playwright-cli/page.png",
      "/assets/aistudio/GEMINI_4f64ed00.md",
      "/assets/%61istudio/Screenshot.png",
      "/assets/foo/../aistudio/photo.jpg",
      "/ASSETS/AISTUDIO/test.png",
      "/security_spec.md",
      "/roadmap.md",
      "/AGENTS.md",
      "/firestore.rules",
      "/firebase-applet-config.json",
      "/package.json",
      "/service-account.json",
      "/keys/private.pem",
      "/db.sqlite",
      "/backups/dump.json",
      "/migration-backup-2026.json",
    ];

    for (const p of blockedPaths) {
      expect(isBlockedPublicPath(p)).toBe(true);
      const res = await handleApiOrMediaRequest(new Request(`https://tinki-my.ai.studio${p}`));
      expect(res?.status).toBe(404);
    }

    const allowedPaths = [
      "/",
      "/abdessamed",
      "/assets/tinki-logo.svg",
      "/assets/tinki-qr-logo.svg",
      "/.well-known/assetlinks.json",
      "/favicon.svg",
      "/robots.txt",
    ];

    for (const p of allowedPaths) {
      expect(isBlockedPublicPath(p)).toBe(false);
    }
  });
});
