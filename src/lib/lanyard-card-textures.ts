"use client";

import { MARK_PATH, WORDMARK_PATHS } from "@/components/brand/acm-logo-data";
import type { HierarchyPosition, WingId } from "@/data/hierarchy";

export interface OfficerCardTextures {
  frontUrl: string;
  backUrl: string;
}

const CARD_WIDTH = 1024;
const CARD_HEIGHT = 1440;

const cardTextureCache = new Map<string, OfficerCardTextures>();
const pendingCardCache = new Map<string, Promise<OfficerCardTextures>>();
let strapUrlPromise: Promise<string> | null = null;

interface ResolvedFonts {
  founders: string;
  neue: string;
  mono: string;
}

function getWingAccent(wing: WingId): string {
  if (wing === "executive") return "#FF6B1A";
  if (wing === "non-tech") return "#9A46FF";
  return "#4C8DFF";
}

function getWingLabel(wing: WingId): string {
  if (wing === "executive") return "EXECUTIVE COUNCIL";
  if (wing === "non-tech") return "NON-TECH WING";
  return "TECH WING";
}

async function resolveLoadedFonts(): Promise<ResolvedFonts> {
  const styles = getComputedStyle(document.documentElement);
  const founders =
    styles.getPropertyValue("--font-founders").trim() ||
    '"Arial Narrow", sans-serif';
  const neue =
    styles.getPropertyValue("--font-neue").trim() || "system-ui, sans-serif";
  const mono =
    styles.getPropertyValue("--font-jetbrains-mono").trim() || "monospace";

  try {
    await document.fonts.ready;
    await Promise.all([
      document.fonts.load(`700 48px ${founders}`),
      document.fonts.load(`500 28px ${neue}`),
      document.fonts.load(`600 22px ${mono}`),
    ]);
  } catch {
    // Fallback cleanly if custom font load check fails
  }

  return { founders, neue, mono };
}

function loadPortrait(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

function drawAcmLogo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  height: number,
  monochromeLight = false
) {
  const scale = height / 553.25;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.translate(-190, -263);
  if (monochromeLight) {
    ctx.fillStyle = "rgba(241, 241, 241, 0.92)";
  } else {
    const grad = ctx.createLinearGradient(590, 305, 450, 785);
    grad.addColorStop(0, "#F95700");
    grad.addColorStop(0.32, "#C45758");
    grad.addColorStop(0.56, "#9A46FF");
    grad.addColorStop(0.8, "#4B50C2");
    grad.addColorStop(1, "#1850CD");
    ctx.fillStyle = grad;
  }
  ctx.fill(new Path2D(MARK_PATH));
  ctx.fillStyle = "#F1F1F1";
  for (const d of WORDMARK_PATHS) {
    ctx.fill(new Path2D(d));
  }
  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        const remaining = [current, ...words.slice(i + 1)].join(" ");
        let truncated = remaining;
        while (
          truncated.length > 3 &&
          ctx.measureText(`${truncated}…`).width > maxWidth
        ) {
          truncated = truncated.slice(0, -1).trimEnd();
        }
        lines.push(truncated === remaining ? truncated : `${truncated}…`);
        return lines;
      }
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function drawCoverTopBiased(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  biasY = 0.08
) {
  const imgRatio = img.width / img.height;
  const boxRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) * biasY;
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

/* ------------------------------------------------------------------ */
/*  Credential card — "Ochi editorial" design                          */
/*                                                                     */
/*  Mirrors the site: #111 ground, giant stacked Founders Grotesk,     */
/*  the orange vertical tab, outlined pills + circular arrow buttons,  */
/*  hairlines, and the Prism Plum sheet.                               */
/*                                                                     */
/*  The 1024px face is shown at roughly 0.4x on screen, so anything    */
/*  meant to be read is 30px+ and headlines are 100px+.                */
/* ------------------------------------------------------------------ */

const CARD_MARGIN = 72;
const INK = "#F1F1F1";
const INK_MUTED = "rgba(241, 241, 241, 0.66)";
const HAIRLINE = "rgba(241, 241, 241, 0.22)";
const ORANGE = "#FF6B1A";
const PLUM = "#1B0E2A";
const TAB_WIDTH = 92;

function termLabel(): string {
  return "2026–27";
}

function setSpacing(ctx: CanvasRenderingContext2D, px: number) {
  ctx.letterSpacing = `${px}px`;
}

