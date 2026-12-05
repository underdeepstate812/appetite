import { beforeEach, describe, expect, it } from "vitest";
import { acknowledgeStorageNotice, shouldShowStorageNotice, snoozeStorageNotice } from "./storageNotice";

describe("storageNotice", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  it("показывается впервые", () => expect(shouldShowStorageNotice()).toBe(true));
  it("«Понятно» убирает навсегда", () => {
    acknowledgeStorageNotice();
    expect(shouldShowStorageNotice()).toBe(false);
  });
  it("«Не сейчас» убирает только до новой сессии", () => {
    snoozeStorageNotice();
    expect(shouldShowStorageNotice()).toBe(false);
    sessionStorage.clear();
    expect(shouldShowStorageNotice()).toBe(true);
  });
});

import { isStorageAllowed, saveStorageChoices } from "./storageNotice";

describe("storageChoices", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  it("до выбора всё разрешено", () => {
    expect(isStorageAllowed("preferences")).toBe(true);
    expect(isStorageAllowed("location")).toBe(true);
  });
  it("отключённая категория запрещена и сразу стирается, остальное остаётся", () => {
    localStorage.setItem("apetite.web.theme", "dark");
    localStorage.setItem("apetite.web.accessToken", "t");
    sessionStorage.setItem("apetite.web.geo", "{}");
    saveStorageChoices({ preferences: false, location: true });
    expect(isStorageAllowed("preferences")).toBe(false);
    expect(localStorage.getItem("apetite.web.theme")).toBeNull();
    expect(localStorage.getItem("apetite.web.accessToken")).toBe("t");
    expect(sessionStorage.getItem("apetite.web.geo")).toBe("{}");
    expect(shouldShowStorageNotice()).toBe(false);
  });
});
