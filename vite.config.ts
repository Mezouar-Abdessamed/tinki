import fs from "node:fs";
import path from "node:path";
// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import type { Plugin } from "vite";

import { isBlockedPublicPath } from "./src/lib/hidden-paths";
import {
  createMaintenanceResponse,
  isMaintenanceBypassPath,
  isMaintenanceModeEnabled,
} from "./src/lib/maintenance";

function privacyStaticGuardPlugin(): Plugin {
  const removeBundledPrivateAssets = () => {
    const outAistudioDir = path.resolve(process.cwd(), ".output", "public", "assets", "aistudio");
    if (fs.existsSync(outAistudioDir)) {
      fs.rmSync(outAistudioDir, { recursive: true, force: true });
    }
  };

  return {
    name: "tinki-privacy-static-guard",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url ?? "/";
        const qIndex = reqUrl.indexOf("?");
        const rawPath = qIndex === -1 ? reqUrl : reqUrl.slice(0, qIndex);
        const rawQuery = qIndex === -1 ? "" : reqUrl.slice(qIndex + 1);
        if (rawPath.startsWith("/node_modules/.vite/") || rawPath.startsWith("/@")) {
          next();
          return;
        }
        // Vite dev compiles `import ... from "../../firebase-applet-config.json"` in src/lib/firebase.ts
        // into an ESM fetch for `/firebase-applet-config.json?import`.
        if (rawPath === "/firebase-applet-config.json" && /(?:^|&)import(?:=|&|$)/.test(rawQuery)) {
          next();
          return;
        }
        if (isBlockedPublicPath(rawPath)) {
          res.statusCode = 404;
          res.setHeader("cache-control", "no-store");
          res.end("Not found");
          return;
        }
        if (isMaintenanceModeEnabled() && !isMaintenanceBypassPath(rawPath)) {
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (typeof v === "string") headers.set(k, v);
            else if (Array.isArray(v)) headers.set(k, v.join(", "));
          }
          const maintenanceRes = createMaintenanceResponse(
            new Request(`http://localhost:3000${reqUrl}`, {
              method: req.method ?? "GET",
              headers,
            }),
          );
          res.statusCode = maintenanceRes.status;
          maintenanceRes.headers.forEach((value, key) => {
            res.setHeader(key, value);
          });
          res.end(req.method === "HEAD" ? undefined : await maintenanceRes.text());
          return;
        }
        next();
      });
    },
    closeBundle() {
      removeBundledPrivateAssets();
    },
  };
}

export default defineConfig({
  plugins: [privacyStaticGuardPlugin()],
  vite: {
    resolve: {
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-router",
        "@tanstack/react-start",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/react-router > @tanstack/react-store",
        "@dnd-kit/core",
        "@dnd-kit/sortable",
        "@dnd-kit/utilities",
        "@firebase/auth/internal",
        "@radix-ui/react-accordion",
        "@radix-ui/react-alert-dialog",
        "@radix-ui/react-avatar",
        "@radix-ui/react-dialog",
        "@radix-ui/react-direction",
        "@radix-ui/react-dropdown-menu",
        "@radix-ui/react-label",
        "@radix-ui/react-popover",
        "@radix-ui/react-select",
        "@radix-ui/react-separator",
        "@radix-ui/react-slider",
        "@radix-ui/react-slot",
        "@radix-ui/react-switch",
        "@radix-ui/react-tabs",
        "@radix-ui/react-toggle",
        "@radix-ui/react-tooltip",
        "class-variance-authority",
        "clsx",
        "firebase/app",
        "firebase/auth",
        "firebase/firestore",
        "input-otp",
        "jsqr",
        "lucide-react",
        "motion/react",
        "qrcode",
        "react-day-picker",
        "sonner",
        "tailwind-merge",
        "zod",
      ],
    },
    server: {
      host: "0.0.0.0",
      port: 3000,
      allowedHosts: true,
    },
  },
  nitro: {
    preset: "node-server",
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
