"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Printer,
  RotateCcw,
  Send,
} from "lucide-react";
import { AcmLogo } from "@/components/acm-logo";
import { CHAPTER_CONTACT_EMAIL } from "@/data/contact";
import {
  hierarchyData as defaultHierarchyData,
  type HierarchyPosition,
} from "@/data/hierarchy";
import { buildPositionsById } from "@/lib/hierarchy-config-types";
import { OchiButton, OchiFilterPill } from "./rounded-button";
import { OchiDeskCard } from "./desk-card";

type WingChoice = "tech" | "non-tech" | "media" | "pr";

const WING_CHOICES: {
  id: WingChoice;
  title: string;
  summary: string;
}[] = [
  {
    id: "tech",
    title: "Tech Wing",
    summary: "Robotics, Applied AI, Hackathons, Git labs & Engineering talks",
  },
  {
    id: "non-tech",
    title: "Non-Tech Wing",
    summary: "Event operations, Gamathon arena logistics, décor & hospitality",
  },
  {
    id: "media",
    title: "Creative Media & Design",
    summary: "Photography, motion design, branding posters & photography reels",
  },
  {
    id: "pr",
    title: "PR & Sponsorship",
    summary: "Industry outreach, inter-university liaison & partner decks",
  },
];

interface IssuedApplication {
  memberCode: string;
  wingLabel: string;
  fullName: string;
  email: string;
  rollNumber: string;
  department: string;
  semester: string;
}

