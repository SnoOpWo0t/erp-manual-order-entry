/** Colour mode: the saved preference, its storage key and the pre-paint script. */

/** System follows the OS setting; Light and Dark pin a scheme. */
export type ModePreference = "system" | "light" | "dark";

export const MODE_STORAGE_KEY = "order-desk-mode";

export function parseModePreference(value: string | null | undefined): ModePreference {
  return value === "light" || value === "dark" ? value : "system";
}

/**
 * Runs in <head> before first paint so a saved Light or Dark never flashes
 * the other scheme. System is stored as no entry, so nothing is set and the
 * OS preference applies.
 */
export const MODE_INIT_SCRIPT = `try{var m=localStorage.getItem("${MODE_STORAGE_KEY}");if(m==="light"||m==="dark")document.documentElement.dataset.mode=m}catch(e){}`;
