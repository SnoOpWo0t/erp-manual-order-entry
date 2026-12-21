"use client";

import { MoonIcon, SunIcon } from "@phosphor-icons/react";
import { MODE_STORAGE_KEY } from "@/lib/mode";

function currentMode(): "light" | "dark" {
  const pinned = document.documentElement.dataset.mode;
  if (pinned === "light" || pinned === "dark") return pinned;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/**
 * One button that flips between light and dark. Until it is used the app
 * follows the OS setting; afterwards the choice is pinned and remembered.
 * Icons and labels switch through the dark: variant, so the server render
 * and the first client render always match.
 */
export function ThemeToggle() {
  function toggle() {
    const root = document.documentElement;
    const next = currentMode() === "dark" ? "light" : "dark";
    // Swap every colour in one frame instead of letting each transition run.
    root.setAttribute("data-mode-switching", "");
    root.dataset.mode = next;
    try {
      localStorage.setItem(MODE_STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable (private mode); the switch still applies.
    }
    requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute("data-mode-switching")));
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="grid size-11 shrink-0 cursor-pointer place-items-center whitespace-nowrap rounded-full text-ink-secondary transition-colors duration-150 hover:bg-surface-hover hover:text-ink active:bg-surface-pressed sm:size-10"
    >
      <MoonIcon aria-hidden className="size-5 dark:hidden" />
      <SunIcon aria-hidden className="hidden size-5 dark:block" />
      <span className="sr-only dark:hidden">Switch to dark mode</span>
      <span className="sr-only hidden dark:inline">Switch to light mode</span>
    </button>
  );
}
