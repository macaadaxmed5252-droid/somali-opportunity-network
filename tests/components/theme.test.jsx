// Light / dark theme: the header toggle, the stored choice and the pre-paint script.
// Colours themselves are checked by npm run check:contrast (both themes) and check:a11y --light.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const KEY = "son:theme:v1";
const root = document.documentElement;

// The service keeps the theme in module state: every test starts from a fresh copy.
async function fresh() {
  vi.resetModules();
  const service = await import("../../src/services/themePreference.js");
  const { ThemeToggle } = await import("../../src/components/layout/ThemeToggle.jsx");
  return { service, ThemeToggle };
}

beforeEach(() => {
  localStorage.clear();
  delete root.dataset.theme;
});
afterEach(() => {
  localStorage.clear();
  delete root.dataset.theme;
});

describe("theme preference", () => {
  it("is dark by default and stores nothing until the visitor chooses", async () => {
    const { service } = await fresh();
    expect(service.getTheme()).toBe("dark");
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(root.dataset.theme).toBeUndefined();
  });

  it("applies and remembers light, and forgets it when dark is chosen again", async () => {
    const { service } = await fresh();
    service.setTheme("light");
    expect(root.dataset.theme).toBe("light");
    expect(localStorage.getItem(KEY)).toBe("light");
    service.setTheme("dark");
    expect(root.dataset.theme).toBeUndefined();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("ignores stored values it does not know", async () => {
    localStorage.setItem(KEY, "purple");
    const { service } = await fresh();
    expect(service.getTheme()).toBe("dark");
    service.setTheme("purple");
    expect(service.getTheme()).toBe("dark");
    expect(root.dataset.theme).toBeUndefined();
  });

  it("follows a change made in another tab", async () => {
    const { service } = await fresh();
    const seen = vi.fn();
    const stop = service.subscribeTheme(seen);
    localStorage.setItem(KEY, "light");
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    expect(service.getTheme()).toBe("light");
    expect(root.dataset.theme).toBe("light");
    expect(seen).toHaveBeenCalledTimes(1);
    stop();
  });
});

describe("ThemeToggle", () => {
  it("is one named toggle button that switches the theme both ways", async () => {
    const { ThemeToggle } = await fresh();
    render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: "Light theme" });
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(button.getAttribute("title")).toBe("Switch to light theme");

    fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(button.getAttribute("title")).toBe("Switch to dark theme");
    expect(root.dataset.theme).toBe("light");
    expect(localStorage.getItem(KEY)).toBe("light");

    fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(root.dataset.theme).toBeUndefined();
  });

  it("starts pressed for a visitor who chose light before", async () => {
    localStorage.setItem(KEY, "light");
    const { ThemeToggle } = await fresh();
    render(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Light theme" }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("pre-paint script (public/theme-init.js)", () => {
  const source = readFileSync(resolve(process.cwd(), "public/theme-init.js"), "utf8");

  it("applies a stored light choice, using the service's key", async () => {
    const { service } = await fresh();
    expect(source).toContain(`"${service.THEME_KEY}"`);
    localStorage.setItem(KEY, "light");
    new Function(source)();
    expect(root.dataset.theme).toBe("light");
  });

  it("leaves the default dark theme for anything else", () => {
    localStorage.setItem(KEY, "<script>");
    new Function(source)();
    expect(root.dataset.theme).toBeUndefined();
  });
});