interface PillStyle {
  font: string;
  color: string;
  fill?: string;
  stroke?: string;
  dot?: string;
  spacing?: number;
  padX?: number;
}

function measurePill(
  ctx: CanvasRenderingContext2D,
  text: string,
  style: PillStyle
): number {
  ctx.font = style.font;
  setSpacing(ctx, style.spacing ?? 0);
  const width =
    ctx.measureText(text).width +
    (style.padX ?? 28) * 2 +
    (style.dot ? 34 : 0);
  setSpacing(ctx, 0);
  return width;
}

/** Outlined Ochi pill. `x` is the left edge, or the right edge with align="right". */
function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  h: number,
  text: string,
  style: PillStyle,
  align: "left" | "right" = "left"
): number {
  const w = measurePill(ctx, text, style);
  const left = align === "right" ? x - w : x;
  const padX = style.padX ?? 28;

  drawRoundedRectPath(ctx, left, y, w, h, h / 2);
  if (style.fill) {
    ctx.fillStyle = style.fill;
    ctx.fill();
  }
  if (style.stroke) {
    ctx.strokeStyle = style.stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  let textX = left + padX;
  if (style.dot) {
    ctx.fillStyle = style.dot;
    ctx.beginPath();
    ctx.arc(left + padX + 8, y + h / 2, 8, 0, Math.PI * 2);
    ctx.fill();
    textX += 34;
  }

  ctx.font = style.font;
  setSpacing(ctx, style.spacing ?? 0);
  ctx.fillStyle = style.color;
  ctx.textBaseline = "middle";
  ctx.fillText(text, textX, y + h / 2 + 1);
  ctx.textBaseline = "top";
  setSpacing(ctx, 0);
  return w;
}

/** Circular arrow button, as used on "Explore events" and the roster rows. */
function drawArrowCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  const r = radius * 0.32;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(cx - r, cy + r);
  ctx.lineTo(cx + r, cy - r);
  ctx.moveTo(cx - r * 0.1, cy - r);
  ctx.lineTo(cx + r, cy - r);
  ctx.lineTo(cx + r, cy + r * 0.1);
  ctx.stroke();
}

/**
 * Stacked uppercase name, like the site's hero: one word per line (the last
 * word on its own line for 3+ words), as large as the card allows.
 */
function layoutStackedName(
  ctx: CanvasRenderingContext2D,
  name: string,
  family: string,
  maxSize: number,
  minSize: number,
  maxWidth: number
): { lines: string[]; size: number; lineHeight: number } {
  const words = name.toUpperCase().trim().split(/\s+/);
  const lines =
    words.length <= 2
      ? words
      : [words.slice(0, -1).join(" "), words[words.length - 1]];
  for (let size = maxSize; size >= minSize; size -= 2) {
    ctx.font = `700 ${size}px ${family}`;
    if (lines.every((l) => ctx.measureText(l).width <= maxWidth)) {
      return { lines, size, lineHeight: size * 0.86 };
    }
  }
  ctx.font = `700 ${minSize}px ${family}`;
  return {
    lines: lines.map((l) => wrapTextLines(ctx, l, maxWidth, 1)[0] ?? l),
    size: minSize,
    lineHeight: minSize * 0.86,
  };
}

/** Largest size at which `text` wraps into <= maxLines without truncation. */
function fitWrapped(
  ctx: CanvasRenderingContext2D,
  text: string,
  family: string,
  maxSize: number,
  minSize: number,
  maxWidth: number,
  maxLines: number
): { lines: string[]; size: number; lineHeight: number } {
  for (let size = maxSize; size >= minSize; size -= 2) {
    ctx.font = `700 ${size}px ${family}`;
    const lines = wrapTextLines(ctx, text, maxWidth, maxLines);
    const clean =
      !lines.some((l) => l.endsWith("…")) &&
      lines.every((l) => ctx.measureText(l).width <= maxWidth);
    if (clean) return { lines, size, lineHeight: size * 0.86 };
  }
  ctx.font = `700 ${minSize}px ${family}`;
  return {
    lines: wrapTextLines(ctx, text, maxWidth, maxLines),
    size: minSize,
    lineHeight: minSize * 0.86,
  };
}

function drawCardGround(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#111111";
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  const bloom = ctx.createRadialGradient(
    CARD_WIDTH * 0.88,
    140,
    10,
    CARD_WIDTH * 0.8,
    420,
    CARD_WIDTH * 0.95
  );
  bloom.addColorStop(0, "rgba(58, 29, 92, 0.6)");
  bloom.addColorStop(1, "rgba(17, 17, 17, 0)");
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
}

