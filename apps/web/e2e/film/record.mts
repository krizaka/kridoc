import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import type { BrowserContext, Locator, Page } from "@playwright/test";

import type { RecordingLayout, RecordingTheme } from "../../lib/home/recordings.ts";

/**
 * The camera of the takes: the browser's own captures of the app's pane, as fast as they come, while a pointer drawn here acts. What is
 * not the app in a frame: that pointer. What is cut: the time while something runs off screen (`pause` and `resume`).
 */
export const SCALE = 2;
/** The app's side menu (CSS px) is left out of the wide takes: the film shows the screen the page speaks about. */
const SIDE_MENU = 256;

interface Shape {
  viewport: { width: number; height: number };
  crop: { x: number; y: number; width: number; height: number };
  touch: boolean;
}

export const SHAPES: Record<RecordingLayout, Shape> = {
  wide: {
    viewport: { width: SIDE_MENU + 960, height: 420 },
    crop: { x: SIDE_MENU, y: 0, width: 960, height: 420 },
    touch: false,
  },
  // 730 high: three cards end above the page's pause control, which sits at the bottom end of the frame.
  phone: { viewport: { width: 390, height: 730 }, crop: { x: 0, y: 0, width: 390, height: 730 }, touch: true },
};

/** Where the pointer waits: the empty band under the list, in the middle. */
const REST = { fromEnd: 480, fromBottom: 56 } as const;

/** Runs before every page of a take: the reader's theme (the app's own key), no development badge, and the pointer. */
function stage({ theme, touch, rest }: { theme: RecordingTheme; touch: boolean; rest: typeof REST }): void {
  const KEPT = "film-pointer";
  localStorage.setItem("kz-theme", theme);
  const draw = () => {
    const badge = document.createElement("style");
    badge.textContent = "nextjs-portal{display:none!important}";
    document.head.append(badge);
    const pointer = document.createElement("div");
    const kept = sessionStorage.getItem(KEPT);
    const at: { x: number; y: number } = kept
      ? JSON.parse(kept)
      : { x: innerWidth - rest.fromEnd, y: innerHeight - rest.fromBottom };
    const place = (x: number, y: number) => {
      pointer.style.transform = `translate(${x}px,${y}px)`;
    };
    // A finger is not on the glass until it touches: the phone's dot shows from its first move.
    pointer.style.cssText = `position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;opacity:${touch && !kept ? 0 : 1}`;
    pointer.innerHTML = touch
      ? '<div style="width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:rgba(120,130,150,.38);border:1.5px solid rgba(255,255,255,.85);box-shadow:0 0 0 1px rgba(20,25,40,.35)"></div>'
      : '<svg width="22" height="30" viewBox="0 0 22 30" style="display:block"><path d="M2 2v22l6-5.4 3.9 9 3.5-1.5-3.9-8.9H20z" fill="#14181f" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    place(at.x, at.y);
    document.body.append(pointer);
    addEventListener("mousemove", ({ clientX: x, clientY: y }) => {
      pointer.style.opacity = "1";
      place(x, y);
      sessionStorage.setItem(KEPT, JSON.stringify({ x, y }));
    });
    addEventListener("mousedown", () =>
      pointer.firstElementChild?.animate([{ transform: "scale(.78)" }, { transform: "scale(1)" }], { duration: 220 }),
    );
  };
  addEventListener("DOMContentLoaded", draw);
}

/** Puts the stage in a context: what a take is filmed on. */
export async function setStage(context: BrowserContext, theme: RecordingTheme, touch: boolean): Promise<void> {
  await context.addInitScript(stage, { theme, touch, rest: REST });
}

interface Frame {
  data: string;
  at: number;
}

export interface Film {
  /** Stops the clock: nothing that happens until `resume` is in the film. */
  pause(): void;
  resume(): void;
  /** The seconds of film so far. */
  clock(): number;
  /** Ends the film and writes its frames, with the list ffmpeg reads; `still` is the frame at `posterAt`. */
  stop(posterAt: number): Promise<{ list: string; still: string; seconds: number }>;
}

