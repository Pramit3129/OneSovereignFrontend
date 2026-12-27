"use client";

import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { approveIntake, BORROWER_URL, errorMessage, getIntake, rejectIntake } from "@/lib/api";
import {
  CASE_STATUS_LABELS,
  DECISION_LABELS,
  formatCad,
  formatCadWhole,
  formatUtcDate,
  formatUtcDateLong,
  formatYesNo,
  readableLabel,
} from "@/lib/format";
import type { ConsentEmailResult, Intake, IntakeOutcome } from "@/lib/types";

import approvedGood from "@/public/illustrations/request/approved-good.svg";
import approvedMaybe from "@/public/illustrations/request/approved-maybe.svg";
import approvedNo from "@/public/illustrations/request/approved-no.svg";
import approvedNone from "@/public/illustrations/request/approved-none.svg";
import approvedShort from "@/public/illustrations/request/approved-short.svg";
import decideGood from "@/public/illustrations/request/decide-good.svg";
import decideMaybe from "@/public/illustrations/request/decide-maybe.svg";
import decideNo from "@/public/illustrations/request/decide-no.svg";
import decideNone from "@/public/illustrations/request/decide-none.svg";
import decideShort from "@/public/illustrations/request/decide-short.svg";

import { CopyLink } from "./copy-link";
import { consentEmailOf, type ConsentEmailState, EmailBorrowerButton, formatSentWhen, timesSent } from "./email-borrower";
import { Monogram } from "./monogram";
import { Arrow } from "./motion";
import { useToast } from "./toast-provider";

// ── Reading the request ─────────────────────────────────────────────────────────────────────────

// How a value is shown: a yes/no gets a mark, money lines up its digits, free text may take two columns.
type Fact = { label: string; value: string; kind?: "bool" | "money"; wide?: boolean; href?: string; copy?: boolean };
type SectionIcon = "home" | "coins" | "wallet" | "person";
type Section = { id: string; title: string; icon: SectionIcon; facts: Fact[]; extra?: React.ReactNode; hasExtra: boolean };

const BLANK = "—";

function text(value: string | null): string {
  return value && value.trim() ? value.trim() : BLANK;
}

function toNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const amount = Number(value);
  return Number.isNaN(amount) ? null : amount;
}

// Whole dollars when there are no cents: "$10,000,000", not "$10,000,000.00".
function money(value: string | number | null | undefined): string {
  const amount = toNumber(value);
  if (amount === null) return BLANK;
  return Number.isInteger(amount) ? formatCadWhole(amount) : formatCad(amount);
}

function percent(share: number): string {
  return Math.round(share * 100) + "%";
}

// The chatbot's reason code, said the way a colleague would say it.
function reasonSentence(intake: Intake): string | null {
  const purchase = intake.transactionType === "purchase";
  switch (intake.outcomeReason) {
    case null:
    case "":
      return null;
    case "meets_guidelines":
      return purchase ? "The down payment covers what our guidelines need." : "There is enough equity in the home for our guidelines.";
    case "bc_conventional":
      return "The down payment is short for us, but a BC conventional lender may take it.";
    case "other_property_equity":
      return "The down payment is short, but equity in another property can make up the difference.";
    case "down_payment":
      return "The down payment is short of what our guidelines need.";
    case "location":
      return purchase
        ? "The property is outside the area we lend in, so a larger down payment is needed."
        : "The property is outside the area we lend in.";
    case "equity":
      return "There is not enough equity in the home yet.";
    case "no_options":
      return "Short on the down payment, with no more funds or other property to add.";
    default:
      return readableLabel(intake.outcomeReason) + ".";
  }
}

// The verdict sets the page's one colour: the suggestion pop-up, the bar, the ring and the drawings.
type Tone = "good" | "maybe" | "short" | "no" | "none";
const OUTCOME_TONE: Record<IntakeOutcome, Tone> = { specialist: "good", conventional: "maybe", shortfall: "short", declined: "no" };
const VERDICT_WORD: Record<Exclude<Tone, "none">, string> = { good: "Good fit", maybe: "Possible fit", short: "Falls short", no: "Not a fit" };

const DECIDE_ART: Record<Tone, StaticImageData> = { good: decideGood, maybe: decideMaybe, short: decideShort, no: decideNo, none: decideNone };
const APPROVED_ART: Record<Tone, StaticImageData> = {
  good: approvedGood,
  maybe: approvedMaybe,
  short: approvedShort,
  no: approvedNo,
  none: approvedNone,
};

// The route in a few words, for the tile's headline.
function routeTitle(intake: Intake): string {
  switch (intake.outcome) {
    case "specialist":
      return "Mortgage specialist";
    case "conventional":
      return "Conventional lender";
    case "shortfall":
      return intake.transactionType === "refinance" ? "Short on equity" : "Short on the down payment";
    case "declined":
      return "Outside our guidelines";
    default:
      return "No suggestion yet";
  }
}

