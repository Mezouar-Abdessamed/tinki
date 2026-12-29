export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass: number;
  restDelta: number;
  restSpeed: number;
}

export interface SpringState {
  position: number;
  velocity: number;
  resting: boolean;
}

export interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RectSpringState {
  x: SpringState;
  y: SpringState;
  width: SpringState;
  height: SpringState;
  resting: boolean;
}

export const DEFAULT_SPRING: SpringConfig = {
  stiffness: 340,
  damping: 30,
  mass: 1,
  restDelta: 0.08,
  restSpeed: 0.08,
};

export const NUMBER_SPRING: SpringConfig = {
  stiffness: 210,
  damping: 26,
  mass: 1,
  restDelta: 0.004,
  restSpeed: 0.004,
};

export function createSpringState(position: number, velocity = 0): SpringState {
  return {
    position,
    velocity,
    resting: velocity === 0,
  };
}

/**
 * Advances a 1D damped spring using semi-implicit Euler with sub-stepping.
 * Changing `target` mid-flight keeps current `position` and `velocity`, ensuring
 * smooth interruptible redirection rather than resetting to zero.
 */
export function stepSpring(
  state: SpringState,
  target: number,
  dtMs: number,
  config: Partial<SpringConfig> = {},
): SpringState {
  const cfg = { ...DEFAULT_SPRING, ...config };
  if (!Number.isFinite(dtMs) || dtMs <= 0) {
    const isAtRest =
      Math.abs(target - state.position) <= cfg.restDelta &&
      Math.abs(state.velocity) <= cfg.restSpeed;
    return isAtRest
      ? { position: target, velocity: 0, resting: true }
      : { ...state, resting: false };
  }

  // Cap frame delta so returning from an inactive tab doesn't explode physics
  const clampedMs = Math.min(dtMs, 64);
  const subStepMs = 4;
  const steps = Math.max(1, Math.ceil(clampedMs / subStepMs));
  const dtSec = clampedMs / steps / 1000;

  let pos = state.position;
  let vel = state.velocity;

  for (let i = 0; i < steps; i++) {
    const force = -cfg.stiffness * (pos - target);
    const dampingForce = -cfg.damping * vel;
    const accel = (force + dampingForce) / cfg.mass;
    vel += accel * dtSec;
    pos += vel * dtSec;
  }

  if (Math.abs(target - pos) <= cfg.restDelta && Math.abs(vel) <= cfg.restSpeed) {
    return { position: target, velocity: 0, resting: true };
  }

  return {
    position: pos,
    velocity: vel,
    resting: false,
  };
}

export function createRectSpringState(rect: RectBox): RectSpringState {
  return {
    x: createSpringState(rect.x),
    y: createSpringState(rect.y),
    width: createSpringState(rect.width),
    height: createSpringState(rect.height),
    resting: true,
  };
}

export function stepRectSpring(
  state: RectSpringState,
  target: RectBox,
  dtMs: number,
  config: Partial<SpringConfig> = {},
): RectSpringState {
  const x = stepSpring(state.x, target.x, dtMs, config);
  const y = stepSpring(state.y, target.y, dtMs, config);
  const width = stepSpring(state.width, target.width, dtMs, config);
  const height = stepSpring(state.height, target.height, dtMs, config);
  return {
    x,
    y,
    width,
    height,
    resting: x.resting && y.resting && width.resting && height.resting,
  };
}

export interface FlipRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface FlipDelta {
  dx: number;
  dy: number;
  sx: number;
  sy: number;
}

/**
 * Computes FLIP transform deltas between previous visual rects and new layout rects.
 * Works cleanly with mid-flight interruptions because `prev` should come from live
 * interpolated bounding rects (`el.getBoundingClientRect()`).
 */
