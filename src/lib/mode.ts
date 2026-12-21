/** Light/dark mode: storage key and the pre-paint script, shared by the layout and the toggle. */

export const MODE_STORAGE_KEY = "order-desk-mode";

/**
 * Runs in <head> before first paint so a saved mode never flashes the other
 * one. Without a saved choice nothing is set and the OS preference applies.
 */
export const MODE_INIT_SCRIPT = `try{var m=localStorage.getItem("${MODE_STORAGE_KEY}");if(m==="light"||m==="dark")document.documentElement.dataset.mode=m}catch(e){}`;
