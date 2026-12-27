import { useQuery } from "@tanstack/react-query";

import { feedbackInitials } from "@/lib/feedbacks-logic";
import { getAvatarUrl } from "@/lib/profiles";
import { cn } from "@/lib/utils";

export function FeedbackAvatar({
  avatarPath,
  displayName,
  username,
  fallbackUrl,
  sizeClass = "size-10",
  className,
}: {
  avatarPath?: string | null | undefined;
  displayName?: string | null | undefined;
  username: string;
  fallbackUrl?: string | null | undefined;
  sizeClass?: string;
  className?: string;
}) {
  const avatarQuery = useQuery({
    queryKey: ["avatar", avatarPath],
    queryFn: () => getAvatarUrl(avatarPath),
    enabled: !fallbackUrl && Boolean(avatarPath),
    staleTime: 5 * 60_000,
  });

  const resolvedUrl = fallbackUrl ?? avatarQuery.data ?? null;
  const label = displayName || username;

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted font-display text-xs font-semibold text-muted-foreground",
        sizeClass,
        className,
      )}
    >
      {resolvedUrl ? (
        <img
          src={resolvedUrl}
          alt={label}
          referrerPolicy="no-referrer"
          draggable={false}
          className="h-full w-full select-none object-cover"
        />
      ) : (
        <span aria-hidden="true">{feedbackInitials(displayName, username)}</span>
      )}
    </div>
  );
}