export function computeFlipDeltas(
  prev: ReadonlyMap<string, FlipRect>,
  next: ReadonlyMap<string, FlipRect>,
  thresholdPx = 0.5,
): Map<string, FlipDelta> {
  const deltas = new Map<string, FlipDelta>();

  for (const [key, nextRect] of next) {
    const prevRect = prev.get(key);
    if (!prevRect) continue;

    const dx = prevRect.left - nextRect.left;
    const dy = prevRect.top - nextRect.top;
    const sx = nextRect.width > 0 ? prevRect.width / nextRect.width : 1;
    const sy = nextRect.height > 0 ? prevRect.height / nextRect.height : 1;

    const moved =
      Math.abs(dx) > thresholdPx ||
      Math.abs(dy) > thresholdPx ||
      Math.abs(sx - 1) > 0.02 ||
      Math.abs(sy - 1) > 0.02;

    if (moved) {
      deltas.set(key, { dx, dy, sx, sy });
    }
  }

  return deltas;
}

export interface UndoScheduleInput {
  id?: string;
  label: string;
  detail?: string;
  undoLabel?: string;
  durationMs?: number;
  onUndo: () => void | Promise<void>;
  onCommit?: () => void | Promise<void>;
}

export interface UndoEntrySnapshot {
  id: string;
  label: string;
  detail?: string;
  undoLabel?: string;
  durationMs: number;
  remainingMs: number;
  paused: boolean;
  createdAt: number;
  lastResumedAt: number;
}

interface InternalUndoEntry extends UndoEntrySnapshot {
  onUndo: () => void | Promise<void>;
  onCommit?: () => void | Promise<void>;
  timerId: ReturnType<typeof setTimeout> | null;
}

export interface UndoQueueController {
  schedule: (input: UndoScheduleInput) => string;
  undo: (id: string) => void;
  dismiss: (id: string) => void;
  cancel: (id: string) => void;
  pause: (id: string) => void;
  resume: (id: string) => void;
  pauseAll: () => void;
  resumeAll: () => void;
  flushAll: () => void;
  clearWithoutCommit: () => void;
  getSnapshot: () => UndoEntrySnapshot[];
  subscribe: (listener: () => void) => () => void;
}

export const DEFAULT_UNDO_DURATION_MS = 5200;
export const MAX_ACTIVE_UNDO_ENTRIES = 3;

