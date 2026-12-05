import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatClock, useClock } from "./useClock";

describe("formatClock", () => {
  it("даёт часы и минуты без секунд и без AM/PM", () => {
    const text = formatClock(new Date(2026, 11, 1, 9, 5, 59));
    expect(text).toMatch(/^\d{1,2}:05$/);
    expect(text).not.toMatch(/[A-Za-zА-Яа-я]/);
  });
});

describe("useClock", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("берёт время браузера и меняет его ровно на границе минуты", () => {
    vi.setSystemTime(new Date(2026, 11, 1, 9, 41, 30));
    const { result } = renderHook(() => useClock());
    const first = result.current;
    expect(first).toBe(formatClock(new Date(2026, 11, 1, 9, 41, 30)));

    act(() => {
      vi.advanceTimersByTime(29000);
    });
    expect(result.current).toBe(first);

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(result.current).toBe(formatClock(new Date(2026, 11, 1, 9, 42, 1)));
    expect(result.current).not.toBe(first);
  });

  it("снимает таймер при размонтировании", () => {
    const { unmount } = renderHook(() => useClock());
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