function renderFrontCanvas(
  officer: HierarchyPosition,
  totalPositions: number,
  portrait: HTMLImageElement | null,
  fonts: ResolvedFonts
): string {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const M = CARD_MARGIN;
  const innerW = CARD_WIDTH - M * 2;
  const wingColor = getWingAccent(officer.wing);
  const seat = String(officer.precedence).padStart(2, "0");

  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  drawCardGround(ctx);

  // ── Header (clear of the lanyard slot) ─────────────────────────────
  drawAcmLogo(ctx, M, 154, 110);
  ctx.fillStyle = INK_MUTED;
  ctx.font = `500 28px ${fonts.mono}`;
  ctx.fillText(`TERM ${termLabel()}`, M + 164, 194);

  drawPill(
    ctx,
    CARD_WIDTH - M,
    176,
    64,
    `${seat} / ${totalPositions}`,
    {
      font: `600 34px ${fonts.mono}`,
      color: INK,
      stroke: "rgba(241, 241, 241, 0.34)",
      padX: 26,
    },
    "right"
  );

  ctx.strokeStyle = HAIRLINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(M, 290);
  ctx.lineTo(CARD_WIDTH - M, 290);
  ctx.stroke();

  // ── Bottom block is laid out first; the portrait takes what is left ─
  const footerH = 68;
  const footerY = CARD_HEIGHT - 76 - footerH;

  ctx.font = `600 44px ${fonts.neue}`;
  const roleLines = wrapTextLines(ctx, officer.title, innerW, 2);
  const roleLH = 54;
  const roleH = roleLines.length * roleLH;

  const name = layoutStackedName(
    ctx,
    officer.name,
    fonts.founders,
    176,
    110,
    innerW
  );
  const nameH = name.lines.length * name.lineHeight;

  const roleTop = footerY - 34 - roleH;
  const nameTop = roleTop - 16 - nameH;
  const panelTop = nameTop - 48;

  const photoX = M;
  const photoY = 318;
  const photoW = CARD_WIDTH - TAB_WIDTH - 28 - M;
  const photoH = Math.max(420, panelTop - 28 - photoY);

  // ── Portrait ───────────────────────────────────────────────────────
  ctx.save();
  drawRoundedRectPath(ctx, photoX, photoY, photoW, photoH, 36);
  ctx.clip();
  ctx.fillStyle = "#181818";
  ctx.fillRect(photoX, photoY, photoW, photoH);
  if (portrait) {
    drawCoverTopBiased(ctx, portrait, photoX, photoY, photoW, photoH, 0.06);
  }
  ctx.restore();

  ctx.strokeStyle = "rgba(241, 241, 241, 0.2)";
  ctx.lineWidth = 2;
  drawRoundedRectPath(ctx, photoX, photoY, photoW, photoH, 36);
  ctx.stroke();

  // ── Orange vertical tab (the site's "ACM / GAMATHON 4.0" tab) ──────
  const tabX = CARD_WIDTH - TAB_WIDTH;
  ctx.fillStyle = ORANGE;
  ctx.beginPath();
  ctx.roundRect(tabX, photoY, TAB_WIDTH, photoH, [32, 0, 0, 32]);
  ctx.fill();

  ctx.fillStyle = "#111111";
  ctx.textAlign = "center";
  ctx.font = `700 52px ${fonts.founders}`;
  ctx.fillText("ACM", tabX + TAB_WIDTH / 2, photoY + 26);
  ctx.textAlign = "left";

  const tierText = officer.tier.toUpperCase();
  const tabTextRoom = photoH - 120 - 30;
  let tabFont = 36;
  setSpacing(ctx, 3);
  ctx.font = `600 ${tabFont}px ${fonts.neue}`;
  while (tabFont > 26 && ctx.measureText(tierText).width > tabTextRoom) {
    tabFont -= 2;
    ctx.font = `600 ${tabFont}px ${fonts.neue}`;
  }
  ctx.save();
  ctx.translate(tabX + TAB_WIDTH / 2, photoY + 112);
  ctx.rotate(Math.PI / 2);
  ctx.textBaseline = "middle";
  ctx.fillText(tierText, 0, 0);
  ctx.restore();
  setSpacing(ctx, 0);
  ctx.textBaseline = "top";

  // ── Prism Plum sheet holding the monumental name ───────────────────
  const sheet = ctx.createLinearGradient(0, panelTop, 0, CARD_HEIGHT);
  sheet.addColorStop(0, "#241338");
  sheet.addColorStop(1, "#150A22");
  ctx.fillStyle = sheet;
  ctx.beginPath();
  ctx.roundRect(0, panelTop, CARD_WIDTH, CARD_HEIGHT - panelTop + 80, [
    56, 56, 0, 0,
  ]);
  ctx.fill();
  ctx.strokeStyle = "rgba(241, 241, 241, 0.12)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Name
  ctx.fillStyle = INK;
  ctx.font = `700 ${name.size}px ${fonts.founders}`;
  let cursorY = nameTop;
  for (const line of name.lines) {
    ctx.fillText(line, M, cursorY);
    cursorY += name.lineHeight;
  }

  // Role
  ctx.fillStyle = ORANGE;
  ctx.font = `600 44px ${fonts.neue}`;
  cursorY = roleTop;
  for (const line of roleLines) {
    ctx.fillText(line, M, cursorY);
    cursorY += roleLH;
  }

  // ── Footer: wing pill + arrow circle ───────────────────────────────
  const wingLabel = getWingLabel(officer.wing);
  const fullWing = officer.department
    ? `${wingLabel} · ${officer.department.toUpperCase()}`
    : wingLabel;
  const pillStyle: PillStyle = {
    font: `500 30px ${fonts.neue}`,
    color: INK,
    stroke: "rgba(241, 241, 241, 0.34)",
    dot: wingColor,
    spacing: 2,
    padX: 28,
  };
  const pillMax = innerW - footerH - 24;
  const wingText =
    measurePill(ctx, fullWing, pillStyle) <= pillMax ? fullWing : wingLabel;
  drawPill(ctx, M, footerY, footerH, wingText, pillStyle);

  drawArrowCircle(
    ctx,
    CARD_WIDTH - M - footerH / 2,
    footerY + footerH / 2,
    footerH / 2
  );

  return canvas.toDataURL("image/png");
}