export function createUndoQueue(options?: {
  now?: () => number;
  maxEntries?: number;
  defaultDurationMs?: number;
}): UndoQueueController {
  const now = options?.now ?? (() => Date.now());
  const maxEntries = Math.max(1, options?.maxEntries ?? MAX_ACTIVE_UNDO_ENTRIES);
  const defaultDurationMs = Math.max(800, options?.defaultDurationMs ?? DEFAULT_UNDO_DURATION_MS);

  let entries: InternalUndoEntry[] = [];
  let cachedSnapshot: UndoEntrySnapshot[] = [];
  let idCounter = 0;
  const listeners = new Set<() => void>();

  function emit() {
    cachedSnapshot = entries.map(({ onUndo: _u, onCommit: _c, timerId: _t, ...publicProps }) => ({
      ...publicProps,
    }));
    for (const listener of listeners) {
      listener();
    }
  }

  function clearTimer(entry: InternalUndoEntry) {
    if (entry.timerId !== null) {
      clearTimeout(entry.timerId);
      entry.timerId = null;
    }
  }

  function startTimer(entry: InternalUndoEntry) {
    clearTimer(entry);
    if (entry.paused) return;
    entry.lastResumedAt = now();
    const waitMs = Math.max(0, entry.remainingMs);
    entry.timerId = setTimeout(() => {
      commitEntry(entry.id);
    }, waitMs);
  }

  function commitEntry(id: string) {
    const idx = entries.findIndex((item) => item.id === id);
    if (idx === -1) return;
    const [removed] = entries.splice(idx, 1);
    if (!removed) return;
    clearTimer(removed);
    emit();
    try {
      void removed.onCommit?.();
    } catch {
      /* caller handles persistence errors inside onCommit */
    }
  }

  function schedule(input: UndoScheduleInput): string {
    const id = input.id ?? `undo-${++idCounter}-${now()}`;
    const durationMs = Math.max(800, input.durationMs ?? defaultDurationMs);

    // Replace existing entry with same ID by committing its prior pending delete first
    const existingIdx = entries.findIndex((item) => item.id === id);
    if (existingIdx !== -1) {
      const [prev] = entries.splice(existingIdx, 1);
      if (prev) {
        clearTimer(prev);
        try {
          void prev.onCommit?.();
        } catch {
          /* ignore */
        }
      }
    }

    // Evict oldest entry (FIFO at tail) and commit it if stack exceeds maxEntries
    while (entries.length >= maxEntries) {
      const evicted = entries.pop();
      if (evicted) {
        clearTimer(evicted);
        try {
          void evicted.onCommit?.();
        } catch {
          /* ignore */
        }
      }
    }

    const timestamp = now();
    const nextEntry: InternalUndoEntry = {
      id,
      label: input.label,
      detail: input.detail,
      undoLabel: input.undoLabel,
      durationMs,
      remainingMs: durationMs,
      paused: false,
      createdAt: timestamp,
      lastResumedAt: timestamp,
      onUndo: input.onUndo,
      onCommit: input.onCommit,
      timerId: null,
    };

    entries = [nextEntry, ...entries];
    startTimer(nextEntry);
    emit();
    return id;
  }

  function undo(id: string) {
    const idx = entries.findIndex((item) => item.id === id);
    if (idx === -1) return;
    const [removed] = entries.splice(idx, 1);
    if (!removed) return;
    clearTimer(removed);
    emit();
    try {
      void removed.onUndo();
    } catch {
      /* ignore */
    }
  }

  function dismiss(id: string) {
    commitEntry(id);
  }

  function cancel(id: string) {
    const idx = entries.findIndex((item) => item.id === id);
    if (idx === -1) return;
    const [removed] = entries.splice(idx, 1);
    if (!removed) return;
    clearTimer(removed);
    emit();
  }

  function pause(id: string) {
    const entry = entries.find((item) => item.id === id);
    if (!entry || entry.paused) return;
    const elapsed = Math.max(0, now() - entry.lastResumedAt);
    entry.remainingMs = Math.max(0, entry.remainingMs - elapsed);
    entry.paused = true;
    clearTimer(entry);
    emit();
  }

  function resume(id: string) {
    const entry = entries.find((item) => item.id === id);
    if (!entry || !entry.paused) return;
    entry.paused = false;
    startTimer(entry);
    emit();
  }

  function pauseAll() {
    let changed = false;
    const currentNow = now();
    for (const entry of entries) {
      if (entry.paused) continue;
      const elapsed = Math.max(0, currentNow - entry.lastResumedAt);
      entry.remainingMs = Math.max(0, entry.remainingMs - elapsed);
      entry.paused = true;
      clearTimer(entry);
      changed = true;
    }
    if (changed) emit();
  }

  function resumeAll() {
    let changed = false;
    for (const entry of entries) {
      if (!entry.paused) continue;
      entry.paused = false;
      startTimer(entry);
      changed = true;
    }
    if (changed) emit();
  }

  function flushAll() {
    if (entries.length === 0) return;
    const pending = [...entries];
    entries = [];
    for (const entry of pending) {
      clearTimer(entry);
    }
    emit();
    for (const entry of pending) {
      try {
        void entry.onCommit?.();
      } catch {
        /* ignore */
      }
    }
  }

  function clearWithoutCommit() {
    if (entries.length === 0) return;
    for (const entry of entries) {
      clearTimer(entry);
    }
    entries = [];
    emit();
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  return {
    schedule,
    undo,
    dismiss,
    cancel,
    pause,
    resume,
    pauseAll,
    resumeAll,
    flushAll,
    clearWithoutCommit,
    getSnapshot: () => cachedSnapshot,
    subscribe,
  };
}