// How the property's value splits: what the borrower brings, and what would be borrowed.
type Segment = { key: string; label: string; amount: number; kind: "own" | "extra" | "loan" };
type Breakdown = { value: number; segments: Segment[]; loanToValue: number; loanLabel: string };

function breakdownOf(intake: Intake): Breakdown | null {
  const value = toNumber(intake.propertyValue);
  if (!value || value <= 0) return null;
  const extra = intake.canAddFunds ? Math.max(0, toNumber(intake.additionalFunds) ?? 0) : 0;

  if (intake.transactionType === "purchase") {
    const down = toNumber(intake.downPayment);
    if (down === null) return null;
    const own = Math.min(Math.max(0, down), value);
    const added = Math.min(extra, value - own);
    const loan = Math.max(0, value - own - added);
    const segments: Segment[] = [{ key: "down", label: "Down payment", amount: own, kind: "own" }];
    if (added > 0) segments.push({ key: "extra", label: "Funds they can add", amount: added, kind: "extra" });
    segments.push({ key: "loan", label: "Mortgage needed", amount: loan, kind: "loan" });
    return { value, segments, loanToValue: loan / value, loanLabel: "Loan to value" };
  }

  if (intake.transactionType === "refinance") {
    const balances = (intake.mortgages ?? []).map((mortgage) => mortgage.balance).filter((balance): balance is number => balance !== null);
    if (balances.length === 0) return null;
    const owing = Math.min(value, balances.reduce((sum, balance) => sum + balance, 0));
    const added = Math.min(extra, owing);
    const segments: Segment[] = [{ key: "equity", label: "Equity", amount: value - owing, kind: "own" }];
    if (added > 0) segments.push({ key: "extra", label: "Funds they can add", amount: added, kind: "extra" });
    segments.push({ key: "owing", label: "Still owing", amount: owing - added, kind: "loan" });
    return { value, segments, loanToValue: owing / value, loanLabel: "Owing to value" };
  }
  return null;
}

// The answers, grouped the way a broker reads a file. Empty answers are left out; so is a section
// with nothing in it. The borrower's own sentences are shown as chat bubbles instead.
function buildSections(intake: Intake): Section[] {
  const mortgages = intake.mortgages ?? [];
  const otherProperties = intake.otherProperties ?? [];
  const purchase = intake.transactionType === "purchase";
  const refinance = intake.transactionType === "refinance";
  const phone = text(intake.phone);
  const email = text(intake.email);
  // Only worth showing when it is not the address they sign in with.
  const { notificationEmail, email: loginEmail } = intake.borrower;
  const updatesEmail = notificationEmail !== loginEmail ? text(notificationEmail) : BLANK;

  const sections: Section[] = [
    {
      id: "property",
      title: "Property",
      icon: "home",
      hasExtra: false,
      facts: [
        { label: "Type", value: readableLabel(intake.propertyType) },
        { label: "Location", value: [intake.propertyCity, intake.propertyProvince].filter(Boolean).join(", ") || BLANK },
        { label: "Value", value: money(intake.propertyValue), kind: "money" },
        { label: "Valued by", value: readableLabel(intake.valuationSource) },
      ],
    },
    {
      id: "deal",
      title: purchase ? "Purchase" : refinance ? "Refinance" : "The deal",
      icon: "coins",
      hasExtra: mortgages.length > 0,
      facts: [
        { label: "Down payment", value: money(intake.downPayment), kind: "money" },
        { label: "Purchase contract", value: formatYesNo(intake.hasPurchaseContract), kind: "bool" },
        { label: "Subject removal", value: intake.subjectRemovalDate ? formatUtcDate(intake.subjectRemovalDate) : BLANK },
        { label: "Looking for", value: text(intake.lookingDuration), wide: true },
        { label: "Reason", value: text(intake.refinanceReason), wide: true },
        { label: "Payments up to date", value: formatYesNo(intake.paymentsUpToDate), kind: "bool" },
        { label: "Spoke to a bank or broker", value: formatYesNo(intake.spokeToBankOrBroker), kind: "bool" },
      ],
      extra: <MortgageList mortgages={mortgages} />,
    },
    {
      id: "funds",
      title: "Funds and other property",
      icon: "wallet",
      hasExtra: otherProperties.length > 0,
      facts: [
        { label: "Can add funds", value: formatYesNo(intake.canAddFunds), kind: "bool" },
        { label: "Amount", value: money(intake.additionalFunds), kind: "money" },
        { label: "From", value: text(intake.additionalFundsSource), wide: true },
        { label: "Owns other property", value: formatYesNo(intake.hasOtherProperties), kind: "bool" },
      ],
      extra: <OtherPropertyList properties={otherProperties} />,
    },
    {
      id: "contact",
      title: "Contact",
      icon: "person",
      hasExtra: false,
      facts: [
        { label: "Full name", value: text(intake.fullName) },
        { label: "Phone", value: phone, href: "tel:" + phone, copy: true },
        { label: "Email", value: email, href: "mailto:" + email, copy: true, wide: true },
        { label: "Notification email", value: updatesEmail, href: "mailto:" + updatesEmail, copy: true, wide: true },
        { label: "Heard about us", value: readableLabel(intake.referralSource) },
      ],
    },
  ];

  return sections
    .map((section) => ({ ...section, facts: section.facts.filter((fact) => fact.value !== BLANK) }))
    .filter((section) => section.facts.length > 0 || section.hasExtra);
}