interface ChainPill {
  x: number;
  w: number;
  text: string;
  active: boolean;
}

/** Wraps chain-of-command breadcrumbs into at most two rows of pills. */
function layoutChainPills(
  ctx: CanvasRenderingContext2D,
  labels: string[],
  maxWidth: number,
  gap: number,
  font: string
): ChainPill[][] {
  ctx.font = font;
  let items = labels.slice();
  for (; ;) {
    const rows: ChainPill[][] = [];
    let current: ChainPill[] = [];
    let x = 0;
    items.forEach((text, i) => {
      const w = ctx.measureText(text).width + 52;
      if (current.length && x + gap + w > maxWidth) {
        rows.push(current);
        current = [];
        x = 0;
      }
      const px = current.length ? x + gap : 0;
      current.push({ x: px, w, text, active: i === items.length - 1 });
      x = px + w;
    });
    rows.push(current);
    if (rows.length <= 2 || items.length <= 1) return rows;
    items = items.slice(1);
  }
}

function renderBackCanvas(
  officer: HierarchyPosition,
  chainLabels: string[],
  directReportLabels: string[],
  totalPositions: number,
  fonts: ResolvedFonts
): string {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const M = CARD_MARGIN;
  const innerW = CARD_WIDTH - M * 2;
  const seat = String(officer.precedence).padStart(2, "0");

  ctx.textBaseline = "top";
  ctx.textAlign = "left";

  // Prism Plum ground with an orange bloom, like the site footer
  const bg = ctx.createLinearGradient(0, 0, 0, CARD_HEIGHT);
  bg.addColorStop(0, "#241338");
  bg.addColorStop(1, PLUM);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  const bloom = ctx.createRadialGradient(
    CARD_WIDTH,
    CARD_HEIGHT,
    10,
    CARD_WIDTH,
    CARD_HEIGHT,
    CARD_WIDTH * 0.95
  );
  bloom.addColorStop(0, "rgba(255, 107, 26, 0.2)");
  bloom.addColorStop(1, "rgba(255, 107, 26, 0)");
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // ── Header: pulsing-dot label (as on the site) + seat pill ─────────
  ctx.fillStyle = ORANGE;
  ctx.beginPath();
  ctx.arc(M + 10, 198, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = `500 32px ${fonts.neue}`;
  setSpacing(ctx, 3);
  ctx.fillText("CHAPTER CREDENTIAL", M + 36, 180);
  setSpacing(ctx, 0);

  drawPill(
    ctx,
    CARD_WIDTH - M,
    166,
    64,
    `${seat} / ${totalPositions}`,
    {
      font: `600 34px ${fonts.mono}`,
      color: INK,
      stroke: "rgba(241, 241, 241, 0.34)",
      padX: 26,
    },
    "right"
  );

  ctx.strokeStyle = HAIRLINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(M, 252);
  ctx.lineTo(CARD_WIDTH - M, 252);
  ctx.stroke();

  // ── Role as the hero, name beneath ─────────────────────────────────
  let hero = fitWrapped(ctx, officer.title.toUpperCase(), fonts.founders, 120, 76, innerW, 2);
  if (hero.lines.length > 2 || hero.lines.some((l) => l.endsWith("…"))) {
    hero = fitWrapped(ctx, officer.title.toUpperCase(), fonts.founders, 90, 60, innerW, 3);
  }
  ctx.fillStyle = INK;
  ctx.font = `700 ${hero.size}px ${fonts.founders}`;
  let cursorY = 282;
  for (const line of hero.lines) {
    ctx.fillText(line, M, cursorY);
    cursorY += hero.lineHeight;
  }

  cursorY += 14;
  ctx.fillStyle = ORANGE;
  ctx.font = `600 44px ${fonts.neue}`;
  ctx.fillText(officer.name, M, cursorY);
  cursorY += 66;

  ctx.strokeStyle = HAIRLINE;
  ctx.beginPath();
  ctx.moveTo(M, cursorY);
  ctx.lineTo(CARD_WIDTH - M, cursorY);
  ctx.stroke();
  cursorY += 26;

  // ── Mandate ────────────────────────────────────────────────────────
  ctx.fillStyle = "rgba(241, 241, 241, 0.94)";
  ctx.font = `400 36px ${fonts.neue}`;
  const descLines = wrapTextLines(ctx, officer.description, innerW, 3);
  for (const line of descLines) {
    ctx.fillText(line, M, cursorY);
    cursorY += 48;
  }
  cursorY += 22;

  // ── Chain of command (bottom-anchored) ─────────────────────────────
  const pillFont = `500 30px ${fonts.neue}`;
  const pillH = 56;
  const pillGap = 34;
  const chainRows = layoutChainPills(ctx, chainLabels, innerW, pillGap, pillFont);
  const chainBlockH = 38 + chainRows.length * pillH + (chainRows.length - 1) * 12;
  const contactY = CARD_HEIGHT - 76 - 76;
  const chainTop = contactY - 36 - chainBlockH;

  // ── Responsibilities: numbered hairline rows ───────────────────────
  ctx.fillStyle = INK_MUTED;
  ctx.font = `500 28px ${fonts.neue}`;
  setSpacing(ctx, 3);
  ctx.fillText("RESPONSIBILITIES", M, cursorY);
  setSpacing(ctx, 0);
  cursorY += 40;

  const rowsCeiling = chainTop - 20;
  let rowNumber = 1;
  for (const duty of officer.duties.slice(0, 4)) {
    ctx.font = `400 34px ${fonts.neue}`;
    const dutyLines = wrapTextLines(ctx, duty, innerW - 84, 2);
    const rowH = 20 + dutyLines.length * 42 + 20;
    if (cursorY + rowH > rowsCeiling) break;

    ctx.strokeStyle = "rgba(241, 241, 241, 0.16)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(M, cursorY);
    ctx.lineTo(CARD_WIDTH - M, cursorY);
    ctx.stroke();

    ctx.fillStyle = ORANGE;
    ctx.font = `600 30px ${fonts.mono}`;
    ctx.fillText(String(rowNumber).padStart(2, "0"), M, cursorY + 26);

    ctx.fillStyle = "rgba(241, 241, 241, 0.92)";
    ctx.font = `400 34px ${fonts.neue}`;
    let ty = cursorY + 20;
    for (const line of dutyLines) {
      ctx.fillText(line, M + 84, ty);
      ty += 42;
    }
    cursorY += rowH;
    rowNumber += 1;
  }

  // ── Chain pills ────────────────────────────────────────────────────
  ctx.fillStyle = INK_MUTED;
  ctx.font = `500 28px ${fonts.neue}`;
  setSpacing(ctx, 3);
  ctx.fillText(
    directReportLabels.length
      ? `CHAIN OF COMMAND · LEADS ${directReportLabels.length}`
      : "CHAIN OF COMMAND",
    M,
    chainTop
  );
  setSpacing(ctx, 0);

  chainRows.forEach((row, r) => {
    const py = chainTop + 38 + r * (pillH + 12);
    row.forEach((item, i) => {
      drawPill(ctx, M + item.x, py, pillH, item.text, {
        font: pillFont,
        color: item.active ? "#111111" : INK,
        fill: item.active ? ORANGE : undefined,
        stroke: item.active ? ORANGE : "rgba(241, 241, 241, 0.34)",
        padX: 26,
      });
      if (i < row.length - 1) {
        const cx = M + item.x + item.w + pillGap / 2;
        const cy = py + pillH / 2;
        ctx.strokeStyle = INK_MUTED;
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy - 9);
        ctx.lineTo(cx + 5, cy);
        ctx.lineTo(cx - 5, cy + 9);
        ctx.stroke();
      }
    });
  });

  // ── Footer: contact + arrow circle ─────────────────────────────────
  const handle = "@acmuetnewcampus";
  let fy = contactY;
  if (officer.contact.phone) {
    ctx.fillStyle = ORANGE;
    ctx.font = `600 32px ${fonts.mono}`;
    ctx.fillText(officer.contact.phone, M, fy);
    fy += 42;
  }
  ctx.fillStyle = INK;
  ctx.font = `500 30px ${fonts.mono}`;
  ctx.fillText(officer.contact.email || handle, M, officer.contact.phone ? fy : fy + 20);

  drawArrowCircle(ctx, CARD_WIDTH - M - 34, contactY + 38, 34);

  return canvas.toDataURL("image/png");
}

