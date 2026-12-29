import { z } from "zod";
import {
  SOCIAL_PLATFORMS,
  SOCIAL_PLATFORM_KEYS,
  type SocialField,
  type SocialKey,
  type SocialPlatform,
} from "./social-platforms";

export {
  SOCIAL_PLATFORMS,
  SOCIAL_PLATFORM_KEYS,
  type SocialField,
  type SocialKey,
  type SocialPlatform,
};

/** Host must equal an allowed host or be a subdomain of it. */
function hostMatches(host: string, allowed: string[]) {
  const clean = host.toLowerCase().replace(/^www\./, "");
  return allowed.some((entry) => clean === entry || clean.endsWith(`.${entry}`));
}

/** Add https:// when the user pastes a link without a protocol. */
export function normalizeSocialUrl(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return `https://${value.replace(/^\/+/, "")}`;
}

export function validateSocialUrl(platform: SocialPlatform, raw: string): string | null {
  const value = normalizeSocialUrl(raw);
  if (!value) return null;

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return `Enter a valid link, like ${platform.placeholder}`;
  }

  if (parsed.protocol !== "https:") return "The link must start with https://";
  if (!hostMatches(parsed.hostname, platform.hosts)) {
    return `That doesn't look like a ${platform.label} link`;
  }
  if (parsed.pathname === "/" || parsed.pathname === "") {
    return `Add your ${platform.label} profile path, not just the site`;
  }
  return null;
}

export const RESERVED_USERNAMES = new Set([
  "admin",
  "login",
  "register",
  "dashboard",
  "api",
  "settings",
  "about",
  "contact",
  "terms",
  "privacy",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
  "_next",
  "auth",
  "forgot-password",
  "reset-password",
  "profile",
  "signup",
  "signin",
  "logout",
  "help",
  "support",
  "pricing",
  "blog",
  "assets",
  "static",
  "public",
  "me",
  "u",
  "user",
]);

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Username must be at least 1 character")
  .max(20, "Username must be 20 characters or fewer")
  .regex(/^[a-z0-9_-]+$/, "Use only lowercase letters, numbers, _ and -")
  .refine((value) => !RESERVED_USERNAMES.has(value), "That username is reserved");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[a-zA-Z]/, "Include at least one letter")
  .regex(/[0-9]/, "Include at least one number");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(5, "Enter a valid email address")
  .max(254, "That email address is too long")
  .email("Enter a valid email address")
  // Requires text@domain.tld: no missing @, no missing local part, no bare domain.
  .regex(
    /^[^\s@]+@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/,
    "Enter a valid email address, like you@example.com",
  );

export const PROFILE_EVENT_TYPES = ["profile_view", "social_click", "custom_link_click"] as const;

export const profileEventBodySchema = z
  .object({
    profile_id: z
      .string()
      .trim()
      .min(1, "profile_id is required")
      .max(128, "profile_id is too long")
      .regex(/^[a-zA-Z0-9_-]+$/, "Invalid profile_id"),
    event_type: z.enum(PROFILE_EVENT_TYPES),
    platform: z.enum(SOCIAL_PLATFORM_KEYS).nullable().optional(),
    custom_link_id: z
      .string()
      .trim()
      .min(1, "custom_link_id must not be empty")
      .max(128, "custom_link_id is too long")
      .regex(/^[a-zA-Z0-9_-]+$/, "Invalid custom_link_id")
      .nullable()
      .optional(),
    visitor_id: z.string().uuid("visitor_id must be a valid UUID").nullable().optional(),
    country: z
      .string()
      .regex(/^[A-Z]{2}$/, "country must be an ISO-3166 alpha-2 code")
      .nullable()
      .optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.event_type === "social_click" && !val.platform) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["platform"],
        message: "platform is required for social_click events",
      });
    }
    if (val.event_type !== "social_click" && val.platform != null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["platform"],
        message: "platform is only valid for social_click events",
      });
    }
    if (val.event_type === "custom_link_click" && !val.custom_link_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["custom_link_id"],
        message: "custom_link_id is required for custom_link_click events",
      });
    }
    if (val.event_type !== "custom_link_click" && val.custom_link_id != null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["custom_link_id"],
        message: "custom_link_id is only valid for custom_link_click events",
      });
    }
  });

export type ProfileEventBody = z.infer<typeof profileEventBodySchema>;

export const socialLinkSettingItemSchema = z
  .object({
    profile_id: z.string().trim().min(1).max(128).optional(),
    platform: z.enum(SOCIAL_PLATFORM_KEYS),
    enabled: z.boolean(),
    position: z
      .number()
      .int("position must be an integer")
      .min(0, "position must be between 0 and 50")
      .max(50, "position must be between 0 and 50"),
  })
  .strict();

export const socialLinkSettingsArraySchema = z
  .array(socialLinkSettingItemSchema)
  .max(SOCIAL_PLATFORMS.length, `settings cannot exceed ${SOCIAL_PLATFORMS.length} platforms`);

export const saveSocialLinkSettingsBodySchema = z
  .object({
    settings: socialLinkSettingsArraySchema,
  })
  .strict();

export type SocialLinkSettingInput = z.infer<typeof socialLinkSettingItemSchema>;

/** First human-readable message from a zod error. */
export function firstError(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? "That value isn't valid";
}
