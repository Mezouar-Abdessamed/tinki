import { describe, expect, it, vi } from "vitest";

import {
  computeFlipDeltas,
  createRectSpringState,
  createSpringState,
  createUndoQueue,
  stepRectSpring,
  stepSpring,
  type FlipRect,
} from "../src/lib/spring-motion";

describe("interruptible spring solver", () => {
  it("approaches target smoothly and rests within tolerance", () => {
    let state = createSpringState(0);
    for (let i = 0; i < 120; i++) {
      state = stepSpring(state, 100, 16);
      if (state.resting) break;
    }
    expect(state.resting).toBe(true);
    expect(state.position).toBe(100);
    expect(state.velocity).toBe(0);
  });

  it("preserves positive momentum when retargeted mid-flight without snapping to zero", () => {
    let state = createSpringState(0);
    // Accelerate toward 200 for 5 frames
    for (let i = 0; i < 5; i++) {
      state = stepSpring(state, 200, 16);
    }
    const midPos = state.position;
    const midVel = state.velocity;
    expect(midPos).toBeGreaterThan(20);
    expect(midVel).toBeGreaterThan(100);

    // Interrupt: retarget back to 10 on the next frame — initial step still reflects prior velocity
    const next = stepSpring(state, 10, 16);
    expect(next.resting).toBe(false);
    // Position doesn't jump instantaneously to 10 or 0; it smoothly decelerates from midPos
    expect(Math.abs(next.position - midPos)).toBeLessThan(40);

    // Run until settled at new target 10
    let settled = next;
    for (let i = 0; i < 160; i++) {
      settled = stepSpring(settled, 10, 16);
      if (settled.resting) break;
    }
    expect(settled.resting).toBe(true);
    expect(settled.position).toBe(10);
  });

  it("caps large frame deltas cleanly when tab resumes", () => {
    const start = createSpringState(0);
    const afterBigGap = stepSpring(start, 100, 5000);
    expect(Number.isFinite(afterBigGap.position)).toBe(true);
    expect(afterBigGap.position).toBeGreaterThan(0);
    expect(afterBigGap.position).toBeLessThan(200);
  });

  it("steps full rect coordinates smoothly", () => {
    let rectState = createRectSpringState({ x: 0, y: 0, width: 80, height: 36 });
    rectState = stepRectSpring(rectState, { x: 140, y: 0, width: 112, height: 36 }, 16);
    expect(rectState.resting).toBe(false);
    expect(rectState.x.position).toBeGreaterThan(0);
    expect(rectState.width.position).toBeGreaterThan(80);
  });
});

describe("computeFlipDeltas", () => {
  it("calculates exact inverse translation deltas and ignores stationary items", () => {
    const prev = new Map<string, FlipRect>([
      ["a", { left: 10, top: 20, width: 200, height: 48 }],
      ["b", { left: 10, top: 80, width: 200, height: 48 }],
      ["c", { left: 10, top: 140, width: 200, height: 48 }],
    ]);
    const next = new Map<string, FlipRect>([
      ["b", { left: 10, top: 20, width: 200, height: 48 }],
      ["a", { left: 10, top: 80, width: 200, height: 48 }],
      ["c", { left: 10, top: 140.2, width: 200, height: 48 }],
    ]);

    const deltas = computeFlipDeltas(prev, next);
    expect(deltas.get("a")).toEqual({ dx: 0, dy: -60, sx: 1, sy: 1 });
    expect(deltas.get("b")).toEqual({ dx: 0, dy: 60, sx: 1, sy: 1 });
    expect(deltas.has("c")).toBe(false);
  });
});

