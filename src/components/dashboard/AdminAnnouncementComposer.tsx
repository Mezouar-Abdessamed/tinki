import { Megaphone, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/lib/i18n";
import { triggerPushNotification } from "@/lib/web-push-client";

type AnnouncementCategory = "update" | "info" | "issue";

export function AdminAnnouncementComposer() {
  const { t } = useLanguage();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState<AnnouncementCategory>("update");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;

    const cleanTitle = title.trim();
    const cleanMessage = message.trim();
    if (!cleanTitle || !cleanMessage) {
      toast.error(t("Enter both a title and a message"));
      return;
    }

    setSubmitting(true);
    try {
      const { createAnnouncementFirestore } = await import("@/lib/firestore-repository");
      const created = await createAnnouncementFirestore({
        title: cleanTitle,
        message: cleanMessage,
        category,
      });

      const pushResult = await triggerPushNotification("announcement", created.id);
      setTitle("");
      setMessage("");
      setCategory("update");

      if (pushResult.ok) {
        const activeTotal = Math.max(0, pushResult.total - pushResult.removed);
        if (activeTotal === 0 || (pushResult.sent === 0 && pushResult.failed === 0)) {
          toast.success(t("Announcement published"));
        } else {
          toast.success(`${t("Announcement published")} · ${pushResult.sent}/${activeTotal}`);
        }
      } else if (pushResult.notConfigured) {
        toast.success(t("Announcement published (push alerts not configured yet)"));
      } else {
        toast.success(t("Announcement published (push delivery failed)"));
      }
    } catch (err) {
      toast.error(err instanceof Error ? t(err.message) : t("Could not publish announcement"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section aria-labelledby="announcement-heading" className="space-y-4">
      <div className="flex items-center gap-2">
        <Megaphone className="size-4 text-primary" aria-hidden="true" />
        <h2
          id="announcement-heading"
          className="font-display text-lg font-semibold tracking-tight text-foreground"
        >
          {t("New announcement")}
        </h2>
      </div>

      <form onSubmit={handleSubmit} className="dash-card space-y-4 p-5 sm:p-6">
        <p className="text-xs text-muted-foreground">
          {t("Publishes to the Notifications menu and sends a push alert to subscribed devices.")}
        </p>

        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
          <div className="space-y-2">
            <Label htmlFor="announcement-title">{t("Title")}</Label>
            <Input
              id="announcement-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder={t("What's new in Tinki?")}
              disabled={submitting}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="announcement-category">{t("Category")}</Label>
            <Select
              value={category}
              onValueChange={(value) => setCategory(value as AnnouncementCategory)}
              disabled={submitting}
            >
              <SelectTrigger id="announcement-category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="update">{t("Update")}</SelectItem>
                <SelectItem value="info">{t("Info")}</SelectItem>
                <SelectItem value="issue">{t("Issue")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="announcement-message">{t("Message")}</Label>
          <Textarea
            id="announcement-message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={800}
            rows={3}
            placeholder={t("Write a short announcement for all users…")}
            disabled={submitting}
          />
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="text-xs tabular-nums text-muted-foreground">{message.length}/800</span>
          <Button
            type="submit"
            size="sm"
            disabled={submitting || !title.trim() || !message.trim()}
            className="gap-2"
          >
            <Send className="size-4 rtl:-scale-x-100" aria-hidden="true" />
            {t(submitting ? "Publishing…" : "Publish & notify")}
          </Button>
        </div>
      </form>
    </section>
  );
}
