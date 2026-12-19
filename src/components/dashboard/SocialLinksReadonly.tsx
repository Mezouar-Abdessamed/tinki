import { Link } from "@tanstack/react-router";
import { ChevronRight, Link2, Plus } from "lucide-react";
import { SocialIcon } from "@/components/SocialIcon";
import { safeHref, CustomLinksList } from "@/components/CustomLinksList";
import type { CustomLink } from "@/lib/custom-links";
import { socialIconStyles } from "@/lib/profiles";
import type { ProfileCardData } from "@/components/ProfileCard";
import type { SOCIAL_PLATFORMS, SocialKey } from "@/lib/profile-validation";

export function SocialLinksReadonly({
  profile,
  owner,
  links,
  customLinks,
  onSocialClick,
  onCustomLinkClick,
}: {
  profile: ProfileCardData;
  owner: boolean;
  links: ReadonlyArray<(typeof SOCIAL_PLATFORMS)[number]>;
  customLinks: CustomLink[];
  onSocialClick: ((platform: SocialKey) => void) | undefined;
  onCustomLinkClick: ((id: string) => void) | undefined;
}) {
  const styles = socialIconStyles(profile);
  return (
    <section className="min-w-0">
      <h2>
        <Link2 /> My Social Links{" "}
        {owner && (
          <Link to="/dashboard/links" aria-label="Add links" className="ms-auto">
            <Plus />
          </Link>
        )}
      </h2>
      <div className="mt-4 space-y-2">
        {links.map((p) => (
          <a
            className="social-row"
            key={p.key}
            href={safeHref(profile[p.field])}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onSocialClick?.(p.key)}
          >
            <span className="rounded-xl p-2" style={styles.wrapper}>
              <SocialIcon platform={p.key} className="size-6" style={styles.icon} />
            </span>
            <span className="truncate">{p.label}</span>
            <ChevronRight className="ms-auto rtl:rotate-180" />
          </a>
        ))}
        {!links.length &&
          !customLinks.length &&
          (owner ? (
            <Link className="social-row" to="/dashboard/links">
              Add your links
            </Link>
          ) : (
            <p>No links added yet</p>
          ))}
        <CustomLinksList links={customLinks} onLinkClick={onCustomLinkClick} iconStyles={styles} />
      </div>
    </section>
  );
}
