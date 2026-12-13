"use client";

import NextImage from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  Copy,
  Download,
  RotateCcw,
  Sparkles,
  Upload,
} from "lucide-react";
import type { GamathonEventInfo } from "@/data/events";
import { emptyGamathonEventInfo } from "@/lib/gamathon-config-types";
import {
  GAMATHON_TITLE_GRADIENT_STOPS,
  GamathonTitle,
} from "./gamathon-title";

export interface VerifiedFrameAttendee {
  passCode: string;
  fullName: string;
  eventName: string;
  trackLabel: string | null;
  university: string;
  teamName: string | null;
}

const FRAME_W = 1080;
const FRAME_H = 1350;

const LOGO_DARK_SRC = "/brand/acm-logo-trimmed-dark.png"; // dark wordmark, for the light ribbon
const SHARD_LEFT_SRC = "/gamathon/shard-left.png";
const SHARD_RIGHT_SRC = "/gamathon/shard-right.png";
const STICKER_BURST_SRC = "/gamathon/sticker-burst.png";
const HARDWARE_SRC = "/gamathon/controller-blue.png";

/* Gamathon tokens, copied from globals.css (.gamathon-arena-scope,
 * .gamathon-grid-bg, .gamathon-sunset-text, .gamathon-pill-border) so the
 * post is the site's hero artwork, not an approximation of it. */
const INDIGO = "#24196b";
const PINK = "#ff2e88";
const PEACH = "#ffc2a9";
const PEACH_SOFT = "#ffd6b8";
const SALMON = "#ff8b9a";
const VIOLET = "#7938b9";
const RIBBON = "#e9e9ee";

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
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

function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) {
    t = t.slice(0, -1);
  }
  return `${t.trimEnd()}…`;
}

/**
 * Resolves the font a class really gets *inside the Gamathon scope*.
 * The Gamathon fonts (Climate Crisis, Pacifico, Montserrat) are CSS variables
 * defined on the /gamathon layout wrapper, so probing from document.body would
 * miss them and silently fall back to Impact / the chapter fonts.
 */
function probeFontFamily(className: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const scope = document.querySelector(".gamathon-arena-scope") ?? document.body;
  const el = document.createElement("span");
  el.className = className;
  el.style.cssText = "position:absolute;visibility:hidden;pointer-events:none";
  el.textContent = "A";
  scope.appendChild(el);
  const family = getComputedStyle(el).fontFamily || fallback;
  el.remove();
  return family;
}

