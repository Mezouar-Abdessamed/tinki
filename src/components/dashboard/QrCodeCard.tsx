import { Dialog, DialogContent, DialogTrigger, DialogTitle } from "@/components/ui/dialog";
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
    <section className="profile-qr min-w-0">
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
      <Dialog>
        <DialogTrigger className="mt-2 rounded-xl py-1">Show QR code</DialogTrigger>
        <DialogContent className="max-w-xs flex flex-col items-center">
          <DialogTitle>My QR Code</DialogTitle>
          <QrCode
            value={url}
            username={username}
            showDownload={false}
            size={220}
            avatar={avatar}
            {...(settings ? { settings } : {})}
          />
        </DialogContent>
      </Dialog>
    </section>
  );
}
