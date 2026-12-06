/**
 * The shell colour a person picks from the account menu (as in Envoy): it
 * paints the header, the frame and the sidebars in one hue; the stage keeps its
 * own colours. Kept in this browser (localStorage) and set on <html
 * data-shell-tint> before the first paint by SHELL_TINT_SCRIPT in the root layout.
 */
export type ShellTint = "default" | "grey" | "plum" | "lavender" | "cream" | "blue" | "pink";

export const SHELL_TINT_KEY = "superp-shell-tint";

/** In menu order: `swatch` is the hue the picker shows, `edge` the dark shade the header takes. */
export const SHELL_TINTS: { value: ShellTint; label: string; swatch: string; edge: string }[] = [
  { value: "default", label: "Green", swatch: "#0f6d4d", edge: "#142d26" },
  { value: "grey", label: "Grey", swatch: "#5a5a5a", edge: "#232323" },
  { value: "plum", label: "Plum", swatch: "#6e1a58", edge: "#3a022d" },
  { value: "lavender", label: "Lavender", swatch: "#6a3fc7", edge: "#2b1242" },
  { value: "cream", label: "Cream", swatch: "#a26a33", edge: "#3a2413" },
  { value: "blue", label: "Blue", swatch: "#2160c4", edge: "#0e1f3e" },
  { value: "pink", label: "Pink", swatch: "#b93a54", edge: "#3d0f15" },
];

const VALUES = new Set<string>(SHELL_TINTS.map((t) => t.value));

export function readShellTint(): ShellTint {
  try {
    const stored = localStorage.getItem(SHELL_TINT_KEY);
    return stored && VALUES.has(stored) ? (stored as ShellTint) : "default";
  } catch {
    return "default";
  }
}

/** Set the colour on <html> (the CSS in shell-tint.css does the rest) and remember it. */
export function applyShellTint(tint: ShellTint): void {
  const html = document.documentElement;
  if (tint === "default") html.removeAttribute("data-shell-tint");
  else html.setAttribute("data-shell-tint", tint);
  try {
    localStorage.setItem(SHELL_TINT_KEY, tint);
  } catch {
    // No storage: the colour still holds for this visit.
  }
}

/** Runs in <head> before paint, so a picked colour doesn't flash green first. */
export const SHELL_TINT_SCRIPT = `try{var t=localStorage.getItem(${JSON.stringify(SHELL_TINT_KEY)});if(t&&t!=="default"&&${JSON.stringify(
  SHELL_TINTS.map((t) => t.value),
)}.indexOf(t)>-1)document.documentElement.setAttribute("data-shell-tint",t)}catch(e){}`;