function setSpacing(ctx: CanvasRenderingContext2D, px: number) {
  (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px}px`;
}

function drawImageW(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number
): number {
  const h = w * (img.height / img.width);
  ctx.drawImage(img, x, y, w, h);
  return h;
}

export function VerifiedPhotoFrame({
  attendee,
  eventInfo = emptyGamathonEventInfo(),
}: {
  attendee: VerifiedFrameAttendee;
  eventInfo?: GamathonEventInfo;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1.05);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);

  const assetsRef = useRef<{
    logoDark: HTMLImageElement | null;
    shardLeft: HTMLImageElement | null;
    shardRight: HTMLImageElement | null;
    sticker: HTMLImageElement | null;
    hardware: HTMLImageElement | null;
    climate: string;
    script: string;
    sans: string;
    mono: string;
  }>({
    logoDark: null,
    shardLeft: null,
    shardRight: null,
    sticker: null,
    hardware: null,
    climate: "Impact, sans-serif",
    script: "cursive",
    sans: "Montserrat, system-ui, sans-serif",
    mono: "ui-monospace, monospace",
  });

  // Load PSD assets & the Gamathon fonts once
  useEffect(() => {
    let active = true;
    (async () => {
      const climate = probeFontFamily("gamathon-climate", "Impact, sans-serif");
      const script = probeFontFamily("gamathon-script", "cursive");
      const sans = probeFontFamily("", "Montserrat, system-ui, sans-serif");
      const mono = probeFontFamily("font-mono", "ui-monospace, monospace");

      try {
        await Promise.all([
          document.fonts.load(`400 60px ${climate}`, "PLAYING!REGISTER HERE"),
          document.fonts.load(`400 34px ${script}`, "Gamathon 4.0"),
          document.fonts.load(`400 24px ${sans}`, "Fun Mode"),
          document.fonts.load(`600 24px ${sans}`, "Presents"),
          document.fonts.load(`800 32px ${sans}`, "Team"),
          document.fonts.load(`italic 600 26px ${sans}`, "Presents All Day!"),
          document.fonts.load(`italic 800 22px ${sans}`, "Gamathon"),
          document.fonts.load(`700 24px ${mono}`, "GM26"),
        ]);
      } catch {
        // Ignore font load errors; browser fallback renders cleanly
      }

      const [logoDark, shardLeft, shardRight, sticker, hardware] =
        await Promise.all([
          loadImg(LOGO_DARK_SRC),
          loadImg(SHARD_LEFT_SRC),
          loadImg(SHARD_RIGHT_SRC),
          loadImg(STICKER_BURST_SRC),
          loadImg(HARDWARE_SRC),
        ]);

      if (!active) return;
      assetsRef.current = {
        logoDark,
        shardLeft,
        shardRight,
        sticker,
        hardware,
        climate,
        script,
        sans,
        mono,
      };
      setAssetsReady(true);
    })();

    return () => {
      active = false;
    };
  }, []);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const {
      logoDark,
      shardLeft,
      shardRight,
      sticker,
      hardware,
      climate,
      script,
      sans,
      mono,
    } = assetsRef.current;

    const MX = 72; // outer margin
    const CW = FRAME_W - MX * 2; // content width

    ctx.clearRect(0, 0, FRAME_W, FRAME_H);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    setSpacing(ctx, 0);

    const pillBorderGradient = (x: number, w: number) => {
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, PEACH);
      g.addColorStop(0.55, PINK);
      g.addColorStop(1, VIOLET);
      return g;
    };

    /* 1 ─ Background: .gamathon-grid-bg (158deg indigo + violet & pink glows) */
    {
      const ang = (158 * Math.PI) / 180;
      const dx = Math.sin(ang);
      const dy = -Math.cos(ang);
      const len = Math.abs(FRAME_W * dx) + Math.abs(FRAME_H * dy);
      const cx = FRAME_W / 2;
      const cy = FRAME_H / 2;
      const base = ctx.createLinearGradient(
        cx - (dx * len) / 2,
        cy - (dy * len) / 2,
        cx + (dx * len) / 2,
        cy + (dy * len) / 2
      );
      base.addColorStop(0, "#4633b0");
      base.addColorStop(0.48, "#2d207f");
      base.addColorStop(1, "#1d1554");
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, FRAME_W, FRAME_H);

      const glow = (px: number, py: number, rgb: string, a: number, stop: number) => {
        const x = FRAME_W * px;
        const y = FRAME_H * py;
        const R = Math.max(
          Math.hypot(x, y),
          Math.hypot(FRAME_W - x, y),
          Math.hypot(x, FRAME_H - y),
          Math.hypot(FRAME_W - x, FRAME_H - y)
        );
        const g = ctx.createRadialGradient(x, y, 0, x, y, R * stop);
        g.addColorStop(0, `rgba(${rgb},${a})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, FRAME_W, FRAME_H);
      };
      glow(0.18, 0.15, "121,56,185", 0.45, 0.52);
      glow(0.75, 0.42, "255,46,136", 0.28, 0.48);
    }

    /* 2 ─ Perspective grid: the exact lines from the /gamathon layout SVG */
    ctx.save();
    ctx.scale(FRAME_W / 1440, FRAME_H / 900);
    ctx.strokeStyle = "rgba(255,255,255,0.2)";
    ctx.lineWidth = 1.5;
    const gridLines: [number, number, number, number][] = [
      [0, 140, 1440, 80],
      [0, 290, 1440, 230],
      [0, 440, 1440, 390],
      [0, 590, 1440, 550],
      [0, 740, 1440, 710],
      [180, 0, 120, 900],
      [360, 0, 310, 900],
      [540, 0, 500, 900],
      [720, 0, 695, 900],
      [900, 0, 890, 900],
      [1080, 0, 1085, 900],
      [1260, 0, 1285, 900],
    ];
    for (const [x1, y1, x2, y2] of gridLines) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();

    /* 3 ─ PSD shards + star dots (placed like the hero) */
    if (shardLeft) {
      ctx.save();
      ctx.translate(600, 62);
      ctx.rotate((12 * Math.PI) / 180);
      ctx.globalAlpha = 0.95;
      drawImageW(ctx, shardLeft, 0, 0, 132);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = 0.9;
      drawImageW(ctx, shardLeft, -22, 1010, 96);
      ctx.restore();
    }
    if (shardRight) {
      ctx.save();
      ctx.globalAlpha = 0.95;
      drawImageW(ctx, shardRight, FRAME_W - 168, 1086, 150);
      ctx.restore();
    }
    ctx.fillStyle = "#ffffff";
    for (const [dx, dy, dr] of [
      [44, 104, 6],
      [1034, 158, 5],
      [846, 1196, 5],
    ]) {
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fill();
    }

    /* 4 ─ Top bar: navbar "Gamathon 4.0" pill, top-left */
    {
      ctx.font = `italic 800 24px ${sans}`;
      const label = "Gamathon";
      const labelW = ctx.measureText(label).width;
      ctx.font = `800 15px ${mono}`;
      const chipW = ctx.measureText("4.0").width + 24;
      const pillW = 24 + labelW + 14 + chipW + 20;
      const pillH = 48;
      const px = MX;
      const py = 40;

      ctx.save();
      roundRect(ctx, px, py, pillW, pillH, pillH / 2);
      ctx.shadowColor = "rgba(255,46,136,0.45)";
      ctx.shadowBlur = 24;
      ctx.fillStyle = "#1c1255";
      ctx.fill();
      ctx.restore();
      roundRect(ctx, px, py, pillW, pillH, pillH / 2);
      ctx.strokeStyle = pillBorderGradient(px, pillW);
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.font = `italic 800 24px ${sans}`;
      ctx.fillStyle = "#ffffff";
      ctx.fillText(label, px + 24, py + 32);

      const chipX = px + 24 + labelW + 14;
      roundRect(ctx, chipX, py + 11, chipW, 26, 13);
      ctx.fillStyle = PINK;
      ctx.fill();
      ctx.font = `800 15px ${mono}`;
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.fillText("4.0", chipX + chipW / 2, py + 29.5);
      ctx.textAlign = "left";
    }

    /* 5 ─ "ACM UET NC Presents" + sunset Climate Crisis headline */
    ctx.font = `italic 600 28px ${sans}`;
    ctx.fillStyle = PEACH_SOFT;
    ctx.fillText("ACM UET NC Presents", MX, 168);

    const lines = ["I'M", "PLAYING!"];
    let size = 150;
    ctx.font = `400 ${size}px ${climate}`;
    while (
      size > 70 &&
      Math.max(...lines.map((l) => ctx.measureText(l).width)) > 800
    ) {
      size -= 4;
      ctx.font = `400 ${size}px ${climate}`;
    }
    const headlineW = Math.max(...lines.map((l) => ctx.measureText(l).width));
    setSpacing(ctx, -size * 0.025);
    const lineH = size * 0.9;
    const boxTop = 186;
    const baseline = (i: number) => boxTop + lineH * (i + 0.84);

    const dropY = 8 * (size / 116);
    lines.forEach((line, i) => {
      const deg = i % 2 === 0 ? -1 : 1;
      const lineW = ctx.measureText(line).width;
      const lineTop = boxTop + lineH * i;
      const centerX = MX + lineW / 2;
      const centerY = lineTop + lineH * 0.48;
      const lineGrad = ctx.createLinearGradient(0, lineTop, 0, lineTop + lineH);
      for (const [stop, color] of GAMATHON_TITLE_GRADIENT_STOPS) {
        lineGrad.addColorStop(stop, color);
      }

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate((deg * Math.PI) / 180);
      ctx.translate(-centerX, -centerY);

      ctx.fillStyle = "rgba(21,13,66,0.85)";
      ctx.fillText(line, MX, baseline(i) + dropY);
      ctx.fillStyle = lineGrad;
      ctx.fillText(line, MX, baseline(i));
      ctx.restore();
    });

    setSpacing(ctx, 0);

    // Peeled scalloped sticker with the Pacifico "Gamathon 4.0" script
    if (sticker) {
      ctx.save();
      // Top-right corner of the headline, overlapping its last letter like the hero
      ctx.translate(Math.min(MX + headlineW - 4, FRAME_W - MX - 100), boxTop + 6);
      ctx.rotate((-8 * Math.PI) / 180);
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 12;
      drawImageW(ctx, sticker, -100, -100, 200);
      ctx.shadowColor = "transparent";
      ctx.textAlign = "center";
      ctx.font = `400 38px ${script}`;
      ctx.fillStyle = INDIGO;
      ctx.fillText("Gamathon", 0, -6);
      ctx.fillText("4.0", 0, 36);
      ctx.restore();
    }

    /* 6 ─ Photo window (tall portrait frame below "I'M PLAYING!",
     *     with black gradient scrim, nameplate, translucent "Fun Mode, All Day!" card & controller inside) */
    const ribH = 124;
    const ribY = FRAME_H - ribH;

    const photoX = MX;
    const photoY = Math.round(boxTop + lineH * 2 + 32);
    const photoW = CW;
    const photoBottom = ribY - 26; // 1200 — tall portrait frame above the bottom ribbon
    const photoH = photoBottom - photoY;
    const bw = 5;
    const outerR = 30;

    const ix = photoX + bw;
    const iy = photoY + bw;
    const iw = photoW - bw * 2;
    const ih = photoH - bw * 2;

    // Translucent "Fun Mode, All Day!" glass box — fits cleanly inside bottom-left of photo
    const padX = 32;
    const padB = 28;
    const cardX = ix + padX;
    const cardW = 548;
    const cardH = 166;
    const cardR = 20;
    const rowY = iy + ih - padB - cardH; // 1001..1167

    ctx.save();
    roundRect(ctx, photoX, photoY, photoW, photoH, outerR);
    ctx.shadowColor = "rgba(10,5,38,0.65)";
    ctx.shadowBlur = 44;
    ctx.shadowOffsetY = 20;
    ctx.fillStyle = pillBorderGradient(photoX, photoW);
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRect(ctx, ix, iy, iw, ih, outerR - bw);
    ctx.clip();

    if (photoImg) {
      const baseScale = Math.max(iw / photoImg.width, ih / photoImg.height);
      const drawScale = baseScale * zoom;
      const dw = photoImg.width * drawScale;
      const dh = photoImg.height * drawScale;
      const maxX = Math.max(0, (dw - iw) / 2);
      const maxY = Math.max(0, (dh - ih) / 2);
      const cx = ix + iw / 2 + (offsetX / 100) * maxX;
      const cy = iy + ih / 2 + (offsetY / 100) * maxY;
      ctx.drawImage(photoImg, cx - dw / 2, cy - dh / 2, dw, dh);
    } else {
      const ph = ctx.createLinearGradient(ix, iy, ix, iy + ih);
      ph.addColorStop(0, "#2d207f");
      ph.addColorStop(1, "#1a114d");
      ctx.fillStyle = ph;
      ctx.fillRect(ix, iy, iw, ih);

      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.beginPath();
      ctx.arc(ix + iw / 2, iy + ih * 0.24, 82, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ix + iw / 2, iy + ih * 0.62, 190, Math.PI, 0);
      ctx.fill();

      ctx.textAlign = "center";
      ctx.font = `800 30px ${sans}`;
      ctx.fillStyle = PEACH_SOFT;
      ctx.fillText("YOUR PHOTO GOES HERE", ix + iw / 2, iy + ih * 0.38);
      ctx.font = `500 21px ${sans}`;
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.fillText("Upload a selfie or squad shot below", ix + iw / 2, iy + ih * 0.435);
      ctx.textAlign = "left";
    }

    // Theme-tinted obsidian-indigo black gradient scrim so every overlay stays sharp & readable
    const vigTop = rowY - 260;
    const vig = ctx.createLinearGradient(0, vigTop, 0, iy + ih);
    vig.addColorStop(0, "rgba(14,7,38,0)");
    vig.addColorStop(0.28, "rgba(18,9,48,0.36)");
    vig.addColorStop(0.58, "rgba(16,7,42,0.78)");
    vig.addColorStop(0.84, "rgba(10,4,28,0.93)");
    vig.addColorStop(1, "rgba(7,3,20,0.97)");
    ctx.fillStyle = vig;
    ctx.fillRect(ix, vigTop, iw, iy + ih - vigTop);

    // Nameplate cleanly positioned above the translucent "Fun Mode, All Day!" box
    const nameBase = rowY - 26;
    const nameMaxW = Math.min(iw - 64, 580);
    const bracketTitle = attendee.trackLabel
      ? `${attendee.eventName} · ${attendee.trackLabel}`
      : attendee.eventName;

    ctx.font = `800 17px ${sans}`;
    setSpacing(ctx, 0.8);
    const pillLabel = `PLAYING ${bracketTitle.toUpperCase()}`;
    const pillW2 = Math.min(iw - 64, ctx.measureText(pillLabel).width + 36);
    roundRect(ctx, cardX, nameBase - 106, pillW2, 34, 17);
    ctx.fillStyle = PINK;
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(fitText(ctx, pillLabel, pillW2 - 28), cardX + 18, nameBase - 83);
    setSpacing(ctx, 0);

    ctx.save();
    ctx.shadowColor = "rgba(7,3,20,0.8)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 3;
    ctx.font = `800 46px ${sans}`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(fitText(ctx, attendee.fullName, nameMaxW), cardX, nameBase - 32);

    const metaLine = [
      attendee.teamName ? `Team ${attendee.teamName}` : null,
      attendee.university,
    ]
      .filter(Boolean)
      .join("  ·  ");
    ctx.font = `600 18px ${mono}`;
    ctx.fillStyle = PEACH_SOFT;
    ctx.fillText(fitText(ctx, metaLine, nameMaxW), cardX, nameBase);
    ctx.restore();

    /* 7 ─ Translucent "Fun Mode, All Day!" glass box fitted inside the photo */
    ctx.save();
    roundRect(ctx, cardX, rowY, cardW, cardH, cardR);
    ctx.fillStyle = "rgba(10, 5, 30, 0.46)";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(255, 194, 169, 0.28)";
    ctx.stroke();

    // Subtle sunset accent bar on the left inside the glass card
    roundRect(ctx, cardX + 10, rowY + 18, 4, cardH - 36, 2);
    const barGrad = ctx.createLinearGradient(0, rowY + 18, 0, rowY + cardH - 18);
    barGrad.addColorStop(0, PEACH);
    barGrad.addColorStop(0.5, PINK);
    barGrad.addColorStop(1, VIOLET);
    ctx.fillStyle = barGrad;
    ctx.fill();
    ctx.restore();

    const cx0 = cardX + 30;
    const textMaxW = cardW - 52;
    ctx.font = `800 13px ${mono}`;
    setSpacing(ctx, 1.1);
    ctx.fillStyle = SALMON;
    ctx.fillText("SEE YOU AT THE ARENA", cx0, rowY + 34);
    setSpacing(ctx, 0);

    ctx.font = `800 34px ${sans}`;
    ctx.fillStyle = "#ffffff";
    const fun = "Fun Mode, ";
    ctx.fillText(fun, cx0, rowY + 76);
    const funW = ctx.measureText(fun).width;
    ctx.font = `italic 600 34px ${sans}`;
    ctx.fillStyle = PEACH_SOFT;
    ctx.fillText("All Day!", cx0 + funW, rowY + 76);

    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(cx0, rowY + 96, textMaxW, 1);

    ctx.font = `700 14px ${mono}`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(
      fitText(ctx, eventInfo.dateLabel.toUpperCase(), textMaxW),
      cx0,
      rowY + 122
    );
    ctx.font = `500 14.5px ${sans}`;
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.fillText(fitText(ctx, eventInfo.venue, textMaxW), cx0, rowY + 146);

    // Subtle rim glow + balanced controller tucked neatly in bottom-right of photo
    if (hardware) {
      const hw = 272;
      const hh = hw * (hardware.height / hardware.width);
      const ctrlCx = ix + iw - 146;
      const ctrlCy = rowY + cardH / 2 - 4;

      const glow = ctx.createRadialGradient(ctrlCx, ctrlCy, 10, ctrlCx, ctrlCy, 155);
      glow.addColorStop(0, "rgba(255,46,136,0.24)");
      glow.addColorStop(1, "rgba(255,46,136,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(ctrlCx - 160, ctrlCy - 160, 320, 320);

      ctx.save();
      ctx.translate(ctrlCx, ctrlCy);
      ctx.rotate((-8 * Math.PI) / 180);
      ctx.shadowColor = "rgba(7,3,20,0.88)";
      ctx.shadowBlur = 30;
      ctx.shadowOffsetY = 14;
      ctx.drawImage(hardware, -hw / 2, -hh / 2, hw, hh);
      ctx.restore();
    }

    ctx.restore(); // end photo clip

    /* 8 ─ Light-gray bottom ribbon (#E9E9EE) like the hero strip */
    ctx.fillStyle = RIBBON;
    ctx.fillRect(0, ribY, FRAME_W, ribH);
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.fillRect(0, ribY, FRAME_W, 3);

    const iconCy = ribY + ribH / 2;
    let txtX = MX;
    if (logoDark) {
      const lh = 72;
      const lw = lh * (logoDark.width / logoDark.height);
      ctx.drawImage(logoDark, MX, iconCy - lh / 2, lw, lh);
      txtX = MX + lw + 28;
    }
    ctx.font = `800 20px ${sans}`;
    ctx.fillStyle = INDIGO;
    ctx.fillText("@acmuetnewcampus", txtX, iconCy - 4);
    ctx.font = `700 15px ${mono}`;
    ctx.fillStyle = PINK;
    ctx.fillText("#Gamathon4  #ACMUETNC", txtX, iconCy + 22);

    // REGISTER HERE (Climate Crisis, underlined) + URL
    ctx.font = `800 20px ${sans}`;
    const leftEnd = txtX + ctx.measureText("@acmuetnewcampus").width;
    const reg = "REGISTER HERE";
    let regSize = 46;
    ctx.font = `400 ${regSize}px ${climate}`;
    while (
      regSize > 28 &&
      FRAME_W - MX - ctx.measureText(reg).width - leftEnd < 32
    ) {
      regSize -= 2;
      ctx.font = `400 ${regSize}px ${climate}`;
    }
    const regW = ctx.measureText(reg).width;
    const regX = FRAME_W - MX - regW;
    ctx.fillStyle = INDIGO;
    ctx.fillText(reg, regX, iconCy + 8);
    ctx.fillRect(regX, iconCy + 18, regW, 4);
    ctx.font = `700 17px ${sans}`;
    ctx.textAlign = "right";
    ctx.fillText("gamathon.acmuetnc.tech", FRAME_W - MX, iconCy + 46);
    ctx.textAlign = "left";
  }, [attendee, eventInfo, photoImg, zoom, offsetX, offsetY]);

  useEffect(() => {
    if (!assetsReady) return;
    drawFrame();
  }, [assetsReady, drawFrame]);

  const handlePhotoUpload = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        setPhotoImg(img);
        setPhotoName(file.name);
        setZoom(1.05);
        setOffsetX(0);
        setOffsetY(0);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleDownload = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setDownloading(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/png")
      );
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "gamathon-4-frame.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } finally {
      setDownloading(false);
    }
  };

  const datePart = eventInfo.dateLabel.split(" · ")[0];
  const shareCaption = `I'm playing ${attendee.eventName} at Gamathon 4.0 — ACM UET New Campus${datePart ? `, ${datePart}` : ""}! Drop a like — the most-liked post gets free games all day! Register your squad at https://gamathon.acmuetnc.tech #Gamathon4 #ACMUETNC @acmuetnewcampus`;

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(shareCaption);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <section aria-labelledby="verified-frame-heading" className="mt-10">
      <div className="drop-shadow-[0_28px_44px_rgba(10,5,38,0.55)]">
        <div className="gamathon-pill-border" style={{ borderRadius: 26 }}>
          <div
            className="overflow-hidden bg-[#18104a]"
            style={{ borderRadius: 24 }}
          >
            <div className="relative overflow-hidden border-b border-white/20 bg-[#2b1d7a] px-6 py-8 sm:px-10 sm:py-10">
              <NextImage
                src="/gamathon/hero-hardware.png"
                alt=""
                aria-hidden="true"
                width={900}
                height={862}
                className="pointer-events-none absolute -bottom-6 right-6 hidden h-auto w-56 drop-shadow-[0_18px_28px_rgba(12,6,48,0.6)] lg:block"
              />

              <div className="relative z-10 max-w-2xl lg:max-w-xl">
                <GamathonTitle
                  as="h2"
                  id="verified-frame-heading"
                  lines={["Get your", "framed post"]}
                  className="gamathon-climate pb-2 text-[34px] uppercase leading-[1.15] sm:text-[52px]"
                />
                <p className="mt-5 text-sm leading-relaxed text-white/85 sm:text-base">
                  Drop your picture into the official{" "}
                  <strong className="text-white">Gamathon 4.0 frame</strong> and
                  share it on{" "}
                  <strong className="text-[#FFD6B8]">LinkedIn</strong> or a{" "}
                  <strong className="text-[#FFD6B8]">
                    public Instagram account
                  </strong>
                  , tagging{" "}
                  <span className="font-mono text-[#FF8B9A]">
                    @acmuetnewcampus
                  </span>{" "}
                  &amp;{" "}
                  <span className="font-mono text-[#FF8B9A]">#Gamathon4</span>.{" "}
                  <strong className="text-[#34d399]">
                    The most-liked post gets free games all day!
                  </strong>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-8 p-6 sm:p-10 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:items-start">
              {/* Live 1080x1350 canvas preview */}
              <div className="mx-auto w-full max-w-[440px]">
                <div
                  className="gamathon-pill-border shadow-[0_0_60px_-10px_rgba(255,46,136,0.45)]"
                  style={{ borderRadius: 26 }}
                >
                  <div
                    className="overflow-hidden bg-[#120b38]"
                    style={{ borderRadius: 24 }}
                  >
                    <canvas
                      ref={canvasRef}
                      width={FRAME_W}
                      height={FRAME_H}
                      className="block h-auto w-full"
                    />
                  </div>
                </div>
                <p className="mt-3 text-center font-mono text-[11px] text-white/55">
                  1080 × 1350 PNG · Optimized for LinkedIn &amp; Instagram ·
                  Processed privately in your browser
                </p>
              </div>

              {/* Controls */}
              <div className="space-y-5">
                {/* Step 01: upload */}
                <div className="rounded-2xl border border-white/20 bg-[#24196b]/55 p-5 sm:p-6">
                  <div className="flex items-center gap-3 border-b border-white/15 pb-4">
                    <span className="gamathon-climate text-3xl leading-none text-[#FF2E88]">
                      1
                    </span>
                    <p className="text-xs font-bold text-[#FFD6B8]">
                      Upload your photo
                    </p>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) =>
                      handlePhotoUpload(e.target.files?.[0] ?? null)
                    }
                    className="sr-only"
                  />

                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-[#FF2E88] px-6 text-xs font-bold text-white transition-colors hover:bg-[#ff4997]"
                    >
                      {photoImg ? (
                        <>
                          <Camera className="h-4 w-4" aria-hidden="true" />
                          Change Photo
                        </>
                      ) : (
                        <>
                          <Upload className="h-4 w-4" aria-hidden="true" />
                          Upload Your Photo
                        </>
                      )}
                    </button>

                    {photoName && (
                      <span className="max-w-[240px] truncate font-mono text-xs text-[#34d399]">
                        {photoName}
                      </span>
                    )}
                  </div>

                  {photoImg && (
                    <div className="mt-5 space-y-3 border-t border-white/10 pt-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white/80">
                          Adjust Crop &amp; Position
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setZoom(1.05);
                            setOffsetX(0);
                            setOffsetY(0);
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#FFC2A9] transition-colors hover:text-white"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          Reset
                        </button>
                      </div>

                      <label className="block rounded-xl border border-white/15 bg-[#24196b]/85 px-3.5 py-3">
                        <span className="flex justify-between font-mono text-[11px] text-white/70">
                          <span>Zoom</span>
                          <span>{Math.round(zoom * 100)}%</span>
                        </span>
                        <input
                          type="range"
                          min="1"
                          max="2.4"
                          step="0.02"
                          value={zoom}
                          onChange={(e) => setZoom(Number(e.target.value))}
                          className="mt-1.5 w-full accent-[#FF2E88]"
                        />
                      </label>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="block rounded-xl border border-white/15 bg-[#24196b]/85 px-3.5 py-3">
                          <span className="flex justify-between font-mono text-[11px] text-white/70">
                            <span>Left / Right</span>
                            <span>{offsetX}%</span>
                          </span>
                          <input
                            type="range"
                            min="-100"
                            max="100"
                            step="1"
                            value={offsetX}
                            onChange={(e) => setOffsetX(Number(e.target.value))}
                            className="mt-1.5 w-full accent-[#FF2E88]"
                          />
                        </label>

                        <label className="block rounded-xl border border-white/15 bg-[#24196b]/85 px-3.5 py-3">
                          <span className="flex justify-between font-mono text-[11px] text-white/70">
                            <span>Up / Down</span>
                            <span>{offsetY}%</span>
                          </span>
                          <input
                            type="range"
                            min="-100"
                            max="100"
                            step="1"
                            value={offsetY}
                            onChange={(e) => setOffsetY(Number(e.target.value))}
                            className="mt-1.5 w-full accent-[#FF2E88]"
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </div>

                {/* Step 02: download & post */}
                <div className="rounded-2xl border border-white/20 bg-[#24196b]/55 p-5 sm:p-6">
                  <div className="flex items-center gap-3 border-b border-white/15 pb-4">
                    <span className="gamathon-climate text-3xl leading-none text-[#FF2E88]">
                      2
                    </span>
                    <p className="text-xs font-bold text-[#FFD6B8]">
                      Download &amp; post
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => void handleDownload()}
                      disabled={downloading || !photoImg}
                      className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-[#FFD6B8] px-6 text-xs font-extrabold text-[#24196b] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-[#FFD6B8]"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      {downloading ? "Exporting..." : "Download Framed PNG"}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyCaption()}
                      className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border-2 border-white/35 px-5 text-xs font-bold text-white transition-colors hover:border-[#FF2E88] hover:text-[#FFC2A9]"
                    >
                      {copiedCaption ? (
                        <>
                          <Check
                            className="h-4 w-4 text-[#34d399]"
                            aria-hidden="true"
                          />
                          Caption Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" aria-hidden="true" />
                          Copy LinkedIn / IG Caption
                        </>
                      )}
                    </button>
                  </div>

                  {!photoImg && (
                    <p className="mt-3 text-xs text-white/60">
                      Upload your photo in step 1 to enable the HD download
                      button.
                    </p>
                  )}

                  <div className="mt-5 rounded-xl border border-white/10 bg-[#120b38]/80 p-4 text-xs leading-relaxed text-white/75">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#FF8B9A]">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      How to post
                    </p>
                    <ol className="list-decimal space-y-1 pl-4">
                      <li>Upload your photo, then download the framed PNG.</li>
                      <li>
                        Post it on{" "}
                        <strong className="text-white">LinkedIn</strong> or a{" "}
                        <strong className="text-white">
                          public Instagram account
                        </strong>{" "}
                        and paste the copied caption.
                      </li>
                      <li>
                        Tag{" "}
                        <span className="font-mono text-[#FFC2A9]">
                          @acmuetnewcampus
                        </span>{" "}
                        and include{" "}
                        <span className="font-mono text-[#FFC2A9]">
                          #Gamathon4
                        </span>{" "}
                        — the post with the{" "}
                        <strong className="text-[#34d399]">
                          most likes gets free games all day!
                        </strong>
                      </li>
                    </ol>
                  </div>
                </div>
              </div>
            </div>

            {/* Light-gray ribbon, matching the hub hero strip */}
            <div className="flex flex-col gap-2 border-t border-white/40 bg-[#edebf4] px-6 py-4 text-[#24196b] sm:flex-row sm:items-center sm:justify-between sm:px-10">
              <p className="text-xs font-bold">
                <span className="text-[#FF2E88]">@acmuetnewcampus</span>
                <span className="text-[#24196b]/70">
                  {" "}
                  · #Gamathon4 · #ACMUETNC
                </span>
              </p>
              <p className="text-base font-extrabold">
                Party Hard,{" "}
                <span className="font-semibold italic text-[#24196b]/80">
                  Game Harder!
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
