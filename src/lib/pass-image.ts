import type { GamathonEventInfo } from "@/data/events";
import { emptyGamathonEventInfo } from "@/lib/gamathon-config-types";
import type { IssuedPass } from "@/lib/use-event-registration";
import type { PaymentStatus } from "@/lib/supabase/types";
import { formatPkr } from "@/lib/utils";

/* ──────────────────────────────────────────────────────────────────────────
 * Draws the issued event pass onto an HTML5 Canvas so it can be downloaded
 * as a crisp 2x PNG and printed.
 *
 * The "arena" theme uses authentic gamathon.psd assets (cosmic indigo ground,
 * perspective warp grid, neon peach-to-magenta shards, peeled scalloped
 * sticker burst, sunset Climate Crisis title, and light-gray footer strip).
 * Client-side only (uses canvas, document.fonts and the DOM).
 * ────────────────────────────────────────────────────────────────────────── */

export type PassTheme = "ochi" | "arena";

export interface PassImageOptions {
  pass: IssuedPass;
  /** Event cover, e.g. "/gamathon/covers/tekken-7.jpg" (same-origin so the canvas stays exportable). */
  eventImage: string;
  theme: PassTheme;
  isTbd?: boolean;
  eventInfo?: GamathonEventInfo;
}

const LOGO_SRC = "/brand/acm-logo-trimmed.png";
const SHARD_LEFT_SRC = "/gamathon/shard-left.png";
const SHARD_RIGHT_SRC = "/gamathon/shard-right.png";
const STICKER_BURST_SRC = "/gamathon/sticker-burst.png";
const CONTACT_EMAIL = "contact@acmuetnc.tech";

const W = 680; // logical width; rendered at 2x (1360px wide) for crisp print & PNG
const SCALE = 2;
const PAD = 34;
const RADIUS = 28;

type FontSpec = { family: string; weight: string };

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Reads the real font the site resolves for a set of Tailwind classes. */
function probeFont(classes: string): FontSpec {
  const host =
    document.querySelector(".gamathon-arena-scope, [data-gamathon-fonts]") ??
    document.body;
  const el = document.createElement("span");
  el.className = classes;
  el.style.cssText = "position:absolute;visibility:hidden;pointer-events:none";
  el.textContent = "A";
  host.appendChild(el);
  const cs = getComputedStyle(el);
  const spec = { family: cs.fontFamily, weight: cs.fontWeight };
  el.remove();
  return spec;
}

async function ensureFont(spec: FontSpec): Promise<void> {
  try {
    await document.fonts.load(`${spec.weight} 24px ${spec.family}`, "ACM GAMATHON 0123");
  } catch {
    /* fall back to whatever the browser has */
  }
}

const font = (spec: FontSpec, size: number, weight?: string) =>
  `${weight ?? spec.weight} ${size}px ${spec.family}`;