export async function generateOfficerLanyardTextures(
  officer: HierarchyPosition,
  chainLabels: string[],
  directReportLabels: string[],
  totalPositions: number
): Promise<OfficerCardTextures> {
  const cacheKey = [
    officer.id,
    officer.name,
    officer.title,
    officer.shortTitle,
    officer.picture,
    officer.wing,
    officer.tier,
    officer.department ?? "",
    officer.precedence,
    totalPositions,
    officer.contact.phone ?? "",
    officer.contact.email ?? "",
    chainLabels.join(">"),
    directReportLabels.join(","),
  ].join("|");

  const existing = cardTextureCache.get(cacheKey);
  if (existing) return existing;

  const pending = pendingCardCache.get(cacheKey);
  if (pending) return pending;

  const promise = (async () => {
    const [fonts, portrait] = await Promise.all([
      resolveLoadedFonts(),
      loadPortrait(officer.picture),
    ]);

    const frontUrl = renderFrontCanvas(
      officer,
      totalPositions,
      portrait,
      fonts
    );
    const backUrl = renderBackCanvas(
      officer,
      chainLabels,
      directReportLabels,
      totalPositions,
      fonts
    );

    const result = { frontUrl, backUrl };
    cardTextureCache.set(cacheKey, result);
    pendingCardCache.delete(cacheKey);
    return result;
  })();

  pendingCardCache.set(cacheKey, promise);
  return promise;
}

