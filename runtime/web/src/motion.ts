// Motion settings and the registry of everything that animates. Pure helpers first; the DOM controller is at the bottom.
// Only transform and opacity are ever animated. No scripted cycle is shorter than 333 ms.
export type MotionLevel = "full" | "calm" | "off";
export const LEVELS: readonly MotionLevel[] = ["full", "calm", "off"];
export const MOTION_KEY = "loom.motion.v1";
export const DEFAULT_POLL_MS = 5000;
export const MIN_POLL_MS = 250;
export const MAX_POLL_MS = 60000;
/** The simulated feed is a demo, switched on by a person. 012 does not build it; the default is pinned here. */
export const SIMULATED_FEED_DEFAULT = false;
export const CALM_MS = 333;

export type Source = "real" | "presence";
export interface AnimationSpec {
  name: string;
  source: Source;
  /** Representative frames. Glide frames are computed from measured positions but touch the same two properties. */
  keyframes: Keyframe[];
  durationMs: number;
  loop: boolean;
}

export const ANIMATIONS: readonly AnimationSpec[] = [
  { name: "entrance", source: "presence", keyframes: [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], durationMs: 500, loop: false },
  { name: "glide", source: "real", keyframes: [{ transform: "translate(0px, 0px)" }, { transform: "none" }], durationMs: 700, loop: false },
];
const spec = (name: string): AnimationSpec => {
  const found = ANIMATIONS.find((a) => a.name === name);
  if (!found) throw new Error("unknown animation " + name);
  return found;
};

export const parseLevel = (raw: string | null | undefined): MotionLevel | null => (LEVELS as readonly string[]).includes(raw ?? "") ? (raw as MotionLevel) : null;

export function readStored(storage: Pick<Storage, "getItem"> | null): MotionLevel | null {
  try {
    return parseLevel(storage?.getItem(MOTION_KEY));
  } catch {
    return null;
  }
}

/** Off always means none. A system reduce-motion preference forces Calm. With neither, the stored choice or Full. */
export function effectiveLevel(stored: MotionLevel | null, systemReduce: boolean): MotionLevel {
  if (stored === "off") return "off";
  if (systemReduce) return "calm";
  return stored ?? "full";
}

export function clampPollMs(raw: string | null | undefined): number {
  const n = Number(raw);
  if (raw === null || raw === undefined || raw === "" || !Number.isFinite(n)) return DEFAULT_POLL_MS;
  return Math.min(MAX_POLL_MS, Math.max(MIN_POLL_MS, Math.round(n)));
}

export type GlideKind = "slide" | "fade" | "none";
/** Full slides slowly, Calm slides briefly, reduced motion only fades, Off does nothing. */
export function glideKind(level: MotionLevel, systemReduce: boolean): GlideKind {
  if (level === "off") return "none";
  if (systemReduce) return "fade";
  return "slide";
}

export interface Controller {
  level(): MotionLevel;
  reduced(): boolean;
  hidden(): boolean;
  /** Entrance for first-render nodes (presence). */
  enter(nodes: Element[]): void;
  /** Glide a real move from its old position to its new one. Resolves when it is done or cancelled. */
  glide(node: Element, dx: number, dy: number, onFlow: (running: boolean) => void): void;
}

interface Env {
  doc: Document;
  win: Window;
  storage: Storage | null;
  onHidden: (hidden: boolean) => void;
}

/** Wires the header control, the reduce-motion media query and the hidden-tab rule. Returns what the page needs. */
export function createController(env: Env): Controller {
  const { doc, win, storage } = env;
  const root = doc.documentElement;
  const media = win.matchMedia("(prefers-reduced-motion: reduce)");
  const select = doc.querySelector<HTMLSelectElement>("#motion-setting");
  let chosen: MotionLevel | null = readStored(storage);
  let flowing = 0;

  const apply = (): void => {
    const level = effectiveLevel(chosen, media.matches);
    root.setAttribute("data-motion", level);
    root.setAttribute("data-reduced", String(media.matches));
    if (select) {
      select.value = level;
      for (const option of Array.from(select.options)) option.disabled = media.matches && option.value === "full";
    }
    if (level === "off") for (const a of doc.getAnimations()) a.cancel();
  };
  apply();
  media.addEventListener("change", apply);
  select?.addEventListener("change", () => {
    chosen = parseLevel(select.value);
    try {
      if (chosen) storage?.setItem(MOTION_KEY, chosen);
    } catch {
      // Storage may be blocked. The choice still applies for this page view.
    }
    apply();
  });
  doc.addEventListener("visibilitychange", () => {
    const hidden = doc.hidden;
    root.setAttribute("data-hidden", String(hidden));
    if (hidden) for (const a of doc.getAnimations()) a.cancel();
    env.onHidden(hidden);
  });
  root.setAttribute("data-hidden", String(doc.hidden));

  const self: Controller = {
    level: () => effectiveLevel(chosen, media.matches),
    reduced: () => media.matches,
    hidden: () => doc.hidden,
    enter(nodes) {
      if (self.level() === "off" || media.matches || doc.hidden) return;
      const e = spec("entrance");
      nodes.forEach((n, i) => n.animate(e.keyframes, { duration: e.durationMs, delay: i * 38, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" }));
    },
    glide(node, dx, dy, onFlow) {
      const kind = glideKind(self.level(), media.matches);
      if (kind === "none" || doc.hidden) return;
      const g = spec("glide");
      const ms = self.level() === "full" ? g.durationMs : CALM_MS;
      const frames: Keyframe[] = kind === "fade" ? [{ opacity: 0.4 }, { opacity: 1 }] : [{ transform: "translate(" + dx + "px, " + dy + "px)" }, { transform: "none" }];
      node.classList.add("gliding");
      const a = node.animate(frames, { duration: ms, easing: "cubic-bezier(.45,.05,.2,1)" });
      const counted = self.level() === "full" && kind === "slide";
      if (counted) {
        flowing += 1;
        onFlow(true);
      }
      const done = (): void => {
        node.classList.remove("gliding");
        if (counted) {
          flowing -= 1;
          if (flowing === 0) onFlow(false);
        }
      };
      a.addEventListener("finish", done);
      a.addEventListener("cancel", done);
    },
  };
  return self;
}