describe("createUndoQueue", () => {
  it("commits automatically after timer expires unless undone", () => {
    vi.useFakeTimers();
    try {
      let fakeNow = 1000;
      const queue = createUndoQueue({ now: () => fakeNow, defaultDurationMs: 5000 });
      const onUndo = vi.fn();
      const onCommit = vi.fn();

      const id = queue.schedule({
        label: "Link deleted",
        onUndo,
        onCommit,
      });

      expect(queue.getSnapshot()).toHaveLength(1);
      expect(queue.getSnapshot()[0]?.id).toBe(id);

      fakeNow += 5000;
      vi.advanceTimersByTime(5000);

      expect(onCommit).toHaveBeenCalledTimes(1);
      expect(onUndo).not.toHaveBeenCalled();
      expect(queue.getSnapshot()).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("cancels commit and invokes onUndo when user clicks undo before expiry", () => {
    vi.useFakeTimers();
    try {
      let fakeNow = 1000;
      const queue = createUndoQueue({ now: () => fakeNow, defaultDurationMs: 5000 });
      const onUndo = vi.fn();
      const onCommit = vi.fn();

      const id = queue.schedule({
        label: "Feedback deleted",
        onUndo,
        onCommit,
      });

      fakeNow += 2000;
      vi.advanceTimersByTime(2000);
      queue.undo(id);

      expect(onUndo).toHaveBeenCalledTimes(1);
      expect(queue.getSnapshot()).toHaveLength(0);

      // Advancing past original timeout does NOT commit anymore
      fakeNow += 4000;
      vi.advanceTimersByTime(4000);
      expect(onCommit).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("pauses timer accurately on hover and resumes with remaining milliseconds", () => {
    vi.useFakeTimers();
    try {
      let fakeNow = 0;
      const queue = createUndoQueue({ now: () => fakeNow, defaultDurationMs: 4000 });
      const onCommit = vi.fn();

      const id = queue.schedule({
        label: "Notification removed",
        onUndo: vi.fn(),
        onCommit,
      });

      fakeNow += 1500;
      vi.advanceTimersByTime(1500);
      queue.pauseAll();

      expect(queue.getSnapshot()[0]?.paused).toBe(true);
      expect(queue.getSnapshot()[0]?.remainingMs).toBe(2500);

      // Wait long past original deadline while paused
      fakeNow += 10000;
      vi.advanceTimersByTime(10000);
      expect(onCommit).not.toHaveBeenCalled();

      queue.resumeAll();
      expect(queue.getSnapshot()[0]?.paused).toBe(false);

      fakeNow += 2400;
      vi.advanceTimersByTime(2400);
      expect(onCommit).not.toHaveBeenCalled();

      fakeNow += 100;
      vi.advanceTimersByTime(100);
      expect(onCommit).toHaveBeenCalledTimes(1);
      expect(queue.getSnapshot()).toHaveLength(0);
      expect(id).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it("evicts oldest entry cleanly and supports flushAll on teardown", () => {
    vi.useFakeTimers();
    try {
      const commits: string[] = [];
      const queue = createUndoQueue({ maxEntries: 2, defaultDurationMs: 5000 });

      queue.schedule({
        id: "one",
        label: "One",
        onUndo: vi.fn(),
        onCommit: () => {
          commits.push("one");
        },
      });
      queue.schedule({
        id: "two",
        label: "Two",
        onUndo: vi.fn(),
        onCommit: () => {
          commits.push("two");
        },
      });
      queue.schedule({
        id: "three",
        label: "Three",
        onUndo: vi.fn(),
        onCommit: () => {
          commits.push("three");
        },
      });

      // Adding "three" committed & evicted "one"
      expect(commits).toEqual(["one"]);
      expect(queue.getSnapshot().map((e) => e.id)).toEqual(["three", "two"]);

      queue.flushAll();
      expect(commits).toEqual(["one", "three", "two"]);
      expect(queue.getSnapshot()).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("cancels superseded undo entries cleanly without invoking onCommit or onUndo", () => {
    vi.useFakeTimers();
    try {
      const onUndo = vi.fn();
      const onCommit = vi.fn();
      const queue = createUndoQueue({ defaultDurationMs: 5000 });

      const id = queue.schedule({
        id: "superseded",
        label: "Rating removed",
        onUndo,
        onCommit,
      });
      expect(queue.getSnapshot()).toHaveLength(1);

      queue.cancel(id);
      expect(queue.getSnapshot()).toHaveLength(0);

      vi.advanceTimersByTime(6000);
      expect(onUndo).not.toHaveBeenCalled();
      expect(onCommit).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