export async function generateAcmStrapTexture(): Promise<string> {
  if (strapUrlPromise) return strapUrlPromise;

  strapUrlPromise = (async () => {
    const fonts = await resolveLoadedFonts();
    const width = 768;
    const height = 128;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";

    ctx.fillStyle = "#1B0E2A";
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "rgba(241, 241, 241, 0.22)";
    for (let x = 0; x < width; x += 24) {
      ctx.fillRect(x, 12, 14, 3);
      ctx.fillRect(x, height - 15, 14, 3);
    }

    ctx.textBaseline = "middle";
    ctx.font = `700 44px ${fonts.founders}`;
    ctx.fillStyle = "#F1F1F1";
    ctx.fillText("ACM UET NC", 48, height / 2 + 2);

    ctx.fillStyle = "#FF6B1A";
    ctx.beginPath();
    ctx.arc(330, height / 2, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = `600 28px ${fonts.mono}`;
    ctx.fillStyle = "rgba(241, 241, 241, 0.9)";
    ctx.fillText("TERM 2026–27", 366, height / 2 + 1);

    ctx.fillStyle = "#FF6B1A";
    ctx.beginPath();
    ctx.arc(690, height / 2, 7, 0, Math.PI * 2);
    ctx.fill();

    return canvas.toDataURL("image/png");
  })();

  return strapUrlPromise;
}