function setSpacing(ctx: CanvasRenderingContext2D, px: number) {
  (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px}px`;
}

function fit(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function statusMeta(status: PaymentStatus): {
  badge: string;
  label: string;
  fg: string;
  bg: string;
  border: string;
} {
  switch (status) {
    case "PAYMENT_VERIFIED":
      return {
        badge: "VERIFIED",
        label: "Payment Verified · Confirmed",
        fg: "#34d399",
        bg: "rgba(16,185,129,0.22)",
        border: "rgba(52,211,153,0.6)",
      };
    case "FREE_CONFIRMED":
      return {
        badge: "CONFIRMED",
        label: "Free Entry · Slot Confirmed",
        fg: "#34d399",
        bg: "rgba(16,185,129,0.22)",
        border: "rgba(52,211,153,0.6)",
      };
    case "PAYMENT_REJECTED":
      return {
        badge: "DECLINED",
        label: "Payment Declined · Action Needed",
        fg: "#fca5a5",
        bg: "rgba(239,68,68,0.22)",
        border: "rgba(248,113,113,0.6)",
      };
    case "PROOF_SUBMITTED_PENDING_VERIFY":
    default:
      return {
        badge: "PENDING VERIFY",
        label: "Payment Verification Pending",
        fg: "#ffd6a5",
        bg: "rgba(253,185,19,0.2)",
        border: "rgba(253,185,19,0.55)",
      };
  }
}

interface Block {
  label: string;
  value: string;
}

function buildBlocks(pass: IssuedPass): { pair: [Block, Block]; rows: Block[] } {
  const rows: Block[] = [];
  if (pass.trackLabel) rows.push({ label: "Track", value: pass.trackLabel });
  if (pass.teamName) rows.push({ label: "Squad / Team", value: pass.teamName });
  if (pass.gameTag) rows.push({ label: "Tag / Handle", value: pass.gameTag });
  rows.push({
    label: "Pass Status",
    value: statusMeta(pass.paymentStatus).label,
  });
  return {
    pair: [
      { label: "Participant", value: pass.fullName },
      { label: "University", value: pass.university },
    ],
    rows,
  };
}

function drawCosmicGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  topY: number,
  bottomY: number
) {
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.lineWidth = 1;
  // Horizontal lines
  for (let y = topY + 34; y < bottomY; y += 54) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  // Subtle perspective vertical lines matching gamathon.psd
  const cols = 8;
  for (let i = 0; i <= cols; i++) {
    const frac = i / cols;
    const xTop = frac * w;
    const spread = (frac - 0.5) * 90;
    const xBot = xTop + spread;
    ctx.beginPath();
    ctx.moveTo(xTop, topY);
    ctx.lineTo(xBot, bottomY);
    ctx.stroke();
  }
  ctx.restore();
}

export async function renderPassImage(opts: PassImageOptions): Promise<Blob> {
  const { pass, eventImage, theme, isTbd } = opts;
  const isArena = theme === "arena";
  const accent = isArena ? "#ff2e88" : "#ff6b1a";

  const display = probeFont(
    isArena ? "gamathon-climate" : "font-founders font-bold"
  );
  const sans = probeFont("font-sans");
  const mono = probeFont("font-mono");
  await Promise.all([ensureFont(display), ensureFont(sans), ensureFont(mono)]);

  const [hero, logo, shardLeft, shardRight, sticker] = await Promise.all([
    loadImage(eventImage),
    loadImage(LOGO_SRC),
    isArena ? loadImage(SHARD_LEFT_SRC) : Promise.resolve(null),
    isArena ? loadImage(SHARD_RIGHT_SRC) : Promise.resolve(null),
    isArena ? loadImage(STICKER_BURST_SRC) : Promise.resolve(null),
  ]);

  const { pair, rows } = buildBlocks(pass);
  const hasTid = Boolean(pass.paymentTid);
  const badge = statusMeta(pass.paymentStatus);

  const HERO_H = isArena ? 264 : 220;
  const EVENT_STRIP_H = isArena ? 68 : 0;
  const BLOCK_H = 52;
  const bodyH =
    24 + EVENT_STRIP_H + BLOCK_H + rows.length * BLOCK_H + (hasTid ? 34 : 0) + 12;
  const PERF_H = 38;
  const SERIAL_H = 88;
  const RIBBON_H = isArena ? 52 : 34;
  const H = HERO_H + bodyH + PERF_H + SERIAL_H + RIBBON_H;

  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported in this browser.");
  ctx.scale(SCALE, SCALE);
  ctx.textBaseline = "alphabetic";

  // Card clip & background
  roundRect(ctx, 0, 0, W, H, RADIUS);
  if (isArena) {
    const bgGrad = ctx.createLinearGradient(0, 0, W * 0.4, H);
    bgGrad.addColorStop(0, "#4633B1");
    bgGrad.addColorStop(0.45, "#281C74");
    bgGrad.addColorStop(1, "#160F42");
    ctx.fillStyle = bgGrad;
  } else {
    ctx.fillStyle = "#1b0e2a";
  }
  ctx.fill();

  ctx.save();
  roundRect(ctx, 0, 0, W, H, RADIUS);
  ctx.clip();

  // Cosmic grid + ambient pink glow + gamathon.psd shards on body
  if (isArena) {
    drawCosmicGrid(ctx, W, HERO_H, H - RIBBON_H);

    const glow = ctx.createRadialGradient(
      W * 0.82,
      HERO_H + bodyH * 0.5,
      20,
      W * 0.82,
      HERO_H + bodyH * 0.5,
      300
    );
    glow.addColorStop(0, "rgba(255, 46, 136, 0.24)");
    glow.addColorStop(0.55, "rgba(121, 56, 185, 0.12)");
    glow.addColorStop(1, "rgba(255, 46, 136, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, HERO_H, W, H - HERO_H);

    if (shardLeft) {
      ctx.save();
      ctx.globalAlpha = 0.82;
      ctx.drawImage(shardLeft, -22, HERO_H + bodyH - 86, 86, 86);
      ctx.restore();
    }
    if (shardRight) {
      ctx.save();
      ctx.globalAlpha = 0.88;
      ctx.drawImage(shardRight, W - 76, HERO_H + 84, 108, 92);
      ctx.restore();
    }

    // Floating white star dots from gamathon.psd
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    for (const [dx, dy, dr] of [
      [W - 42, HERO_H + 30, 3.5],
      [26, HERO_H + 170, 3],
      [W - 140, HERO_H + bodyH - 22, 2.5],
    ]) {
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Hero cover image + rich event gradient overlay
  ctx.fillStyle = "#120B38";
  ctx.fillRect(0, 0, W, HERO_H);
  if (hero) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, HERO_H);
    ctx.clip();
    const s = Math.max(W / hero.width, HERO_H / hero.height);
    const dw = hero.width * s;
    const dh = hero.height * s;
    ctx.drawImage(hero, (W - dw) / 2, (HERO_H - dh) / 2, dw, dh);
    ctx.restore();
  }

  const heroGrad = ctx.createLinearGradient(0, 0, 0, HERO_H);
  if (isArena) {
    heroGrad.addColorStop(0, "rgba(36, 25, 107, 0.35)");
    heroGrad.addColorStop(0.5, "rgba(29, 21, 84, 0.58)");
    heroGrad.addColorStop(1, "rgba(24, 16, 74, 0.96)");
  } else {
    heroGrad.addColorStop(0, "rgba(0,0,0,0.08)");
    heroGrad.addColorStop(0.5, "rgba(0,0,0,0.4)");
    heroGrad.addColorStop(1, "rgba(0,0,0,0.92)");
  }
  ctx.fillStyle = heroGrad;
  ctx.fillRect(0, 0, W, HERO_H);

  // Top prism / sunset ribbon
  const topBar = ctx.createLinearGradient(0, 0, W, 0);
  if (isArena) {
    topBar.addColorStop(0, "#FFC2A9");
    topBar.addColorStop(0.5, "#FF2E88");
    topBar.addColorStop(1, "#7938B9");
  } else {
    topBar.addColorStop(0, "#FF6B1A");
    topBar.addColorStop(0.55, "#9A46FF");
    topBar.addColorStop(1, "#1850CD");
  }
  ctx.fillStyle = topBar;
  ctx.fillRect(0, 0, W, 6);

  // Logo
  if (logo) {
    const lh = 44;
    ctx.drawImage(logo, 26, 24, lh * (logo.width / logo.height), lh);
  }

  // Dynamic status pill (top-right)
  ctx.font = font(mono, 11, "700");
  setSpacing(ctx, 1.4);
  const bw = ctx.measureText(badge.badge).width + 28;
  const bx = W - 26 - bw;
  roundRect(ctx, bx, 28, bw, 28, 14);
  ctx.fillStyle = badge.bg;
  ctx.fill();
  ctx.strokeStyle = badge.border;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = badge.fg;
  ctx.fillText(badge.badge, bx + 14, 46);
  setSpacing(ctx, 0);

  // Gamathon eyebrow above event title
  if (isArena) {
    ctx.font = font(mono, 11, "700");
    setSpacing(ctx, 2.2);
    ctx.fillStyle = "#FFC2A9";
    ctx.fillText("ACM UET NC · GAMATHON 4.0 PASS", 26, HERO_H - 72);
    setSpacing(ctx, 0);
  }

  // Event name (sunset gradient Climate Crisis for Gamathon)
  const titleMaxW = isArena ? W - 154 : W - 52;
  const name = pass.eventName.toUpperCase();
  let nameSize = isArena ? 38 : 40;
  ctx.font = font(display, nameSize);
  while (nameSize > 20 && ctx.measureText(name).width > titleMaxW) {
    nameSize -= 2;
    ctx.font = font(display, nameSize);
  }
  const fittedName = fit(ctx, name, titleMaxW);
  if (isArena) {
    const titleW = ctx.measureText(fittedName).width;
    const titleCenterX = 26 + titleW / 2;
    const titleCenterY = HERO_H - 22 - nameSize * 0.35;
    const titleGrad = ctx.createLinearGradient(0, HERO_H - 22 - nameSize, 0, HERO_H - 18);
    titleGrad.addColorStop(0, "#FFC1A8");
    titleGrad.addColorStop(0.27, "#FFC1A8");
    titleGrad.addColorStop(0.34, "#FFABA3");
    titleGrad.addColorStop(0.43, "#FF6293");
    titleGrad.addColorStop(0.5, "#FF308C");
    titleGrad.addColorStop(0.535, "#6F38BD");
    titleGrad.addColorStop(0.557, "#7938B9");
    titleGrad.addColorStop(0.645, "#DB3297");
    titleGrad.addColorStop(0.7, "#FF2E89");
    titleGrad.addColorStop(1, "#FF2E89");

    ctx.save();
    ctx.translate(titleCenterX, titleCenterY);
    ctx.rotate(-Math.PI / 180);
    ctx.translate(-titleCenterX, -titleCenterY);
    // Deep indigo offset extrusion shadow matching gamathon.psd
    ctx.fillStyle = "rgba(16, 9, 54, 0.9)";
    ctx.fillText(fittedName, 26, HERO_H - 22 + 4);
    ctx.fillStyle = titleGrad;
    ctx.fillText(fittedName, 26, HERO_H - 22);
    ctx.restore();
  } else {
    ctx.fillStyle = "#fff";
    ctx.fillText(fittedName, 26, HERO_H - 22);
  }

  // Authentic gamathon.psd peeled sticker burst on hero right
  if (isArena && sticker) {
    ctx.save();
    ctx.translate(W - 74, HERO_H - 58);
    ctx.rotate(0.14);
    ctx.drawImage(sticker, -52, -52, 104, 104);
    ctx.rotate(-0.08);
    ctx.textAlign = "center";
    ctx.font = font(display, 21);
    ctx.fillStyle = "#FF2E88";
    ctx.fillText("4.0", -2, 0);
    ctx.font = font(sans, 10, "800");
    ctx.fillStyle = "#24196B";
    ctx.fillText("22 DEC", -2, 15);
    ctx.textAlign = "left";
    ctx.restore();
  }

  // Body start
  let y = HERO_H + 22;

  // Event Date + Venue Sunset-Bordered Pill (Gamathon PSD signature)
  if (isArena) {
    const pillW = W - PAD * 2;
    const pillH = 50;
    const borderGrad = ctx.createLinearGradient(PAD, y, PAD + pillW, y);
    borderGrad.addColorStop(0, "#FFC2A9");
    borderGrad.addColorStop(0.55, "#FF2E88");
    borderGrad.addColorStop(1, "#7938B9");

    roundRect(ctx, PAD, y, pillW, pillH, 14);
    ctx.fillStyle = "rgba(18, 11, 56, 0.72)";
    ctx.fill();
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    const info = opts.eventInfo ?? emptyGamathonEventInfo();
    ctx.font = font(mono, 12, "700");
    setSpacing(ctx, 1.2);
    ctx.fillStyle = "#FFC2A9";
    ctx.fillText(info.shortDateLabel, PAD + 16, y + 30);
    setSpacing(ctx, 0);

    ctx.font = font(sans, 12, "600");
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.textAlign = "right";
    ctx.fillText(
      fit(ctx, info.venue, pillW - 210),
      PAD + pillW - 16,
      y + 30
    );
    ctx.textAlign = "left";
    y += EVENT_STRIP_H;
  }

  const colW = (W - PAD * 2 - 24) / 2;

  const drawBlock = (b: Block, x: number, maxW: number, yy: number) => {
    ctx.font = font(mono, 10, "600");
    setSpacing(ctx, 1.4);
    ctx.fillStyle = isArena ? "#d4cdf4" : "rgba(255,255,255,0.55)";
    ctx.fillText(b.label.toUpperCase(), x, yy + 11);
    setSpacing(ctx, 0);
    ctx.font = font(sans, 18, "700");
    ctx.fillStyle = "#fff";
    ctx.fillText(fit(ctx, b.value, maxW), x, yy + 35);
  };

  drawBlock(pair[0], PAD, colW, y);
  drawBlock(pair[1], PAD + colW + 24, colW, y);
  y += BLOCK_H;
  for (const row of rows) {
    drawBlock(row, PAD, W - PAD * 2, y);
    y += BLOCK_H;
  }

  if (hasTid) {
    ctx.font = font(mono, 12, "500");
    ctx.fillStyle = isArena ? "#d4cdf4" : "rgba(255,255,255,0.6)";
    ctx.fillText("PAYMENT TID", PAD, y + 14);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "right";
    ctx.fillText(pass.paymentTid as string, W - PAD, y + 14);
    ctx.textAlign = "left";
  }

  // Perforation line
  const perfY = HERO_H + bodyH + PERF_H / 2;
  ctx.setLineDash([7, 7]);
  ctx.strokeStyle = isArena
    ? "rgba(255, 194, 169, 0.42)"
    : "rgba(255,255,255,0.3)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(PAD - 6, perfY);
  ctx.lineTo(W - PAD + 6, perfY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Serial + Fee stub
  const fy = perfY + 22;
  ctx.font = font(mono, 10.5, "600");
  setSpacing(ctx, 1.6);
  ctx.fillStyle = isArena ? "#d4cdf4" : "rgba(255,255,255,0.5)";
  ctx.fillText("PASS SERIAL", PAD, fy + 8);
  ctx.textAlign = "right";
  ctx.fillText("ENTRY FEE", W - PAD, fy + 8);
  ctx.textAlign = "left";
  setSpacing(ctx, 0);

  ctx.font = font(mono, 30, "700");
  ctx.fillStyle = accent;
  ctx.fillText(pass.passCode, PAD, fy + 44);

  const fee = isTbd
    ? "TBD"
    : pass.feePkr === 0
      ? "FREE"
      : formatPkr(pass.feePkr);
  ctx.font = font(mono, 22, "700");
  ctx.fillStyle = "#fff";
  ctx.textAlign = "right";
  ctx.fillText(fee, W - PAD, fy + 42);
  ctx.textAlign = "left";

  const issued = new Date(pass.submittedAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  // Bottom strip (Gamathon PSD signature light-gray #ECECF2 ribbon)
  if (isArena) {
    const ry = H - RIBBON_H;
    ctx.fillStyle = "#ECECF2";
    ctx.fillRect(0, ry, W, RIBBON_H);

    ctx.font = font(sans, 12, "800");
    ctx.fillStyle = "#24196B";
    ctx.fillText("gamathon.acmuetnc.tech/status", PAD, ry + 31);

    ctx.font = font(sans, 11, "600");
    ctx.fillStyle = "rgba(36, 25, 107, 0.72)";
    ctx.textAlign = "right";
    ctx.fillText(`@acmuetnewcampus · Issued ${issued}`, W - PAD, ry + 31);
    ctx.textAlign = "left";
  } else {
    ctx.font = font(sans, 11, "400");
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fillText(
      `ACM Student Chapter — UET New Campus · ${CONTACT_EMAIL}`,
      PAD,
      H - 14
    );
    ctx.textAlign = "right";
    ctx.fillText(`Issued ${issued}`, W - PAD, H - 14);
    ctx.textAlign = "left";
  }

  ctx.restore();

  // Outer crisp border
  roundRect(ctx, 0.75, 0.75, W - 1.5, H - 1.5, RADIUS);
  ctx.strokeStyle = isArena
    ? "rgba(255, 194, 169, 0.38)"
    : "rgba(255,255,255,0.25)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Ticket notches (transparent cut-outs on both sides of the perforation)
  ctx.globalCompositeOperation = "destination-out";
  for (const cx of [0, W]) {
    ctx.beginPath();
    ctx.arc(cx, perfY, 15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Could not create the image.")),
      "image/png"
    );
  });
}

export async function downloadPassImage(opts: PassImageOptions): Promise<void> {
  try {
    const blob = await renderPassImage(opts);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${opts.pass.passCode}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } catch (error) {
    console.error("[pass-image] download failed:", error);
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Prints only the event-themed pass image (not the surrounding page). */
export async function printPassImage(opts: PassImageOptions): Promise<void> {
  try {
    const dataUrl = await blobToDataUrl(await renderPassImage(opts));

    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.cssText =
      "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;";
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument;
    const win = iframe.contentWindow;
    if (!doc || !win) throw new Error("Print frame unavailable.");

    doc.open();
    doc.write(
      `<!doctype html><html><head><meta charset="utf-8"><title>${opts.pass.passCode} — Gamathon 4.0 Pass</title>` +
      `<style>@page{margin:10mm}html,body{margin:0;background:#fff}` +
      `body{display:flex;justify-content:center;align-items:flex-start}` +
      `img{display:block;width:100%;max-width:136mm;height:auto;` +
      `-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head>` +
      `<body><img id="pass" alt="Event pass ${opts.pass.passCode}" src="${dataUrl}"></body></html>`
    );
    doc.close();

    const img = doc.getElementById("pass") as HTMLImageElement;
    await new Promise<void>((resolve) => {
      if (img.complete) resolve();
      else img.onload = () => resolve();
    });

    const cleanup = () => iframe.remove();
    win.addEventListener("afterprint", cleanup, { once: true });
    setTimeout(cleanup, 120_000);

    win.focus();
    win.print();
  } catch (error) {
    console.error("[pass-image] print failed:", error);
  }
}
