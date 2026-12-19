import { QrCode as Code } from "lucide-react";
import { QrCode } from "@/components/QrCode";
import type { QrAvatar } from "@/lib/qr-render";
import type { QrSettings } from "@/lib/qr-settings";

export function QrCodeCard({
  url,
  username,
  settings,
  avatar,
}: {
  url: string;
  username: string;
  settings?: QrSettings;
  avatar: QrAvatar;
}) {
  return (
    <section className="profile-qr">
      <h2>
        <Code />
        My QR Code
      </h2>
      <div className="flex justify-center mt-3">
        {/* Regenerated from the live profile URL, so a username change updates it. */}
        <QrCode
          value={url}
          username={username}
          size={158}
          avatar={avatar}
          {...(settings ? { settings } : {})}
        />
      </div>
    </section>
  );
}
