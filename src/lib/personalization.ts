import { z } from "zod";
export const packs = { Movie: 100, Cat: 120, Aesthetic: 434 } as const;
const icon = z
  .string()
  .regex(/^(Movie|Cat|Aesthetic):[1-9][0-9]{0,2}$/)
  .refine((value) => {
    const [pack, id] = value.split(":");
    return Number(id) <= packs[pack as keyof typeof packs];
  })
  .nullable();
export const personalizationSchema = z
  .object({
    theme: z.enum([
      "Custom",
      "Minimal",
      "Midnight Bloom",
      "Cinema Noir",
      "Kitty Dreams",
      "Celestial Night",
    ]),
    accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    pattern: icon,
    decoration: icon,
    frame: icon,
    status: icon,
    text: z.string().refine((t) => Array.from(t).length <= 48),
    visible: z.boolean(),
    decorated: z.boolean(),
    size: z.number().int().min(16).max(80),
    opacity: z.number().int().min(1).max(15),
    spacing: z.number().int().min(8).max(96),
  })
  .strict();
export type Personalization = z.infer<typeof personalizationSchema>;
export const clean: Personalization = {
  theme: "Custom",
  accent: "#bf85ff",
  pattern: null,
  decoration: null,
  frame: null,
  status: null,
  text: "",
  visible: true,
  decorated: true,
  size: 38,
  opacity: 6,
  spacing: 42,
};
export function preferences(raw: unknown) {
  return personalizationSchema.safeParse(raw).data ?? clean;
}
export function iconUrl(id: string) {
  return "/profile-icons/" + id.replace(":", "/") + ".png";
}
