"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { LinkHover } from "./animations";
import { useOchiParallax } from "./parallax";
import { RoundButton } from "./rounded-button";
import { hierarchyData } from "@/data/hierarchy";

export function OchiHomeAbout({
  term = hierarchyData.meta.term,
  totalPositions = hierarchyData.meta.totalPositions,
  instagramUrl = hierarchyData.meta.instagram,
}: {
  term?: string;
  totalPositions?: number;
  instagramUrl?: string;
} = {}) {
  const [hovered, setHovered] = useState(false);
  const photoWrapRef = useRef<HTMLDivElement>(null);
  const { y: photoParallaxY } = useOchiParallax(photoWrapRef, ["-8%", "8%"]);
  const expectLinks = [
    { title: "Instagram", href: instagramUrl, external: true },
    { title: "Gamathon 4.0", href: "/gamathon", external: false },
    { title: "All Events", href: "/events", external: false },
    { title: "Join Society", href: "/join", external: false },
  ];

  return (
    <section className="w-full bg-[#FF6B1A] text-[#111111] ochi-py rounded-t-[20px] z-20 relative -mt-5">
      <div className="ochi-px max-w-[1340px]">
        <h2 className="ochi-subheading font-medium font-neue text-[#111111]">
          ACM UET New Campus is a student computing chapter for ambitious
          engineers who come together to{" "}
          <Link href="/gamathon" className="link-flash text-[#111111]">
            compete in Gamathon,
          </Link>{" "}
          ship real code,{" "}
          <Link
            href="/events"
            className="link-flash text-[#111111]"
          >
            build in Hackathons,
          </Link>{" "}
          and{" "}
          <Link href="/join" className="link-flash text-[#111111]">
            join our tech wings.
          </Link>
        </h2>
      </div>

      {/* 3-Column Hairline Expectations Band */}
      <div className="w-full border-y border-[#111111]/25 my-12 py-8 md:py-12">
        <div className="ochi-px w-full flex flex-col lg:flex-row gap-8 justify-between">
          <div className="lg:w-1/2">
            <h3 className="ochi-paragraph font-medium text-[#111111] font-neue">
              What you can expect:
            </h3>
          </div>

          <div className="lg:w-1/2 flex flex-col sm:flex-row gap-8 lg:items-end">
            <div className="sm:w-[62%] space-y-6">
              <p className="ochi-paragraph font-normal font-neue text-[#111111] leading-relaxed">
                Across Term {term}, {totalPositions} student office-holders spanning
                Executive, Tech, and Non-Tech wings run dedicated registration
                portals for Gamathon 4.0, Spring Hackathon, Octoberfest
                open-source sprints, and hands-on engineering workshops.
              </p>
              <p className="ochi-paragraph font-normal font-neue text-[#111111] leading-relaxed">
                Paid events verify directly with a payment QR and receipt
                screenshot upload, issuing an instant pass at UET New Campus.
              </p>
            </div>

            <div className="sm:w-[38%] flex flex-col justify-end">
              <p className="ochi-paragraph font-medium font-neue text-[#111111] pb-3">
                S:
              </p>
              <div className="flex flex-col gap-1.5">
                {expectLinks.map((item) => (
                  <LinkHover
                    key={item.title}
                    href={item.href}
                    title={item.title}
                    external={item.external}
                    className="ochi-paragraph font-medium text-[#111111]"
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Our Chapter + Scaling Photo */}
      <div className="w-full flex flex-col lg:flex-row justify-between ochi-px gap-8 items-start">
        <div className="flex flex-col gap-6">
          <h3 className="ochi-subheading font-medium font-neue text-[#111111]">
            Our chapter:
          </h3>
          <div
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            className="w-fit"
          >
            <RoundButton href="/hierarchy" title="read more" variant="dark" />
          </div>
        </div>

        <div ref={photoWrapRef} className="w-full lg:w-1/2">
          <div
            className={`relative w-full aspect-[16/10] rounded-[15px] overflow-hidden transition-transform duration-1000 ease-[cubic-bezier(0.215,0.61,0.355,1)] ${
              hovered ? "scale-[0.96]" : "scale-100"
            }`}
          >
            <motion.div
              style={{ y: photoParallaxY }}
              className="absolute inset-x-0 -top-[10%] h-[120%] will-change-transform"
            >
              <Image
                src="/gallery/Recruitment_05.jpg"
                alt="ACM UET New Campus Department of Computer Science chapter gathering"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className={`object-cover object-center transition-transform duration-[1500ms] ease-[cubic-bezier(0.215,0.61,0.355,1)] ${
                  hovered ? "scale-[1.09]" : "scale-100"
                }`}
              />
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