const seconds = () => Date.now() / 1000;
const wait = (ms: number) => new Promise<null>((done) => setTimeout(() => done(null), ms));

/** Films a page into `folder`, its clock stopped until `resume`. A capture equal to the one before only makes that one last. */
export async function startFilm(page: Page, folder: string, crop: Shape["crop"]): Promise<Film> {
  mkdirSync(folder, { recursive: true });
  const browser = await page.context().newCDPSession(page);
  const frames: Frame[] = [];
  const started = seconds();
  let cut = 0;
  let stoppedAt: number | null = started;
  // The clock's stretch: a capture asked in one and answered in another belongs to neither.
  let stretch = 0;
  let running = true;
  const capture = () =>
    // A capture asked while the page navigates may never answer: it is given a second, then asked again.
    Promise.race([
      browser
        .send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true, clip: { ...crop, scale: SCALE } })
        .catch(() => null),
      wait(1000),
    ]);
  const camera = (async () => {
    while (running) {
      const at = seconds() - cut;
      const asked = stretch;
      const shot = stoppedAt === null ? await capture() : null;
      if (!shot || asked !== stretch) await wait(15);
      else if (frames.at(-1)?.data !== shot.data) frames.push({ data: shot.data, at });
    }
  })();
  return {
    pause() {
      stoppedAt = seconds();
      stretch += 1;
    },
    resume() {
      if (stoppedAt !== null) cut += seconds() - stoppedAt;
      stoppedAt = null;
      stretch += 1;
    },
    clock: () => seconds() - cut - started,
    async stop(posterAt) {
      const end = seconds() - cut;
      running = false;
      await camera;
      const files = frames.map((frame, index) => {
        const file = join(folder, `${String(index).padStart(5, "0")}.png`);
        writeFileSync(file, Buffer.from(frame.data, "base64"));
        const until = frames[index + 1]?.at ?? end;
        return { file, at: frame.at - started, lasts: Math.max(until - frame.at, 0.001) };
      });
      const last = files.at(-1);
      if (!last) throw new Error("nothing was filmed");
      const list = join(folder, "frames.txt");
      // The last frame is named twice: ffmpeg's way to hold it.
      const lines = files.map(({ file, lasts }) => `file '${file}'\nduration ${lasts.toFixed(4)}`);
      writeFileSync(list, [...lines, `file '${last.file}'`].join("\n"));
      let still: string | undefined;
      for (const { at, file } of files) if (at <= posterAt) still = file;
      return { list, still: still ?? last.file, seconds: end - started };
    },
  };
}

interface Point {
  x: number;
  y: number;
}

export interface Hand {
  /** Moves to the middle of a control, then presses it. */
  press(control: Locator): Promise<void>;
  /** Stops right under a text, so the pointer hides no word of it. */
  pointUnder(text: Locator): Promise<void>;
}

/** The hand that moves the pointer, in real time. */
export function handOn(page: Page): Hand {
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  let at: Point = { x: width - REST.fromEnd, y: height - REST.fromBottom };
  const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
  const moveTo = async (to: Point) => {
    const from = at;
    const steps = 42;
    for (let step = 1; step <= steps; step += 1) {
      const t = ease(step / steps);
      await page.mouse.move(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
      await page.waitForTimeout(16);
    }
    at = to;
  };
  const boxOf = async (target: Locator) => {
    const box = await target.boundingBox();
    if (!box) throw new Error("the pointer's target is not on the screen");
    return box;
  };
  return {
    async press(control) {
      const box = await boxOf(control);
      await moveTo({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
      await page.waitForTimeout(180);
      await page.mouse.down();
      await page.waitForTimeout(70);
      await page.mouse.up();
    },
    async pointUnder(text) {
      const box = await boxOf(text);
      await moveTo({ x: box.x + box.width * 0.3, y: box.y + box.height + 1 });
    },
  };
}
