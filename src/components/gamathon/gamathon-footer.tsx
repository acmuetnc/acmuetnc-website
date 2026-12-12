import Link from "next/link";
import { AcmLogo } from "@/components/acm-logo";
import { CHAPTER_CONTACT_EMAIL } from "@/data/contact";
import { SITE_DEVELOPER } from "@/data/credits";
import { hierarchyData } from "@/data/hierarchy";

const LINKS = [
  { title: "Chapter home", href: "https://acmuetnc.tech/" },
  { title: "Pass status", href: "/gamathon/status" },
  { title: "Other events", href: "/events" },
  { title: "Contact", href: "/contact" },
  { title: "Admin", href: "/admin/overview" },
];

const CREDITS = [
  SITE_DEVELOPER.portfolio,
  SITE_DEVELOPER.github,
  SITE_DEVELOPER.linkedin,
  { label: SITE_DEVELOPER.email, href: `mailto:${SITE_DEVELOPER.email}` },
];

export function GamathonFooter() {
  return (
    <footer className="ochi-px relative z-20 -mt-5 rounded-t-[20px] bg-[#edebf4] pb-8 pt-12 text-[#24196b]">
      <p className="text-sm font-bold text-[#d81b6a]">Register online</p>
      <Link href="/gamathon" className="mt-2 block text-[6.6vw] font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
        gamathon.acmuetnc.tech
      </Link>

      <div className="mt-8 flex flex-col gap-6 border-t border-[#24196b]/20 pt-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm font-semibold">
          <AcmLogo variant="color-dark-text" className="h-10 w-auto" />
          <a href={hierarchyData.meta.instagram} target="_blank" rel="noopener noreferrer" className="link-flash">
            @acmuetnewcampus
          </a>
          <a href={`mailto:${CHAPTER_CONTACT_EMAIL}`} className="link-flash">
            {CHAPTER_CONTACT_EMAIL}
          </a>
        </div>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
          {LINKS.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="link-flash">
                {item.title}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 flex flex-col gap-2 border-t border-[#24196b]/20 pt-5 text-xs font-medium text-[#24196b]/75 md:flex-row md:items-center md:justify-between">
        <p>
          Designed &amp; built by{" "}
          <a href={SITE_DEVELOPER.portfolio.href} target="_blank" rel="noopener noreferrer" className="link-flash font-bold text-[#24196b]">
            {SITE_DEVELOPER.name}
          </a>
        </p>
        <ul className="flex flex-wrap gap-x-5 gap-y-1">
          {CREDITS.map((item) => (
            <li key={item.href} className="whitespace-nowrap">
              <a href={item.href} target={item.href.startsWith("mailto:") ? undefined : "_blank"} rel="noopener noreferrer" className="link-flash">
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
