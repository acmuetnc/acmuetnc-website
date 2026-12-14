"use client";

import Image from "next/image";
import { SIDE, type Side } from "./vs-fx";
import { getMonogram } from "./types";

/** Angular "ultimate team" style player card. Only shows real match data. */
export function PlayerCard({
  side,
  name,
  photoUrl,
  seed,
  gameName,
  gameImage,
  className = "",
}: {
  side: Side;
  name: string;
  photoUrl: string | null;
  seed?: string;
  gameName: string;
  gameImage: string;
  className?: string;
}) {
  const c = SIDE[side];
  return (
    <div className={`relative aspect-[3/4] ${className}`}>
      <div
        className="gm-fx-shield absolute inset-0"
        style={{
          background: `linear-gradient(160deg, ${c.soft}, ${c.main} 38%, ${c.deep} 100%)`,
        }}
      />
      <div
        className="gm-fx-shield absolute inset-[6px] overflow-hidden"
        style={{
          background: `linear-gradient(165deg, ${c.deep} 0%, #150d47 58%, #0a0624 100%)`,
        }}
      >
        <Image
          src={gameImage}
          alt=""
          fill
          sizes="30vw"
          className="object-cover opacity-40 mix-blend-luminosity"
        />
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(180deg, ${c.main}55 0%, transparent 45%, #0a0624 88%)`,
          }}
        />
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoUrl}
            alt={name}
            className="absolute inset-0 h-full w-full object-cover object-top [mask-image:linear-gradient(black_70%,transparent)]"
          />
        ) : (
          <span
            aria-hidden="true"
            className="gamathon-climate absolute inset-x-0 top-[24%] text-center text-[13vh] leading-none text-white drop-shadow-[0_10px_0_rgba(8,4,32,0.85)]"
          >
            {getMonogram(name)}
          </span>
        )}

        {seed && (
          <span
            className="gm-condensed absolute left-[9%] top-[8%] text-[5vh] leading-none"
            style={{ color: c.soft }}
          >
            {seed}
          </span>
        )}

        <div className="absolute inset-x-[8%] bottom-[13%] text-center">
          <span
            aria-hidden="true"
            className="mx-auto mb-[1vh] block h-[3px] w-2/3"
            style={{
              background: `linear-gradient(90deg, transparent, ${c.main}, transparent)`,
            }}
          />
          <span className="gm-condensed block truncate text-[3.4vh] tracking-wide text-white">
            {gameName}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Broadcast name lockup: small first name stacked over a huge surname. The
 * surname is the biggest type on the stage, so it uses the Gamathon display
 * face; the first name stays in the condensed broadcast face.
 */
export function NameLockup({
  side,
  name,
  maxVw = 9.5,
  maxVh = 14,
  widthVw = 40,
}: {
  side: Side;
  name: string;
  maxVw?: number;
  maxVh?: number;
  widthVw?: number;
}) {
  const parts = name.split(/\s+/).filter(Boolean);
  const last = parts[parts.length - 1] ?? name;
  const first = parts.slice(0, -1).join(" ");
  // The Gamathon face runs about 0.95em per glyph, so size the surname to fit.
  const fit = widthVw / (Math.max(3, last.length) * 0.95);
  const size = `min(${maxVw}vw, ${maxVh}vh, ${fit.toFixed(2)}vw)`;

  return (
    <span className="flex max-w-full flex-col items-center text-center leading-[0.9]">
      {first && (
        <span
          className="gm-condensed max-w-full truncate px-[0.1em] tracking-[0.04em]"
          style={{ fontSize: `calc(${size} * 0.5)`, color: SIDE[side].soft }}
        >
          {first}
        </span>
      )}
      <span
        className="gm-gamathon gm-fx-name whitespace-nowrap px-[0.12em] leading-[1.05] text-white"
        style={{
          fontSize: size,
          textShadow: `0.05em 0.05em 0 ${SIDE[side].main}`,
        }}
      >
        {last}
      </span>
    </span>
  );
}