export function OchiJoinForm({
  positions = defaultHierarchyData.positions,
  term = defaultHierarchyData.meta.term,
}: {
  positions?: HierarchyPosition[];
  term?: string;
}) {
  const [wing, setWing] = useState<WingChoice>("tech");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [department, setDepartment] = useState("");
  const [semester, setSemester] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [motivation, setMotivation] = useState("");
  const [website, setWebsite] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [issued, setIssued] = useState<IssuedApplication | null>(null);
  const [emailSent, setEmailSent] = useState(false);
  const [copied, setCopied] = useState(false);

  const positionsMap = useMemo(() => buildPositionsById(positions), [positions]);
  const activeWing = WING_CHOICES.find((w) => w.id === wing) ?? WING_CHOICES[0];
  const routedOfficer = positionsMap["general-secretary"];

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wing,
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          rollNumber: rollNumber.trim(),
          department: department.trim(),
          semester: semester.trim(),
          portfolioUrl: portfolioUrl.trim(),
          motivation: motivation.trim(),
          website,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Please review your application fields.");
        return;
      }

      setIssued(data.application);
      setEmailSent(Boolean(data.emailDelivery?.sent));
    } catch {
      setErrorMsg("Network error submitting membership application.");
    } finally {
      setSubmitting(false);
    }
  };

  const copyCode = async () => {
    if (!issued) return;
    try {
      await navigator.clipboard.writeText(issued.memberCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const resetForm = () => {
    setIssued(null);
    setEmailSent(false);
    setFullName("");
    setEmail("");
    setPhone("");
    setRollNumber("");
    setDepartment("");
    setSemester("");
    setPortfolioUrl("");
    setMotivation("");
    setWebsite("");
    setErrorMsg(null);
  };

  if (issued) {
    return (
      <section className="w-full ochi-px py-14">
        <div className="rounded-[16px] border border-[rgba(241,241,241,0.22)] bg-[#181818] p-6 sm:p-10 flex flex-col lg:flex-row items-start justify-between gap-8">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#34d399]/40 bg-[#10b981]/15 px-3.5 py-1 text-xs font-semibold text-[#34d399]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {emailSent
                  ? `Emailed to ${CHAPTER_CONTACT_EMAIL}`
                  : `Logged for ${CHAPTER_CONTACT_EMAIL}`}
              </span>
            </div>

            <h2 className="mt-4 font-founders uppercase text-4xl sm:text-5xl text-[#F1F1F1] leading-none">
              Application Logged ·{" "}
              <span className="font-mono text-[#FF6B1A] tabular-data">
                {issued.memberCode}
              </span>
            </h2>
            <p className="mt-4 ochi-paragraph text-[#A3A3A3] leading-relaxed">
              Your application to join{" "}
              <strong className="text-[#F1F1F1]">{issued.wingLabel}</strong>{" "}
              has been routed to the General Secretary desk (
              <span className="text-[#F1F1F1]">{CHAPTER_CONTACT_EMAIL}</span>).
              Keep your membership code for follow-up.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <OchiButton
                onClick={copyCode}
                title={copied ? "Code Copied" : "Copy Membership Code"}
                variant="orange"
                icon={
                  copied ? (
                    <Check size={15} aria-hidden="true" />
                  ) : (
                    <Copy size={15} aria-hidden="true" />
                  )
                }
              />
              <OchiButton
                onClick={() => window.print()}
                title="Print Pass"
                variant="outline"
                icon={<Printer size={15} aria-hidden="true" />}
              />
              <OchiButton
                onClick={resetForm}
                title="Submit Another"
                variant="outline"
                icon={<RotateCcw size={15} aria-hidden="true" />}
              />
            </div>
          </div>

          <div className="w-full max-w-sm rounded-[14px] border border-white/15 bg-[#111111] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <AcmLogo variant="color-light-text" className="h-9 w-auto" />
              <span className="font-mono text-xs font-bold text-[#FF6B1A] tabular-data">
                {issued.memberCode}
              </span>
            </div>
            <dl className="space-y-2.5 text-xs">
              <div>
                <dt className="text-[#787878]">Applicant</dt>
                <dd className="font-semibold text-[#F1F1F1] mt-0.5">
                  {issued.fullName}
                </dd>
              </div>
              <div>
                <dt className="text-[#787878]">Wing Preference</dt>
                <dd className="font-semibold text-[#F1F1F1] mt-0.5">
                  {issued.wingLabel}
                </dd>
              </div>
              <div>
                <dt className="text-[#787878]">Roll No &amp; Dept</dt>
                <dd className="font-mono text-[#F1F1F1] mt-0.5">
                  {issued.rollNumber} · {issued.department} ({issued.semester})
                </dd>
              </div>
              <div>
                <dt className="text-[#787878]">Email</dt>
                <dd className="font-semibold text-[#F1F1F1] mt-0.5 break-all">
                  {issued.email}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="w-full ochi-px py-8 md:py-14">
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-10 items-start">
        <form onSubmit={handleSubmit} noValidate className="space-y-8">
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="join-website">Website</label>
            <input
              id="join-website"
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>
          <fieldset>
            <legend className="text-xs font-medium uppercase tracking-widest text-[#A3A3A3] mb-3">
              Select Chapter Wing
            </legend>
            <div className="flex flex-wrap gap-2">
              {WING_CHOICES.map((choice) => (
                <OchiFilterPill
                  key={choice.id}
                  label={choice.title}
                  active={choice.id === wing}
                  onClick={() => setWing(choice.id)}
                />
              ))}
            </div>
            <p className="mt-4 text-xs sm:text-sm text-[#A3A3A3] leading-relaxed max-w-2xl">
              {activeWing.summary}
            </p>
          </fieldset>

          <div className="space-y-6">
            <div className="flex flex-col md:flex-row gap-6">
              <div className="flex flex-col sm:flex-row sm:items-end gap-3 md:w-1/2">
                <label
                  htmlFor="join-name"
                  className="ochi-subheading text-[#F1F1F1] shrink-0"
                >
                  Hi! My name is
                </label>
                <input
                  id="join-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your name*"
                  className="ochi-paragraph w-full font-neue text-[#F1F1F1] placeholder:text-[#787878] bg-transparent border-b border-[rgba(241,241,241,0.3)] focus:border-[#FF6B1A] text-left sm:text-center py-2 outline-none transition-colors"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end gap-3 md:w-1/2">
                <label
                  htmlFor="join-dept"
                  className="ochi-subheading text-[#F1F1F1] shrink-0"
                >
                  from
                </label>
                <input
                  id="join-dept"
                  type="text"
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Department*"
                  className="ochi-paragraph w-full font-neue text-[#F1F1F1] placeholder:text-[#787878] bg-transparent border-b border-[rgba(241,241,241,0.3)] focus:border-[#FF6B1A] text-left sm:text-center py-2 outline-none transition-colors"
                />
              </div>
            </div>

            <div className="flex flex-col md:flex-row gap-6">
              <div className="flex flex-col sm:flex-row sm:items-end gap-3 md:w-1/2">
                <label
                  htmlFor="join-roll"
                  className="ochi-subheading text-[#F1F1F1] shrink-0"
                >
                  Roll no.
                </label>
                <input
                  id="join-roll"
                  type="text"
                  required
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="2024-CS-XXX*"
                  className="ochi-paragraph w-full font-neue text-[#F1F1F1] placeholder:text-[#787878] bg-transparent border-b border-[rgba(241,241,241,0.3)] focus:border-[#FF6B1A] text-left sm:text-center py-2 outline-none transition-colors"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end gap-3 md:w-1/2">
                <label
                  htmlFor="join-sem"
                  className="ochi-subheading text-[#F1F1F1] shrink-0"
                >
                  semester
                </label>
                <input
                  id="join-sem"
                  type="text"
                  required
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  placeholder="e.g. 3rd*"
                  className="ochi-paragraph w-full font-neue text-[#F1F1F1] placeholder:text-[#787878] bg-transparent border-b border-[rgba(241,241,241,0.3)] focus:border-[#FF6B1A] text-left sm:text-center py-2 outline-none transition-colors"
                />
              </div>
            </div>

            <div className="flex flex-col md:flex-row gap-6">
              <div className="flex flex-col sm:flex-row sm:items-end gap-3 md:w-1/2">
                <label
                  htmlFor="join-email"
                  className="ochi-subheading text-[#F1F1F1] shrink-0"
                >
                  My email is
                </label>
                <input
                  id="join-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@uet.edu.pk*"
                  className="ochi-paragraph w-full font-neue text-[#F1F1F1] placeholder:text-[#787878] bg-transparent border-b border-[rgba(241,241,241,0.3)] focus:border-[#FF6B1A] text-left sm:text-center py-2 outline-none transition-colors"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end gap-3 md:w-1/2">
                <label
                  htmlFor="join-phone"
                  className="ochi-subheading text-[#F1F1F1] shrink-0"
                >
                  WhatsApp
                </label>
                <input
                  id="join-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="03XX-XXXXXXX*"
                  className="ochi-paragraph w-full font-neue text-[#F1F1F1] placeholder:text-[#787878] bg-transparent border-b border-[rgba(241,241,241,0.3)] focus:border-[#FF6B1A] text-left sm:text-center py-2 outline-none transition-colors"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <label
                htmlFor="join-portfolio"
                className="ochi-subheading text-[#F1F1F1] shrink-0"
              >
                Portfolio (optional)
              </label>
              <input
                id="join-portfolio"
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="https://github.com/username"
                className="ochi-paragraph w-full font-neue text-[#F1F1F1] placeholder:text-[#787878] bg-transparent border-b border-[rgba(241,241,241,0.3)] focus:border-[#FF6B1A] text-left sm:text-center py-2 outline-none transition-colors"
              />
            </div>

            <div className="pt-4">
              <label
                htmlFor="join-motivation"
                className="ochi-subheading text-[#F1F1F1] block mb-3"
              >
                Why do you want to join ACM?
              </label>
              <textarea
                id="join-motivation"
                rows={4}
                required
                value={motivation}
                onChange={(e) => setMotivation(e.target.value)}
                placeholder={`Tell us what you want to build, organize, or learn in Term ${term}…`}
                className="ochi-paragraph w-full font-neue text-[#F1F1F1] placeholder:text-[#787878] bg-transparent border-b border-[rgba(241,241,241,0.3)] focus:border-[#FF6B1A] py-2 outline-none transition-colors resize-none"
              />
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[var(--error-border)] bg-[var(--error-bg)] px-4 py-3 text-xs sm:text-sm font-medium text-[var(--error-ink)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[rgba(241,241,241,0.18)] pt-5">
            <p className="text-xs text-[#A3A3A3]">
              Applications are routed to{" "}
              <span className="text-[#F1F1F1] font-medium">
                {CHAPTER_CONTACT_EMAIL}
              </span>
              .
            </p>
            <OchiButton
              type="submit"
              disabled={submitting}
              title={submitting ? "Submitting Application..." : "Submit Application"}
              variant="orange"
              icon={
                submitting ? (
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Send size={15} aria-hidden="true" />
                )
              }
            />
          </div>
        </form>

        <OchiDeskCard
          ariaLabel="Membership routing desk"
          label="Membership desk"
          title={activeWing.title}
          summary={`${activeWing.summary}. Your application is reviewed by the chapter leadership and routed through the General Secretary desk.`}
          officer={routedOfficer}
          email={CHAPTER_CONTACT_EMAIL}
          note={`Term ${term} recruitment. Shortlisted applicants are contacted by the chapter desk.`}
        />
      </div>
    </section>
  );
}
