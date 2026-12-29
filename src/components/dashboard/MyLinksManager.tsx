import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useQuery } from "@tanstack/react-query";
import { GripVertical, Loader2, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { ExpandingButton } from "@/components/ExpandingButton";
import { FlipList } from "@/components/FlipList";
import { InlineLinkListSkeleton } from "@/components/PageSkeletons";
import { SlidingIndicator } from "@/components/SlidingIndicator";
import { SocialIcon } from "@/components/SocialIcon";
import { useUndo } from "@/components/UndoProvider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { AppTableUpdate } from "@/lib/database-types";
import {
  CUSTOM_LINK_ICONS,
  CUSTOM_LINK_TYPES,
  CustomLinkIcon,
  createCustomLink,
  deleteCustomLink,
  displayCustomDestination,
  fetchCustomLinks,
  normalizeCustomDestination,
  reorderCustomLinks,
  updateCustomLink,
  validateCustomDestination,
  type CustomLink,
  type CustomLinkType,
} from "@/lib/custom-links";
import { updateMyProfile, type Profile } from "@/lib/profiles";
import {
  fetchSocialLinkSettings,
  saveSocialLinkSettings,
  type SocialLinkSetting,
} from "@/lib/social-link-settings";
import {
  normalizeSocialUrl,
  SOCIAL_PLATFORMS,
  validateSocialUrl,
  type SocialKey,
  type SocialPlatform,
} from "@/lib/profile-validation";

type CustomDraft = { name: string; destination: string; icon: string; linkType: CustomLinkType };
const EMPTY_CUSTOM: CustomDraft = { name: "", destination: "", icon: "globe", linkType: "link" };

function SortableRow({ id, children }: { id: string; children: (handle: ReactNode) => ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });
  return (
    <div
      ref={setNodeRef}
      data-flip-id={id}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? "relative z-20 min-w-0 opacity-70" : "min-w-0"}
    >
      {children(
        <button
          type="button"
          data-no-press="true"
          className="flex h-10 w-9 shrink-0 cursor-grab touch-none select-none items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground active:cursor-grabbing active:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Drag to reorder"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-5 w-5" />
        </button>,
      )}
    </div>
  );
}

function LinkRow({
  handle,
  icon,
  title,
  detail,
  enabled,
  onToggle,
  onEdit,
  onDelete,
}: {
  handle: ReactNode;
  icon: ReactNode;
  title: string;
  detail: string;
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  onEdit: () => void;
  onDelete?: () => void;
}) {
  return (
    <div className="dash-layer-2 grid min-h-16 min-w-0 grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-3 overflow-hidden rounded-xl border px-3 py-3 transition-colors hover:border-foreground/20 sm:grid-cols-[auto_auto_minmax(0,1fr)_auto] sm:gap-4 sm:px-4 sm:py-2">
      {handle}
      <div className="dash-layer-3 grid h-10 w-10 shrink-0 place-items-center rounded-lg border text-primary">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{title}</p>
        <p dir="ltr" className="mt-1 min-w-0 truncate font-mono text-xs text-muted-foreground">
          {detail || "Not connected"}
        </p>
      </div>
      <div className="col-span-full flex shrink-0 items-center justify-end gap-1 border-t border-border/50 pt-2 sm:col-span-1 sm:border-t-0 sm:pt-0">
        <Switch
          checked={enabled}
          onCheckedChange={onToggle}
          aria-label={`${enabled ? "Disable" : "Enable"} ${title}`}
        />
        <ExpandingButton
          variant="ghost"
          size="sm"
          icon={<Pencil className="h-3.5 w-3.5" />}
          label="Edit"
          onClick={onEdit}
          title="Edit"
          aria-label={`Edit ${title}`}
        />
        {onDelete ? (
          <ExpandingButton
            variant="destructive"
            size="sm"
            icon={<Trash2 className="h-3.5 w-3.5" />}
            label="Delete"
            onClick={onDelete}
            title="Delete"
            aria-label={`Delete ${title}`}
            className="text-destructive hover:bg-destructive/12 hover:text-destructive dark:text-[#f07171] dark:hover:bg-destructive/20 dark:hover:text-[#f07171]"
          />
        ) : null}
      </div>
    </div>
  );
}

