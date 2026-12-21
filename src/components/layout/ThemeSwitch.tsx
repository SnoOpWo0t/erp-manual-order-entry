"use client";

import { DesktopIcon, MoonIcon, SunIcon } from "@phosphor-icons/react";
import { useId, useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";
import { MODE_STORAGE_KEY, parseModePreference, type ModePreference } from "@/lib/mode";

/*
 * Which option looks selected comes from the pref-* variants, which read
 * data-mode on <html>. The pre-paint script sets that before the page draws,
 * so the right segment shows from the first frame, long before hydration.
 * React state only drives the radio and select values.
 */
const OPTIONS = [
  {
    value: "system",
    label: "System",
    Icon: DesktopIcon,
    selected: "pref-system:bg-surface pref-system:text-ink pref-system:shadow-raised",
    shown: "pref-system:block",
  },
  {
    value: "light",
    label: "Light",
    Icon: SunIcon,
    selected: "pref-light:bg-surface pref-light:text-ink pref-light:shadow-raised",
    shown: "pref-light:block",
  },
  {
    value: "dark",
    label: "Dark",
    Icon: MoonIcon,
    selected: "pref-dark:bg-surface pref-dark:text-ink pref-dark:shadow-raised",
    shown: "pref-dark:block",
  },
] as const;

const focusRing =
  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus";

function readPreference(): ModePreference {
  return parseModePreference(document.documentElement.dataset.mode);
}

function applyPreference(next: ModePreference) {
  const root = document.documentElement;
  // Swap every colour in one frame instead of letting each transition run.
  root.setAttribute("data-mode-switching", "");
  if (next === "system") delete root.dataset.mode;
  else root.dataset.mode = next;
  requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute("data-mode-switching")));
}

function savePreference(next: ModePreference) {
  try {
    if (next === "system") localStorage.removeItem(MODE_STORAGE_KEY);
    else localStorage.setItem(MODE_STORAGE_KEY, next);
  } catch {
    // Storage can be unavailable (private mode); the choice still applies to this page.
  }
}

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-mode"] });
  // A choice made in another tab applies here too.
  const onStorage = (event: StorageEvent) => {
    if (event.key === MODE_STORAGE_KEY || event.key === null) applyPreference(parseModePreference(event.newValue));
  };
  window.addEventListener("storage", onStorage);
  return () => {
    observer.disconnect();
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * System / Light / Dark. System follows the OS and is the default; Light and
 * Dark pin a scheme and are remembered. Tablets and up get the three choices
 * side by side; phones get one button that opens the native picker.
 */
export function ThemeSwitch() {
  const preference = useSyncExternalStore(subscribe, readPreference, () => "system" as const);
  const name = useId();

  function choose(next: ModePreference) {
    applyPreference(next);
    savePreference(next);
  }

  return (
    <>
      <fieldset className="hidden sm:block">
        <legend className="sr-only">Theme</legend>
        <div className="flex items-center gap-1 rounded-full bg-canvas p-1 shadow-[inset_0_0_0_1px_var(--color-divider)]">
          {OPTIONS.map(({ value, label, Icon, selected }) => (
            <label
              key={value}
              title={label}
              className={cn(
                "grid size-9 cursor-pointer place-items-center rounded-full text-ink-secondary transition-[background-color,color,box-shadow] duration-150 ease-standard hover:bg-surface-hover hover:text-ink active:bg-surface-pressed",
                focusRing,
                selected,
              )}
            >
              <input
                type="radio"
                name={name}
                value={value}
                checked={preference === value}
                onChange={() => choose(value)}
                className="sr-only"
              />
              <Icon aria-hidden className="size-4" />
              <span className="sr-only">{label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div
        className={cn(
          "relative grid size-11 shrink-0 place-items-center rounded-full text-ink-secondary transition-colors duration-150 hover:bg-surface-hover hover:text-ink active:bg-surface-pressed sm:hidden",
          focusRing,
        )}
      >
        {OPTIONS.map(({ value, Icon, shown }) => (
          <Icon key={value} aria-hidden className={cn("hidden size-5", shown)} />
        ))}
        {/* 16px text keeps iOS from zooming the page when the picker opens. */}
        <select
          aria-label="Theme"
          value={preference}
          onChange={(event) => choose(parseModePreference(event.target.value))}
          className="absolute inset-0 cursor-pointer appearance-none rounded-full text-base opacity-0"
        >
          {OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
