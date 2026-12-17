import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ADMIN_SECTIONS, type AdminSection } from "@/components/admin/admin-types";

const SECTION_TITLES: Record<AdminSection, string> = {
  overview: "Overview",
  registrations: "Registrations",
  "cash-desk": "Gamathon Cash Desk",
  coupons: "Coupons",
  gamathon: "Gamathon",
  inbox: "Inbox",
  members: "Members",
  access: "Access & Roles",
};

export function generateStaticParams() {
  return ADMIN_SECTIONS.map((section) => ({ section }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  const valid = ADMIN_SECTIONS.includes(section as AdminSection)
    ? (section as AdminSection)
    : "overview";

  return {
    title: `${SECTION_TITLES[valid]} | Core Team Admin — ACM UET NC`,
    robots: {
      index: false,
      follow: false,
    },
  };
}

async function ValidateAdminSection({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!ADMIN_SECTIONS.includes(section as AdminSection)) {
    redirect("/admin/overview");
  }
  return null;
}

export default function AdminSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <ValidateAdminSection params={params} />
    </Suspense>
  );
}