export function MyLinksManager({
  profile,
  onProfileSaved,
}: {
  profile: Profile;
  onProfileSaved: () => void;
}) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 80, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const { scheduleUndo, cancelUndo } = useUndo();
  const [socialSettings, setSocialSettings] = useState<SocialLinkSetting[]>([]);
  const [customLinks, setCustomLinks] = useState<CustomLink[]>([]);
  const [hiddenSocialKeys, setHiddenSocialKeys] = useState<Set<SocialKey>>(() => new Set());
  const [activeDragIds, setActiveDragIds] = useState<Set<string>>(() => new Set());
  const [restoredLinkId, setRestoredLinkId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerMode, setPickerMode] = useState<"social" | "custom">("social");
  const pickerTabsRef = useRef<HTMLDivElement>(null);
  const [socialEditing, setSocialEditing] = useState<SocialPlatform | null>(null);
  const [socialValue, setSocialValue] = useState("");
  const [customEditing, setCustomEditing] = useState<CustomLink | null>(null);
  const [customDraft, setCustomDraft] = useState<CustomDraft>(EMPTY_CUSTOM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function markRestored(id: string) {
    setRestoredLinkId(id);
    window.setTimeout(() => {
      setRestoredLinkId((prev) => (prev === id ? null : prev));
    }, 600);
  }

  const settingsQuery = useQuery({
    queryKey: ["social-link-settings", profile.id],
    queryFn: () => fetchSocialLinkSettings(profile.id),
  });
  const customQuery = useQuery({
    queryKey: ["custom-links", profile.id],
    queryFn: () => fetchCustomLinks(profile.id),
  });

  useEffect(() => {
    if (settingsQuery.data) setSocialSettings(settingsQuery.data);
  }, [settingsQuery.data]);
  useEffect(() => {
    if (customQuery.data) setCustomLinks(customQuery.data);
  }, [customQuery.data]);

  const platforms = useMemo(
    () =>
      SOCIAL_PLATFORMS.filter((platform) => {
        if (hiddenSocialKeys.has(platform.key)) return false;
        const value = profile[platform.field];
        return typeof value === "string" && value.trim().length > 0;
      }).sort((a, b) => {
        const aPosition =
          socialSettings.find((setting) => setting.platform === a.key)?.position ??
          SOCIAL_PLATFORMS.indexOf(a);
        const bPosition =
          socialSettings.find((setting) => setting.platform === b.key)?.position ??
          SOCIAL_PLATFORMS.indexOf(b);
        return aPosition - bPosition;
      }),
    [hiddenSocialKeys, profile, socialSettings],
  );

  async function persistSocialSettings(next: SocialLinkSetting[]) {
    setSocialSettings(next);
    try {
      await saveSocialLinkSettings(next);
      await settingsQuery.refetch();
    } catch {
      toast.error("Couldn't update your social links");
      setSocialSettings(settingsQuery.data ?? []);
    }
  }

  function endSocialDrag(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = platforms.findIndex((item) => item.key === active.id);
    const newIndex = platforms.findIndex((item) => item.key === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const reorderedPlatforms = arrayMove(platforms, oldIndex, newIndex);
    const visiblePositions = platforms
      .map(
        (platform) => socialSettings.find((setting) => setting.platform === platform.key)?.position,
      )
      .filter((position): position is number => typeof position === "number")
      .sort((a, b) => a - b);
    const positionByPlatform = new Map(
      reorderedPlatforms.map((platform, index) => [platform.key, visiblePositions[index] ?? index]),
    );
    const next = socialSettings
      .map((setting) => ({
        ...setting,
        position: positionByPlatform.get(setting.platform) ?? setting.position,
      }))
      .sort((a, b) => a.position - b.position);
    void persistSocialSettings(next);
  }

  async function endCustomDrag(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = customLinks.findIndex((item) => item.id === active.id);
    const newIndex = customLinks.findIndex((item) => item.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const next = arrayMove(customLinks, oldIndex, newIndex);
    setCustomLinks(next);
    try {
      await reorderCustomLinks(
        profile.id,
        next.map((link) => link.id),
      );
      await customQuery.refetch();
    } catch {
      setCustomLinks(customQuery.data ?? []);
      toast.error("Couldn't reorder your custom links");
    }
  }

  function openSocial(platform: SocialPlatform) {
    setPickerOpen(false);
    setSocialEditing(platform);
    setSocialValue(profile[platform.field] ?? "");
    setError(null);
  }

  async function saveSocial(event: React.FormEvent) {
    event.preventDefault();
    if (!socialEditing) return;
    const message = validateSocialUrl(socialEditing, socialValue);
    if (message) return setError(message);
    setSaving(true);
    cancelUndo(`social-del-${socialEditing.key}`);
    setHiddenSocialKeys((prev) => {
      if (!prev.has(socialEditing.key)) return prev;
      const next = new Set(prev);
      next.delete(socialEditing.key);
      return next;
    });
    const normalized = normalizeSocialUrl(socialValue);
    const profileUpdate: AppTableUpdate<"profiles"> = {};
    profileUpdate[socialEditing.field] = normalized || null;
    try {
      await updateMyProfile(profileUpdate);
      if (normalized) {
        const next = socialSettings.map((setting) =>
          setting.platform === socialEditing.key ? { ...setting, enabled: true } : setting,
        );
        await saveSocialLinkSettings(next);
        setSocialSettings(next);
      }
      setSocialEditing(null);
      onProfileSaved();
      toast.success(`${socialEditing.label} updated`);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Couldn't update social link");
    } finally {
      setSaving(false);
    }
  }

  function removeSocial(platform: SocialPlatform) {
    const prevUrl = profile[platform.field];
    setHiddenSocialKeys((prev) => new Set(prev).add(platform.key));
    scheduleUndo({
      id: `social-del-${platform.key}`,
      label: `${platform.label} link deleted`,
      detail: prevUrl ?? undefined,
      onUndo: () => {
        setHiddenSocialKeys((prev) => {
          const next = new Set(prev);
          next.delete(platform.key);
          return next;
        });
        markRestored(platform.key);
        toast.success("Link restored");
      },
      onCommit: async () => {
        const profileUpdate: AppTableUpdate<"profiles"> = {};
        profileUpdate[platform.field] = null;
        try {
          await updateMyProfile(profileUpdate);
          onProfileSaved();
        } catch {
          setHiddenSocialKeys((prev) => {
            const next = new Set(prev);
            next.delete(platform.key);
            return next;
          });
          toast.error("Couldn't delete that link");
        }
      },
    });
  }

  function openCustom(link?: CustomLink) {
    setPickerOpen(false);
    setCustomEditing(link ?? null);
    setCustomDraft(
      link
        ? {
            name: link.name,
            destination: displayCustomDestination(link.url),
            icon: link.icon,
            linkType: (link.link_type as CustomLinkType) || "link",
          }
        : EMPTY_CUSTOM,
    );
    setError(null);
  }

  async function saveCustom(event: React.FormEvent) {
    event.preventDefault();
    const name = customDraft.name.trim();
    if (!name) return setError("Enter a link name");
    if (name.length > 80) return setError("Keep the link name under 80 characters");
    const destinationError = validateCustomDestination(
      customDraft.destination,
      customDraft.linkType,
    );
    if (destinationError) return setError(destinationError);
    setSaving(true);
    const payload = {
      name,
      url: normalizeCustomDestination(customDraft.destination, customDraft.linkType),
      icon: customDraft.icon,
      link_type: customDraft.linkType,
    };
    try {
      if (customEditing) {
        await updateCustomLink(customEditing.id, payload);
      } else {
        await createCustomLink(payload);
      }
      setCustomEditing(null);
      setCustomDraft(EMPTY_CUSTOM);
      await customQuery.refetch();
      toast.success(customEditing ? "Custom link updated" : "Custom link added");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Couldn't save custom link");
    } finally {
      setSaving(false);
    }
  }

  async function toggleCustom(link: CustomLink, enabled: boolean) {
    setCustomLinks((items) =>
      items.map((item) => (item.id === link.id ? { ...item, enabled } : item)),
    );
    try {
      await updateCustomLink(link.id, { enabled });
    } catch {
      toast.error("Couldn't update that link");
    }
    await customQuery.refetch();
  }

  function removeCustom(link: CustomLink) {
    const prevIndex = customLinks.findIndex((item) => item.id === link.id);
    setCustomLinks((prev) => prev.filter((item) => item.id !== link.id));
    scheduleUndo({
      id: `custom-del-${link.id}`,
      label: "Link deleted",
      detail: link.name,
      onUndo: () => {
        setCustomLinks((prev) => {
          if (prev.some((item) => item.id === link.id)) return prev;
          const next = [...prev];
          next.splice(Math.max(0, Math.min(prevIndex, next.length)), 0, link);
          return next;
        });
        markRestored(link.id);
        toast.success("Link restored");
      },
      onCommit: async () => {
        try {
          await deleteCustomLink(link.id);
          await customQuery.refetch();
        } catch {
          setCustomLinks(customQuery.data ?? []);
          toast.error("Couldn't delete that link");
        }
      },
    });
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
        <header className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            My Links
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Arrange your social icons and custom links exactly how visitors should see them.
          </p>
        </header>
        <Button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="w-full shrink-0 sm:w-auto"
        >
          <Plus /> Add Link
        </Button>
      </div>

      <section aria-labelledby="social-links-heading" className="min-w-0">
        <div className="mb-4">
          <h2
            id="social-links-heading"
            className="font-display text-lg font-semibold tracking-tight"
          >
            Social & platform links
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Drag rows to prioritize which icons appear first on your card.
          </p>
        </div>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={({ active }) => setActiveDragIds(new Set([String(active.id)]))}
          onDragCancel={() => setActiveDragIds(new Set())}
          onDragEnd={(event) => {
            setActiveDragIds(new Set());
            endSocialDrag(event);
          }}
        >
          <SortableContext
            items={platforms.map((item) => item.key)}
            strategy={verticalListSortingStrategy}
          >
            <FlipList
              orderKey={platforms.map((item) => item.key)}
              skipIds={activeDragIds}
              restoredId={restoredLinkId}
              duration={260}
              className="grid min-w-0 gap-3"
            >
              {platforms.length === 0 ? (
                <div className="dash-well rounded-xl border border-dashed px-5 py-8 text-center text-sm text-muted-foreground">
                  No social links yet. Use Add Link to add one
                </div>
              ) : null}
              {platforms.map((platform) => {
                const setting = socialSettings.find((item) => item.platform === platform.key);
                const value = profile[platform.field] ?? "";
                const enabled = Boolean(value) && (setting?.enabled ?? true);
                return (
                  <SortableRow key={platform.key} id={platform.key}>
                    {(handle) => (
                      <LinkRow
                        handle={handle}
                        icon={<SocialIcon platform={platform.key} className="h-5 w-5" />}
                        title={platform.label}
                        detail={value}
                        enabled={enabled}
                        onToggle={(checked) =>
                          value
                            ? void persistSocialSettings(
                                socialSettings.map((item) =>
                                  item.platform === platform.key
                                    ? { ...item, enabled: checked }
                                    : item,
                                ),
                              )
                            : openSocial(platform)
                        }
                        onEdit={() => openSocial(platform)}
                        {...(value ? { onDelete: () => void removeSocial(platform) } : {})}
                      />
                    )}
                  </SortableRow>
                );
              })}
            </FlipList>
          </SortableContext>
        </DndContext>
      </section>

      <section aria-labelledby="custom-links-heading" className="min-w-0">
        <div className="mb-4">
          <h2
            id="custom-links-heading"
            className="font-display text-lg font-semibold tracking-tight"
          >
            Custom Links
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Direct links to your site, portfolio, inbox, phone, or store.
          </p>
        </div>
        {customQuery.isLoading ? <InlineLinkListSkeleton rows={2} /> : null}
        {!customQuery.isLoading && customLinks.length === 0 ? (
          <div className="dash-well rounded-xl border border-dashed px-5 py-8 text-center text-sm text-muted-foreground">
            No custom links yet
          </div>
        ) : null}
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={({ active }) => setActiveDragIds(new Set([String(active.id)]))}
          onDragCancel={() => setActiveDragIds(new Set())}
          onDragEnd={(event) => {
            setActiveDragIds(new Set());
            void endCustomDrag(event);
          }}
        >
          <SortableContext
            items={customLinks.map((item) => item.id)}
            strategy={verticalListSortingStrategy}
          >
            <FlipList
              orderKey={customLinks.map((item) => item.id)}
              skipIds={activeDragIds}
              restoredId={restoredLinkId}
              duration={260}
              className="grid min-w-0 gap-3"
            >
              {customLinks.map((link) => (
                <SortableRow key={link.id} id={link.id}>
                  {(handle) => (
                    <LinkRow
                      handle={handle}
                      icon={<CustomLinkIcon icon={link.icon} className="h-5 w-5" />}
                      title={link.name}
                      detail={displayCustomDestination(link.url)}
                      enabled={link.enabled}
                      onToggle={(checked) => void toggleCustom(link, checked)}
                      onEdit={() => openCustom(link)}
                      onDelete={() => void removeCustom(link)}
                    />
                  )}
                </SortableRow>
              ))}
            </FlipList>
          </SortableContext>
        </DndContext>
      </section>

      <div className="dash-layer-2 rounded-xl border px-4 py-3 text-xs text-muted-foreground">
        Changes go live on your public profile immediately
      </div>

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Add a new link</DialogTitle>
            <DialogDescription>Choose what you want to add to your profile</DialogDescription>
          </DialogHeader>
          <div
            ref={pickerTabsRef}
            className="dash-well relative grid grid-cols-2 gap-2 rounded-xl border p-1"
          >
            <SlidingIndicator
              containerRef={pickerTabsRef}
              activeKey={pickerMode}
              variant="layer3"
            />
            <Button
              type="button"
              size="sm"
              variant="ghost"
              data-indicator-id="social"
              aria-pressed={pickerMode === "social"}
              onClick={() => setPickerMode("social")}
              className={`relative z-10 hover:bg-transparent ${
                pickerMode === "social" ? "text-primary" : ""
              }`}
            >
              Social / Platform
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              data-indicator-id="custom"
              aria-pressed={pickerMode === "custom"}
              onClick={() => setPickerMode("custom")}
              className={`relative z-10 hover:bg-transparent ${
                pickerMode === "custom" ? "text-primary" : ""
              }`}
            >
              Custom Link
            </Button>
          </div>
          {pickerMode === "social" ? (
            <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2 sm:grid-cols-3">
              {SOCIAL_PLATFORMS.map((platform) => (
                <Button
                  key={platform.key}
                  type="button"
                  variant="outline"
                  className="h-12 justify-start"
                  onClick={() => openSocial(platform)}
                >
                  <SocialIcon platform={platform.key} className="h-5 w-5 text-primary" />{" "}
                  {platform.label}
                </Button>
              ))}
            </div>
          ) : (
            <div className="grid gap-3">
              <p className="text-sm font-medium">Custom link type</p>
              <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-3">
                {CUSTOM_LINK_TYPES.map((type) => (
                  <Button
                    key={type.key}
                    type="button"
                    variant="outline"
                    onClick={() => {
                      openCustom();
                      setCustomDraft({
                        ...EMPTY_CUSTOM,
                        linkType: type.key,
                        icon: type.key === "link" ? "globe" : type.key,
                      });
                    }}
                  >
                    <type.icon /> {type.label}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(socialEditing)}
        onOpenChange={(open) => !open && setSocialEditing(null)}
      >
        <DialogContent>
          <form onSubmit={saveSocial} className="grid min-w-0 gap-5" noValidate>
            <DialogHeader>
              <DialogTitle>
                {socialEditing ? `Edit ${socialEditing.label}` : "Edit social link"}
              </DialogTitle>
              <DialogDescription>Paste the full profile URL visitors should open</DialogDescription>
            </DialogHeader>
            <div className="grid min-w-0 gap-2">
              <Label htmlFor="social-url">Profile URL</Label>
              <Input
                id="social-url"
                dir="ltr"
                value={socialValue}
                onChange={(event) => setSocialValue(event.target.value)}
                placeholder={socialEditing?.placeholder}
                autoFocus
              />
            </div>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <DialogFooter className="gap-2 border-t border-border pt-4 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setSocialEditing(null)}
                className="min-h-10 flex-1 gap-2 px-4 sm:flex-none"
              >
                <X className="size-4 shrink-0" aria-hidden="true" />
                <span>Cancel</span>
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="min-h-10 flex-1 gap-2 px-4 sm:flex-none"
              >
                {saving ? (
                  <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="size-4 shrink-0" aria-hidden="true" />
                )}
                <span>{saving ? "Saving…" : "Save changes"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(customEditing) || customDraft !== EMPTY_CUSTOM}
        onOpenChange={(open) => {
          if (!open) {
            setCustomEditing(null);
            setCustomDraft(EMPTY_CUSTOM);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <form onSubmit={saveCustom} className="grid min-w-0 gap-5" noValidate>
            <DialogHeader>
              <DialogTitle>{customEditing ? "Edit custom link" : "Add custom link"}</DialogTitle>
              <DialogDescription>
                Choose the destination, label, and icon visitors will see
              </DialogDescription>
            </DialogHeader>
            <div className="grid min-w-0 gap-2">
              <Label>Type</Label>
              <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-3">
                {CUSTOM_LINK_TYPES.map((type) => (
                  <Button
                    key={type.key}
                    type="button"
                    variant={customDraft.linkType === type.key ? "default" : "outline"}
                    onClick={() =>
                      setCustomDraft((value) => ({
                        ...value,
                        linkType: type.key,
                        icon:
                          value.icon === "globe" || value.icon === "phone" || value.icon === "email"
                            ? type.key === "link"
                              ? "globe"
                              : type.key
                            : value.icon,
                      }))
                    }
                  >
                    <type.icon /> {type.label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="custom-name">Name</Label>
              <Input
                id="custom-name"
                value={customDraft.name}
                maxLength={80}
                onChange={(event) =>
                  setCustomDraft((value) => ({ ...value, name: event.target.value }))
                }
                placeholder={
                  customDraft.linkType === "phone"
                    ? "Contact Me"
                    : customDraft.linkType === "email"
                      ? "Email Me"
                      : "My Portfolio"
                }
                autoFocus
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="custom-destination">
                {customDraft.linkType === "phone"
                  ? "Phone number"
                  : customDraft.linkType === "email"
                    ? "Email address"
                    : "URL"}
              </Label>
              <Input
                id="custom-destination"
                dir="ltr"
                type={
                  customDraft.linkType === "email"
                    ? "email"
                    : customDraft.linkType === "phone"
                      ? "tel"
                      : "url"
                }
                value={customDraft.destination}
                maxLength={2048}
                onChange={(event) =>
                  setCustomDraft((value) => ({ ...value, destination: event.target.value }))
                }
                placeholder={
                  customDraft.linkType === "phone"
                    ? "+213555123456"
                    : customDraft.linkType === "email"
                      ? "example@email.com"
                      : "https://example.com"
                }
              />
            </div>
            <div className="grid gap-2">
              <Label>Icon</Label>
              <div className="grid grid-cols-6 gap-2 sm:grid-cols-9">
                {CUSTOM_LINK_ICONS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setCustomDraft((value) => ({ ...value, icon: item.key }))}
                    aria-label={item.label}
                    title={item.label}
                    className={`grid aspect-square cursor-pointer place-items-center rounded-xl border transition-[transform,background-color,border-color,color] duration-150 ease-[cubic-bezier(0.2,0,0,1)] active:scale-[0.95] ${
                      customDraft.icon === item.key
                        ? "border-primary bg-primary text-primary-foreground"
                        : "dash-layer-3 text-muted-foreground hover:border-primary/35 hover:bg-primary/[0.06] hover:text-primary"
                    }`}
                  >
                    <item.icon className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <DialogFooter className="gap-2 border-t border-border pt-4 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => {
                  setCustomEditing(null);
                  setCustomDraft(EMPTY_CUSTOM);
                }}
                className="min-h-10 flex-1 gap-2 px-4 sm:flex-none"
              >
                <X className="size-4 shrink-0" aria-hidden="true" />
                <span>Cancel</span>
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="min-h-10 flex-1 gap-2 px-4 sm:flex-none"
              >
                {saving ? (
                  <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
                ) : customEditing ? (
                  <Save className="size-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Plus className="size-4 shrink-0" aria-hidden="true" />
                )}
                <span>{saving ? "Saving…" : customEditing ? "Save changes" : "Add link"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