// ── The page ───────────────────────────────────────────────────────────────────────────────────

export function RequestDetail() {
  const params = useParams<{ intakeId: string }>();
  const intakeId = params.intakeId;
  const toast = useToast();

  const [intake, setIntake] = useState<Intake | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Which button is waiting for its confirm click.
  const [confirming, setConfirming] = useState<"approve" | "reject" | null>(null);
  const [saving, setSaving] = useState(false);
  const [applied, setApplied] = useState<string[] | null>(null);
  // The suggestion pops up on arrival; once dismissed it stays a small pill you can reopen.
  const [suggestionOpen, setSuggestionOpen] = useState(true);

  // The server saves each send on the intake, so keep the copy here in step with it.
  function recordSent(result: ConsentEmailResult) {
    setIntake((current) =>
      current && {
        ...current,
        consentEmailedAt: result.sentAt,
        consentEmailedTo: result.sentTo,
        consentEmailCount: result.sentCount,
      },
    );
  }

  useEffect(() => {
    let cancelled = false;
    getIntake(intakeId)
      .then((row) => {
        if (!cancelled) setIntake(row);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(errorMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [intakeId]);

  async function handleApprove() {
    if (saving) return;
    setSaving(true);
    try {
      const result = await approveIntake(intakeId);
      setIntake(result.intake);
      setApplied(result.applied);
      if (result.emailError) {
        // Some reasons come from the email service without a full stop.
        const reason = result.emailError.endsWith(".") ? result.emailError : result.emailError + ".";
        toast.showError("Case created, but the borrower got no email. " + reason + " Use the Email button.");
      } else {
        toast.showSuccess("Approved. Case created and the consent link emailed to " + result.intake.consentEmailedTo + ".");
      }
    } catch (error) {
      toast.showError(errorMessage(error));
    }
    setConfirming(null);
    setSaving(false);
  }

  async function handleReject() {
    if (saving) return;
    setSaving(true);
    try {
      const result = await rejectIntake(intakeId);
      setIntake(result);
      toast.showSuccess("Request rejected.");
    } catch (error) {
      toast.showError(errorMessage(error));
    }
    setConfirming(null);
    setSaving(false);
  }

  if (loadError) {
    return (
      <div className="flex flex-col gap-5">
        <BackLink />
        <p className="card flex items-center gap-3 px-4 py-3 text-sm text-[#b3261e]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#b3261e]" aria-hidden="true" />
          {loadError}
        </p>
      </div>
    );
  }
  if (!intake) return <RequestSkeleton />;

  const borrower = intake.borrower;
  const borrowerName = [borrower.firstName, borrower.lastName].filter(Boolean).join(" ") || intake.fullName || borrower.username;
  const firstName = borrowerName.split(" ")[0];
  const place = [intake.propertyCity, intake.propertyProvince].filter(Boolean).join(", ");
  const tone: Tone = intake.outcome ? OUTCOME_TONE[intake.outcome] : "none";
  const consentEmail = consentEmailOf(intake);
  const breakdown = breakdownOf(intake);
  const sections = buildSections(intake);
  const email = borrower.notificationEmail || intake.email;
  const phone = borrower.phone || intake.phone;
  const words = [text(intake.situation), text(intake.bankFeedback)].filter((line) => line !== BLANK);
  const notes = text(intake.notes);
  const meta = [
    intake.transactionType ? readableLabel(intake.transactionType) + (place ? " in " + place : "") : place,
    "@" + borrower.username,
    "Sent " + formatUtcDate(intake.createdAt),
  ].filter(Boolean);

  const suggestion = (where: "top" | "side") => (
    <SuggestionPopover
      intake={intake}
      tone={tone}
      open={suggestionOpen}
      onOpenChange={setSuggestionOpen}
      idSuffix={where}
      tail={where === "side"}
      className={where === "top" ? "lg:hidden" : "hidden lg:block"}
    />
  );

  return (
    <div className="request-page" data-tone={tone}>
      {/* Who, and what they want, in one glance, with the two ways to reach them. */}
      {/* Raised so the Email panel opens over the content below; the animation gives the header its own layer. */}
      <header className="rise-in relative z-20 flex flex-col gap-6">
        <BackLink />
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
          <div className="flex min-w-0 items-center gap-4 sm:gap-5">
            <Monogram name={borrowerName} size="lg" />
            <div className="min-w-0">
              <h1 className="page-title break-words">{borrowerName}</h1>
              <p className="request-meta">
                {meta.map((item) => (
                  <span key={item}>{item}</span>
                ))}
              </p>
            </div>
          </div>
          {(email || phone) && (
            <div className="flex shrink-0 gap-2">
              {/* Sent to their notification email, which may not be the one they sign in with. */}
              {borrower.notificationEmail && (
                <EmailBorrowerButton
                  intakeId={intake.intakeId}
                  firstName={firstName}
                  email={borrower.notificationEmail}
                  decision={intake.decision}
                  hasCase={intake.case !== null}
                  sent={consentEmail}
                  onSent={recordSent}
                />
              )}
              {phone && (
                <a href={"tel:" + phone} className="btn btn-secondary btn-sm gap-2" title={phone}>
                  <PhoneIcon />
                  Call
                </a>
              )}
            </div>
          )}
        </div>
      </header>

      <div className="mt-10 grid gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,1fr)_20rem] xl:gap-x-14">
        {/* What the broker reviews: the numbers, their words, then every answer. */}
        <div className="flex min-w-0 flex-col gap-12 lg:col-start-1 lg:row-start-1">
          {/* On a phone the suggestion pops up here, above the numbers; on a desktop it is beside them. */}
          <div className={"flex flex-col gap-4" + (breakdown ? "" : " lg:hidden")}>
            {suggestion("top")}
            {breakdown && <Coverage breakdown={breakdown} />}
          </div>

          {words.length > 0 && (
            <section aria-labelledby="their-words">
              <h2 id="their-words" className="request-label">
                In their words
              </h2>
              <div className="words-thread mt-4">
                <Monogram name={borrowerName} size="sm" className="self-end" />
                <div className="words-bubbles">
                  {words.map((line, index) => (
                    <p key={index} className="words-bubble" style={{ "--i": index } as React.CSSProperties}>
                      {line}
                    </p>
                  ))}
                </div>
                <p className="words-meta">
                  {firstName} to the chatbot · {formatUtcDate(intake.createdAt)}
                </p>
              </div>
            </section>
          )}

          <div className="flex flex-col gap-5">
            <h2 className="request-label -mb-1">Their answers</h2>
            {sections.map((section) => (
              <section key={section.id} aria-labelledby={"s-" + section.id} className="fields-card">
                <header className="fields-head">
                  <span className="fields-icon" aria-hidden="true">
                    <SectionGlyph icon={section.icon} />
                  </span>
                  <h3 id={"s-" + section.id} className="text-[15px] font-medium tracking-[-0.01em]">
                    {section.title}
                  </h3>
                </header>
                {section.facts.length > 0 && (
                  <dl className="fields-grid">
                    {section.facts.map((fact) => (
                      <FieldCell key={fact.label} fact={fact} />
                    ))}
                  </dl>
                )}
                {section.extra}
              </section>
            ))}

            {notes !== BLANK && (
              <aside className="request-callout mt-3" aria-label="Chatbot notes">
                <span className="request-callout-icon" aria-hidden="true">
                  <Sparkle size={14} />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-medium">Chatbot notes</p>
                  <p className="mt-1 text-[14px] leading-6 text-[var(--color-ink-2)]">{notes}</p>
                </div>
              </aside>
            )}
          </div>
        </div>

        {/* Alongside while you read: the chatbot's suggestion popping up over the decision it feeds.
            On a phone the suggestion sits at the top and the decision comes after the answers. */}
        <aside className="request-side flex flex-col gap-8 lg:col-start-2 lg:row-start-1">
          <div className="flex flex-col gap-3.5">
            {suggestion("side")}
            {intake.decision === "PENDING" ? (
              <DecisionPanel
                tone={tone}
                confirming={confirming}
                saving={saving}
                onAsk={setConfirming}
                onApprove={handleApprove}
                onReject={handleReject}
              />
            ) : (
              <DecidedPanel intake={intake} tone={tone} applied={applied} sent={consentEmail} />
            )}
          </div>
          <Timeline intake={intake} />
        </aside>
      </div>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/requests" className="back-link group w-fit">
      <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
        <path d="M10 3.5 5.5 8 10 12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Requests
    </Link>
  );
}

// A drawing from public/illustrations/request, decorative only.
function Art({ src, sizes }: { src: StaticImageData; sizes?: string }) {
  return <Image src={src} alt="" aria-hidden="true" unoptimized draggable={false} sizes={sizes} className="select-none" />;
}

// The chatbot's call, as a pop-up: a small card in the verdict colour, pointing at the decision it
// feeds. Dismissed, it folds into a pill that opens it again.
function SuggestionPopover({
  intake,
  tone,
  open,
  onOpenChange,
  idSuffix,
  tail,
  className,
}: {
  intake: Intake;
  tone: Tone;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  idSuffix: string;
  tail: boolean;
  className: string;
}) {
  const reason = reasonSentence(intake);
  const panelId = "suggestion-" + idSuffix;

  if (!open) {
    return (
      <div className={className}>
        <button type="button" className="suggest-pill" onClick={() => onOpenChange(true)} aria-expanded={false} aria-controls={panelId}>
          <Sparkle size={12} />
          Chatbot suggestion
          {tone !== "none" && <span className="suggest-pill-word">{VERDICT_WORD[tone]}</span>}
        </button>
      </div>
    );
  }

  return (
    <div className={className}>
      <section id={panelId} aria-labelledby={panelId + "-title"} className="suggest-pop" data-tail={tail || undefined}>
        <div className="flex items-center justify-between gap-3">
          <p className="suggest-eyebrow">
            <Sparkle size={12} />
            Chatbot suggestion
          </p>
          <button type="button" className="suggest-close" onClick={() => onOpenChange(false)} aria-label="Hide suggestion" aria-expanded={true} aria-controls={panelId}>
            <svg viewBox="0 0 16 16" width="11" height="11" fill="none" aria-hidden="true">
              <path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-2">
          <h2 id={panelId + "-title"} className="suggest-title">
            {routeTitle(intake)}
          </h2>
          {tone !== "none" && (
            <span className="suggest-chip">
              <VerdictGlyph tone={tone} />
              {VERDICT_WORD[tone]}
            </span>
          )}
        </div>
        <p className="suggest-reason">
          {intake.outcome
            ? (reason ?? "The chatbot matched this request to a route.")
            : "The chatbot needs the property and the money in it before it can suggest a route."}
        </p>
        <p className="suggest-foot">A suggestion from the chatbot&apos;s rules. Check the answers; the decision is yours.</p>
      </section>
    </div>
  );
}

// How the property's value is covered: one bar in the verdict colour, hatched where it is borrowed,
// and the loan-to-value as a ring. Hover a part (or its key) to bring it forward.
function Coverage({ breakdown }: { breakdown: Breakdown }) {
  const [focus, setFocus] = useState<string | null>(null);
  const shown = breakdown.segments.filter((segment) => segment.amount > 0);

  return (
    <section aria-labelledby="coverage" className="cover-card rise-in" data-focus={focus ?? undefined}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div>
          <h2 id="coverage" className="request-label">
            How the value is covered
          </h2>
          <p className="mt-1.5 text-[26px] leading-8 font-medium tracking-[-0.02em] tabular-nums">{formatCadWhole(breakdown.value)}</p>
        </div>
        <Ring share={breakdown.loanToValue} label={breakdown.loanLabel} />
      </div>

      <div className="cover-bar" role="img" aria-label={shown.map((segment) => segment.label + " " + formatCadWhole(segment.amount)).join(", ")}>
        {shown.map((segment) => (
          <span
            key={segment.key}
            className="cover-seg"
            data-kind={segment.kind}
            data-on={focus === segment.key || undefined}
            style={{ flexGrow: segment.amount }}
            onPointerEnter={() => setFocus(segment.key)}
            onPointerLeave={() => setFocus(null)}
          />
        ))}
      </div>

      <ul className="cover-keys">
        {shown.map((segment) => (
          <li
            key={segment.key}
            className="cover-key"
            data-on={focus === segment.key || undefined}
            onPointerEnter={() => setFocus(segment.key)}
            onPointerLeave={() => setFocus(null)}
          >
            <span className="flex items-center gap-2 text-[12px] text-[var(--color-muted)]">
              <span className="cover-swatch" data-kind={segment.kind} aria-hidden="true" />
              {segment.label}
            </span>
            <span className="mt-1 block text-[19px] font-medium tracking-[-0.01em] tabular-nums">{formatCadWhole(segment.amount)}</span>
            <span className="block text-[12px] text-[var(--color-muted)] tabular-nums">{percent(segment.amount / breakdown.value)} of value</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// A share as an Activity-style ring, in the verdict colour.
function Ring({ share, label }: { share: number; label: string }) {
  const radius = 22;
  const length = 2 * Math.PI * radius;
  const clamped = Math.min(1, Math.max(0, share));
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true" className="shrink-0">
        <circle cx="28" cy="28" r={radius} className="ring-track" />
        <circle
          cx="28"
          cy="28"
          r={radius}
          className="ring-fill"
          transform="rotate(-90 28 28)"
          style={{ strokeDasharray: length, strokeDashoffset: length * (1 - clamped), "--ring-length": length } as React.CSSProperties}
        />
      </svg>
      <p className="leading-tight">
        <span className="block text-[20px] font-medium tracking-[-0.01em] tabular-nums">{percent(share)}</span>
        <span className="block text-[12px] text-[var(--color-muted)]">{label}</span>
      </p>
    </div>
  );
}

// Where the request stands: collected, decided, and the case approving it made.
function Timeline({ intake }: { intake: Intake }) {
  const pending = intake.decision === "PENDING";
  const made = intake.case;
  const steps: { key: string; title: React.ReactNode; detail: React.ReactNode; state: "done" | "now" | "later" }[] = [
    { key: "sent", title: "Collected by the chatbot", detail: formatUtcDate(intake.createdAt), state: "done" },
    {
      key: "decision",
      title: pending ? "Waiting for your decision" : DECISION_LABELS[intake.decision] + " by you",
      detail: pending ? "Approve or reject it above" : formatUtcDate(intake.decidedAt),
      state: pending ? "now" : "done",
    },
    made
      ? {
          key: "case",
          title: (
            <Link href={"/cases/" + made.caseId} className="timeline-link">
              {made.caseName}
            </Link>
          ),
          detail: (
            <span className="status-pill no-dot" data-status={made.status}>
              {CASE_STATUS_LABELS[made.status]}
            </span>
          ),
          state: "done",
        }
      : {
          key: "case",
          title: intake.caseName,
          detail: pending ? "Becomes a case when you approve" : "No case was made",
          state: "later",
        },
  ];

  return (
    <section aria-labelledby="timeline" className="px-1">
      <h2 id="timeline" className="request-label">
        Where it stands
      </h2>
      <ol className="mt-4">
        {steps.map((step) => (
          <li key={step.key} className="timeline-step" data-state={step.state}>
            <span className="timeline-dot" aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate text-[14px] font-medium">{step.title}</p>
              <div className="mt-1 text-[12px] text-[var(--color-muted)]">{step.detail}</div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

// Pending: the two choices, each with a plain line on what it does, then an inline confirm.
function DecisionPanel({
  tone,
  confirming,
  saving,
  onAsk,
  onApprove,
  onReject,
}: {
  tone: Tone;
  confirming: "approve" | "reject" | null;
  saving: boolean;
  onAsk: (value: "approve" | "reject" | null) => void;
  onApprove: () => void;
  onReject: () => void;
}) {
  return (
    <section aria-labelledby="decision" className="decide-card rise-in">
      <div className="decide-art" aria-hidden="true">
        <Art src={DECIDE_ART[tone]} sizes="20rem" />
      </div>
      <div className="decide-body">
        {confirming === null && (
          <>
            <p className="request-label">Needs your decision</p>
            <h2 id="decision" className="mt-1.5 text-[19px] font-medium tracking-[-0.015em]">
              Approve this request?
            </h2>
            <p className="mt-1.5 text-[13px] leading-5 text-[var(--color-muted)]">
              Approving makes a case from these answers. Rejecting makes no case.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" onClick={() => onAsk("approve")} className="btn btn-primary w-full justify-center">
                Approve
              </button>
              <button type="button" onClick={() => onAsk("reject")} className="btn btn-secondary w-full justify-center">
                Reject
              </button>
            </div>
          </>
        )}

        {confirming === "approve" && (
          <div className="swap-in">
            <p className="request-label">Confirm</p>
            <h2 id="decision" className="mt-1.5 text-[19px] font-medium tracking-[-0.015em]">
              Approve and make the case?
            </h2>
            <p className="mt-1.5 text-[13px] leading-5 text-[var(--color-ink-2)]">A new case is made with these answers filled in, and the borrower is emailed the consent link.</p>
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" disabled={saving} onClick={onApprove} className="btn btn-primary w-full justify-center">
                {saving ? "Approving…" : "Yes, approve"}
              </button>
              <button type="button" disabled={saving} onClick={() => onAsk(null)} className="btn btn-secondary w-full justify-center">
                Cancel
              </button>
            </div>
          </div>
        )}

        {confirming === "reject" && (
          <div className="swap-in">
            <p className="request-label">Confirm</p>
            <h2 id="decision" className="mt-1.5 text-[19px] font-medium tracking-[-0.015em]">
              Reject this request?
            </h2>
            <p className="mt-1.5 text-[13px] leading-5 text-[var(--color-ink-2)]">No case is made. This cannot be undone.</p>
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" disabled={saving} onClick={onReject} className="btn btn-danger w-full justify-center">
                {saving ? "Rejecting…" : "Yes, reject"}
              </button>
              <button type="button" disabled={saving} onClick={() => onAsk(null)} className="btn btn-secondary w-full justify-center">
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

// Decided: what was chosen and when, what reached the case, and the way to it.
function DecidedPanel({
  intake,
  tone,
  applied,
  sent,
}: {
  intake: Intake;
  tone: Tone;
  applied: string[] | null;
  sent: ConsentEmailState | null;
}) {
  const approved = intake.decision === "APPROVED";
  const caseId = intake.caseId;
  return (
    <section aria-labelledby="decision" className="decide-card rise-in" data-decision={intake.decision}>
      {approved && (
        <div className="decide-art" aria-hidden="true">
          <Art src={APPROVED_ART[tone]} sizes="20rem" />
        </div>
      )}
      <div className="decide-body">
        <div className="flex items-center gap-3">
          <span className="decided-badge" aria-hidden="true">
            {approved ? (
              <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
                <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 16 16" width="12" height="12" fill="none">
                <path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
              </svg>
            )}
          </span>
          <div className="min-w-0">
            <h2 id="decision" className="text-[19px] leading-6 font-medium tracking-[-0.015em]">
              {DECISION_LABELS[intake.decision]}
            </h2>
            <p className="text-[12px] text-[var(--color-muted)]">{formatUtcDateLong(intake.decidedAt)}</p>
          </div>
        </div>

        {applied !== null && (
          <div className="mt-4 border-t border-[var(--color-frame)] pt-4">
            <p className="request-label">Added to the case</p>
            {applied.length > 0 ? (
              <ul className="mt-2 flex flex-wrap gap-1">
                {applied.map((name) => (
                  <li key={name} className="tag">
                    {name}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-[13px] text-[var(--color-muted)]">No empty case fields needed a value.</p>
            )}
          </div>
        )}

        {caseId && (
          <div className="mt-4 border-t border-[var(--color-frame)] pt-4">
            <CopyLink label="Consent link" url={BORROWER_URL + "/cases/" + caseId + "/consent"} />
            {sent ? (
              <p className="swap-in mt-2 flex items-start gap-1.5 text-[13px] leading-5 text-[var(--color-ink-2)]">
                <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true" className="mt-[3px] shrink-0">
                  <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="min-w-0 break-words">
                  {sent.count === 1 ? "Emailed to " + sent.sentTo + " " : "Emailed " + timesSent(sent.count) + " to " + sent.sentTo + ", last "}
                  {formatSentWhen(sent.sentAt)}
                </span>
              </p>
            ) : (
              <p className="mt-2 text-[13px] leading-5 text-[var(--color-muted)]">
                The borrower signs the consent first, then uploads documents. They have not been emailed this link yet: use the Email button, or copy it.
              </p>
            )}
          </div>
        )}

        {caseId ? (
          <Link href={"/cases/" + caseId} className="btn btn-primary group mt-5 w-full justify-center">
            Open case <Arrow />
          </Link>
        ) : (
          <p className="mt-3 text-[13px] leading-5 text-[var(--color-muted)]">No case was made.</p>
        )}
      </div>
    </section>
  );
}

function MortgageList({ mortgages }: { mortgages: NonNullable<Intake["mortgages"]> }) {
  if (mortgages.length === 0) return null;
  return (
    <div className="props-sub">
      <p className="props-sub-title">Mortgages on the home</p>
      <ul>
        {mortgages.map((mortgage, index) => (
          <li key={index} className="props-item">
            <span className="props-index">{mortgage.position ?? index + 1}</span>
            <span className="min-w-0 flex-1 truncate">{text(mortgage.lender)}</span>
            <span className="tabular-nums">{money(mortgage.balance)}</span>
            {mortgage.interestRate !== null && <span className="tag">{mortgage.interestRate}%</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function OtherPropertyList({ properties }: { properties: NonNullable<Intake["otherProperties"]> }) {
  if (properties.length === 0) return null;
  return (
    <div className="props-sub">
      <p className="props-sub-title">Other properties</p>
      <ul>
        {properties.map((property, index) => {
          const balances = property.mortgageBalances ?? [];
          return (
            <li key={index} className="props-item">
              <span className="props-index">{index + 1}</span>
              <span className="min-w-0 flex-1 truncate">{text(property.address)}</span>
              <span className="tabular-nums">{money(property.value)}</span>
              <span className="text-[12px] text-[var(--color-muted)] tabular-nums">
                owing {balances.length > 0 ? balances.map((balance) => money(balance)).join(" + ") : BLANK}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// One answer: the label small and grey, the value large, because the value is what gets checked.
function FieldCell({ fact }: { fact: Fact }) {
  // Free text takes two columns only when it is long enough to need them.
  const wide = fact.wide && fact.value.length > 22;
  return (
    <div className={"field" + (wide ? " is-wide" : "")}>
      <dt>{fact.label}</dt>
      <dd>
        {fact.kind === "bool" ? (
          <YesNo yes={fact.value === "Yes"} />
        ) : fact.href ? (
          <a href={fact.href} className={"field-link" + (fact.href.startsWith("tel:") ? " whitespace-nowrap" : "")}>
            {fact.value}
          </a>
        ) : (
          <span className={fact.kind === "money" ? "tabular-nums" : undefined}>{fact.value}</span>
        )}
      </dd>
      {fact.copy && <CopyButton value={fact.value} label={fact.label} />}
    </div>
  );
}

// Yes and No read at a glance: a filled tick or an empty dash, then the word.
function YesNo({ yes }: { yes: boolean }) {
  return (
    <span className="yes-no" data-yes={yes || undefined}>
      <span className="yes-no-mark" aria-hidden="true">
        {yes ? (
          <svg viewBox="0 0 16 16" width="10" height="10" fill="none">
            <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" width="10" height="10" fill="none">
            <path d="M4.5 8h7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        )}
      </span>
      {yes ? "Yes" : "No"}
    </span>
  );
}

// Copies a value, then shows a tick for a moment.
function CopyButton({ value, label }: { value: string; label: string }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.showSuccess(label + " copied.");
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.showError("Could not copy. Select the text instead.");
    }
  }

  return (
    <button type="button" onClick={copy} className="copy-btn" data-copied={copied || undefined} aria-label={"Copy " + label.toLowerCase()}>
      {copied ? (
        <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
          <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
          <rect x="5.5" y="5.5" width="8" height="8" rx="2" stroke="currentColor" strokeWidth="1.4" />
          <path d="M10.5 3.5v-.2A1.3 1.3 0 0 0 9.2 2H3.8a1.3 1.3 0 0 0-1.3 1.3v5.4A1.3 1.3 0 0 0 3.8 10H4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      )}
    </button>
  );
}

// While the request loads: the page's shape in grey, so nothing jumps when it arrives.
function RequestSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading request" className="flex flex-col gap-6">
      <div className="skeleton h-7 w-28" />
      <div className="flex items-center gap-5">
        <div className="skeleton h-14 w-14 rounded-full sm:h-16 sm:w-16" />
        <div className="flex flex-col gap-2.5">
          <div className="skeleton h-9 w-64 rounded-[10px]" />
          <div className="skeleton h-4 w-80 max-w-[60vw]" />
        </div>
      </div>
      <div className="mt-4 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-4">
          <div className="skeleton h-44 rounded-[22px]" />
          <div className="skeleton h-64 rounded-[18px]" />
        </div>
        <div className="hidden flex-col gap-3.5 lg:flex">
          <div className="skeleton h-44 rounded-[20px]" />
          <div className="skeleton h-72 rounded-[22px]" />
        </div>
      </div>
    </div>
  );
}

// ── Glyphs ─────────────────────────────────────────────────────────────────────────────────────

function Sparkle({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} fill="none" aria-hidden="true">
      <path d="M8 2.5c.4 2.6 1.4 3.6 4 4-2.6.4-3.6 1.4-4 4-.4-2.6-1.4-3.6-4-4 2.6-.4 3.6-1.4 4-4Z" fill="currentColor" />
    </svg>
  );
}

function VerdictGlyph({ tone }: { tone: Exclude<Tone, "none"> }) {
  const paths: Record<Exclude<Tone, "none">, React.ReactNode> = {
    good: <path d="m3.5 8.5 3 3 6-7" />,
    maybe: <path d="M3 9c1.5-2.4 3.2-2.4 5 0s3.5 2.4 5 0" />,
    short: <path d="M8 3.5v5.5M8 12.2v.3" />,
    no: <path d="m4.5 4.5 7 7M11.5 4.5l-7 7" />,
  };
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[tone]}
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
      <path
        d="M5.2 2.5H3.6a1 1 0 0 0-1 1.1 10 10 0 0 0 9.8 9.8 1 1 0 0 0 1.1-1v-1.6a1 1 0 0 0-.8-1l-2-.4a1 1 0 0 0-.9.3l-.8.8a7.5 7.5 0 0 1-3-3l.8-.8a1 1 0 0 0 .3-.9l-.4-2a1 1 0 0 0-1-.8Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SectionGlyph({ icon }: { icon: SectionIcon }) {
  const paths: Record<SectionIcon, React.ReactNode> = {
    home: <path d="M2.5 7.2 8 2.8l5.5 4.4V13a.5.5 0 0 1-.5.5H9.5V10h-3v3.5H3a.5.5 0 0 1-.5-.5Z" />,
    coins: (
      <>
        <ellipse cx="6.5" cy="5" rx="4" ry="1.9" />
        <path d="M2.5 5v2.8c0 1 1.8 1.9 4 1.9M2.5 7.8v2.8c0 1 1.8 1.9 4 1.9" />
        <ellipse cx="10.5" cy="9.4" rx="3" ry="1.4" />
        <path d="M7.5 9.4v2c0 .8 1.3 1.4 3 1.4s3-.6 3-1.4v-2" />
      </>
    ),
    wallet: (
      <>
        <path d="M2.5 5.2A1.7 1.7 0 0 1 4.2 3.5h7.3v2" />
        <rect x="2.5" y="5" width="11" height="8" rx="1.8" />
        <path d="M13.5 8h-2.3a1 1 0 0 0 0 2h2.3" />
      </>
    ),
    person: (
      <>
        <circle cx="8" cy="5.6" r="2.6" />
        <path d="M3 13.3c.6-2.4 2.6-3.8 5-3.8s4.4 1.4 5 3.8" />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
      {paths[icon]}
    </svg>
  );
}
