"use client";

import type { CSSProperties, ReactNode } from "react";
import type { ApplicationData, ExtractResult, NetWorth, Property } from "../_lib/api";
import { ageFrom, describeInput, fileSize, longDate, money } from "../_lib/format";
import type { Upload } from "./extractor";

type Readable = Extract<ExtractResult, { kind: "success" | "incomplete" }>;
type ErrorResult = Extract<ExtractResult, { kind: "error" }>;

const stagger = (i: number) => ({ "--i": i }) as CSSProperties;

/* The report reads like one Notion page: a title, a few properties, then blocks on a single sheet. */
export function Report({ result, upload }: { result: Readable; upload: Upload }) {
  const { data, warnings } = result;
  const missing = result.kind === "incomplete" ? result.missing_inputs : [];
  const checks = [...missing.map((m) => describeInput(m, data)), ...warnings];
  const names = data.applicants.map((a) => a.full_name);

  return (
    <article>
      <PageHeader
        icon={<Initials name={names[0] ?? "?"} />}
        title={names.join(" & ")}
        props={[
          {
            icon: <StatusGlyph />,
            label: "Status",
            value:
              result.kind === "success" ? <Tag tone="green">Extracted</Tag> : <Tag tone="yellow">Needs values</Tag>,
          },
          {
            icon: <FlagGlyph />,
            label: "Review",
            value: (
              <span className="flex flex-wrap gap-1.5">
                <Tag tone={data.declarations_red_flags.length ? "red" : "gray"}>
                  {plural(data.declarations_red_flags.length, "red flag")}
                </Tag>
                <Tag tone={checks.length ? "yellow" : "gray"}>{plural(checks.length, "check")}</Tag>
              </span>
            ),
          },
          { icon: <FileGlyph />, label: "Source", value: <span>{upload.name} <span className="text-muted">· {fileSize(upload.size)}</span></span> },
          { icon: <ClockGlyph />, label: "Read", value: readAt(upload.at) },
        ]}
      />

      <Block i={2}>
        <NetWorthBlock data={data} netWorth={result.kind === "success" ? result.net_worth : null} missing={missing} />
      </Block>

      <Block i={3} className="mt-10 flex flex-col gap-2">
        <Callout
          tone={data.declarations_red_flags.length ? "red" : "gray"}
          icon={<FlagGlyph />}
          title={
            data.declarations_red_flags.length
              ? `${plural(data.declarations_red_flags.length, "declaration red flag")}`
              : "No declaration red flags"
          }
          empty="None of the answered declaration questions signal risk."
          items={data.declarations_red_flags}
        />
        <Callout
          tone={checks.length ? "yellow" : "gray"}
          icon={<EyeGlyph />}
          title={checks.length ? `${plural(checks.length, "thing")} to check by hand` : "Nothing to check by hand"}
          empty="Every value on the form was read cleanly."
          items={checks}
        />
      </Block>

      <Block i={4}>
        <H2 title="Applicants" />
        <ApplicantsTable data={data} warnings={warnings} />
      </Block>

      <Block i={5}>
        <H2 title="Properties owned" />
        <PropertiesTable properties={data.properties_owned} missing={missing} />
      </Block>

      <Block i={6} className="mt-14 grid gap-x-10 gap-y-14 md:grid-cols-2">
        <div>
          <H2 title="Companies" />
          <CompaniesTable data={data} missing={missing} />
        </div>
        <div>
          <H2 title="Other assets & liabilities" />
          <OtherTotals data={data} missing={missing} />
        </div>
      </Block>

      <Block i={7} className="mt-16">
        <RawToggle raw={result.raw} />
      </Block>
    </article>
  );
}

/* ───────────── Page scaffolding ───────────── */

function PageHeader({
  icon,
  title,
  props,
}: {
  icon: ReactNode;
  title: string;
  props: { icon: ReactNode; label: string; value: ReactNode }[];
}) {
  return (
    <header>
      <div className="enter">{icon}</div>
      <h1 style={stagger(1)} className="enter mt-5 text-[32px] leading-[1.15] font-bold tracking-[-0.02em] text-balance sm:text-[40px]">
        {title}
      </h1>
      <dl style={stagger(1)} className="enter mt-5 flex flex-col">
        {props.map((p) => (
          <div key={p.label} className="-mx-2 grid min-h-[34px] grid-cols-[132px_1fr] items-center rounded-md px-2 hover:bg-hover sm:grid-cols-[160px_1fr]">
            <dt className="flex items-center gap-2 text-[14px] text-muted">
              <span className="text-faint">{p.icon}</span>
              {p.label}
            </dt>
            <dd className="min-w-0 py-1 text-[14px]">{p.value}</dd>
          </div>
        ))}
      </dl>
      <hr className="mt-6 border-line" />
    </header>
  );
}

function Block({ i, className = "mt-14", children }: { i: number; className?: string; children: ReactNode }) {
  return (
    <section style={stagger(i)} className={`enter ${className}`}>
      {children}
    </section>
  );
}

function H2({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 className="text-[20px] leading-7 font-semibold tracking-[-0.01em]">{title}</h2>
      {hint && <p className="text-[13px] text-muted">{hint}</p>}
    </div>
  );
}

/* ───────────── Net worth ───────────── */

function sumOf(values: (number | null)[]) {
  return values.reduce<number>((total, v) => total + (v ?? 0), 0);
}

function NetWorthBlock({ data, netWorth, missing }: { data: ApplicationData; netWorth: NetWorth | null; missing: string[] }) {
  const properties = sumOf(data.properties_owned.map((p) => p.value));
  const companies = sumOf(data.companies.map((c) => c.value));
  const mortgages = sumOf(data.properties_owned.flatMap((p) => p.mortgages.map((m) => m.balance)));
  const mortgageCount = data.properties_owned.reduce((n, p) => n + p.mortgages.length, 0);
  const assets = netWorth?.total_assets ?? properties + companies + data.other_assets_total;
  const liabilities = netWorth?.total_liabilities ?? mortgages + data.other_liabilities_total;
  const owedShare = assets > 0 ? Math.min(liabilities / assets, 1) : liabilities > 0 ? 1 : 0;

  const hasMissing = (test: (m: string) => boolean) => missing.some(test);

  return (
    <div className="mt-10">
      <p className="text-[14px] text-muted">Combined net worth</p>
      {netWorth ? (
        <>
          <p
            className={`num mt-1 text-[48px] leading-[1.05] font-semibold tracking-[-0.035em] sm:text-[60px] ${
              netWorth.value < 0 ? "text-danger" : ""
            }`}
          >
            {money(netWorth.value)}
          </p>
          {assets === 0 && liabilities === 0 ? (
            // $0 here means the form's asset and liability sections are blank, not that the person is worth nothing.
            <p className="mt-4 flex max-w-[620px] gap-2.5 rounded-lg bg-surface px-4 py-3 text-[14px] leading-6 text-ink-2">
              <span className="mt-[5px] shrink-0 text-muted">
                <EyeGlyph />
              </span>
              No assets or liabilities were filled in on this form, so there is nothing to total. Confirm with the applicant
              before relying on this figure.
            </p>
          ) : (
            <div className="mt-6">
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface" role="img" aria-label={`Liabilities are ${pct(owedShare)} of assets`}>
                <div className="grow-x h-full bg-bar-assets" style={{ width: `${(1 - owedShare) * 100}%` }} />
                <div className="grow-x h-full bg-bar-liab" style={{ width: `${owedShare * 100}%` }} />
              </div>
              <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted">
                {liabilities >= assets ? (
                  <Legend swatch="bg-bar-liab" label={`Owed exceeds assets by ${money(liabilities - assets)}`} />
                ) : (
                  <>
                    <Legend swatch="bg-bar-assets" label={`Net worth ${pct(1 - owedShare)} of assets`} />
                    <Legend swatch="bg-bar-liab" label={`Owed ${pct(owedShare)}`} />
                  </>
                )}
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="mt-1 text-[30px] leading-tight font-semibold tracking-[-0.025em] sm:text-[36px]">Can’t be calculated yet</p>
          <p className="mt-2 max-w-[560px] text-[15px] leading-6 text-ink-2">
            The form is missing {missing.length === 1 ? "a value" : `${missing.length} values`} the formula needs; they’re listed
            under “to check by hand”. Totals below count only what could be read.
          </p>
        </>
      )}

      <div className="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-2">
        <Ledger
          title="Assets"
          total={assets}
          rows={[
            { label: `Properties · ${data.properties_owned.length}`, value: properties, missing: hasMissing((m) => /^properties_owned\[\d+\]\.value$/.test(m)) },
            { label: `Companies · ${data.companies.length}`, value: companies, missing: hasMissing((m) => m.startsWith("companies")) },
            { label: "Other assets", value: data.other_assets_total, missing: hasMissing((m) => m.startsWith("other_assets")) },
          ]}
        />
        <Ledger
          title="Liabilities"
          total={liabilities}
          rows={[
            { label: `Mortgages · ${mortgageCount}`, value: mortgages, missing: hasMissing((m) => m.includes(".mortgages[")) },
            { label: "Other liabilities", value: data.other_liabilities_total, missing: hasMissing((m) => m.startsWith("other_liabilities")) },
          ]}
        />
      </div>
      <p className="mt-4 text-[12px] text-muted">
        Net worth = properties + companies + other assets − mortgages − other liabilities. Computed by the service.
      </p>
    </div>
  );
}

function Ledger({ title, total, rows }: { title: string; total: number; rows: { label: string; value: number; missing?: boolean }[] }) {
  return (
    <div>
      <div className="flex items-baseline justify-between border-b border-line-strong pb-2">
        <h3 className="text-[14px] font-semibold">{title}</h3>
        <span className="num text-[14px] font-semibold">{money(total)}</span>
      </div>
      <dl>
        {rows.map((row) => (
          <div key={row.label} className="flex min-h-10 items-center justify-between gap-4 border-b border-line text-[14px]">
            <dt className="flex items-center gap-2 text-ink-2">
              {row.label}
              {row.missing && <Tag tone="yellow">Missing</Tag>}
            </dt>
            <dd className="num">{money(row.value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className={`size-2 rounded-full ${swatch}`} />
      {label}
    </span>
  );
}

/* ───────────── Callouts ───────────── */

const CALLOUT = {
  red: { box: "bg-danger-bg", icon: "text-danger", title: "text-danger-ink" },
  yellow: { box: "bg-warn-bg", icon: "text-warn", title: "text-warn-ink" },
  gray: { box: "bg-surface", icon: "text-ok", title: "text-ink" },
} as const;

function Callout({
  tone,
  icon,
  title,
  empty,
  items,
}: {
  tone: keyof typeof CALLOUT;
  icon: ReactNode;
  title: string;
  empty: string;
  items: string[];
}) {
  const c = CALLOUT[tone];
  return (
    <div className={`flex gap-3 rounded-lg px-4 py-3.5 ${c.box}`}>
      <span className={`mt-[3px] shrink-0 ${c.icon}`}>{items.length ? icon : <CheckGlyph />}</span>
      <div className="min-w-0">
        <p className={`text-[15px] leading-6 font-medium ${c.title}`}>{title}</p>
        {items.length ? (
          <ul className="mt-1 flex flex-col gap-1">
            {items.map((item, i) => (
              <li key={i} className="flex gap-2.5 text-[14px] leading-6 text-ink">
                <span aria-hidden className="mt-[10px] size-[5px] shrink-0 rounded-full bg-ink opacity-60" />
                {item}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[14px] leading-6 text-ink-2">{empty}</p>
        )}
      </div>
    </div>
  );
}

/* ───────────── Database-style tables ───────────── */

function Table({ head, children, foot, minWidth = 560 }: { head: ReactNode; children: ReactNode; foot?: ReactNode; minWidth?: number }) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <table className="w-full border-collapse text-[14px]" style={{ minWidth }}>
        <thead>
          <tr className="border-y border-line text-left">{head}</tr>
        </thead>
        <tbody>{children}</tbody>
        {foot && <tfoot>{foot}</tfoot>}
      </table>
    </div>
  );
}

function Th({ children, icon, right = false, className = "" }: { children: ReactNode; icon?: ReactNode; right?: boolean; className?: string }) {
  return (
    <th className={`h-9 border-r border-line px-2 text-[13px] font-normal text-muted last:border-r-0 ${right ? "text-right" : ""} ${className}`}>
      <span className="inline-flex items-center gap-1.5">
        {icon && <span className="text-faint">{icon}</span>}
        {children}
      </span>
    </th>
  );
}

function Td({ children, right = false, className = "" }: { children: ReactNode; right?: boolean; className?: string }) {
  return (
    <td className={`border-r border-line px-2 py-2 align-middle whitespace-nowrap last:border-r-0 ${right ? "num text-right" : ""} ${className}`}>{children}</td>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <tr className="border-b border-line transition-colors duration-150 hover:bg-hover">{children}</tr>;
}

function SumRow({ cells }: { cells: ReactNode[] }) {
  return (
    <tr>
      {cells.map((cell, i) => (
        <td key={i} className={`h-9 px-2 text-[13px] ${i === 0 ? "text-muted" : "num text-right"}`}>
          {cell}
        </td>
      ))}
    </tr>
  );
}

function ApplicantsTable({ data, warnings }: { data: ApplicationData; warnings: string[] }) {
  // The service warns "<Label>'s date of birth could not be read" when a value was present but unusable.
  const unreadable = (role: string, field: string) =>
    warnings.includes(`${role === "primary" ? "Primary applicant" : "Co-applicant"}'s ${field} could not be read`);
  const blank = (role: string, field: string) => (unreadable(role, field) ? <Tag tone="yellow">Unreadable</Tag> : <Empty />);
  const household = sumOf(data.applicants.map((a) => a.gross_annual_income));

  return (
    <Table
      minWidth={640}
      head={
        <>
          <Th icon={<TextGlyph />}>Name</Th>
          <Th icon={<SelectGlyph />}>Role</Th>
          <Th icon={<CalendarGlyph />}>Date of birth</Th>
          <Th icon={<TextGlyph />}>Employer</Th>
          <Th icon={<HashGlyph />} right>
            Gross income
          </Th>
        </>
      }
      foot={data.applicants.length > 1 ? <SumRow cells={["Household", "", "", "", money(household)]} /> : undefined}
    >
      {data.applicants.map((a) => (
        <Row key={a.role}>
          <Td className="font-medium">
            <span className="flex items-center gap-2">
              <Initials name={a.full_name} small />
              {a.full_name}
            </span>
          </Td>
          <Td>
            <Tag tone={a.role === "primary" ? "blue" : "gray"}>{a.role === "primary" ? "Primary" : "Co-applicant"}</Tag>
          </Td>
          <Td>
            {a.date_of_birth ? (
              <>
                {longDate(a.date_of_birth)} <span className="text-muted">· {ageFrom(a.date_of_birth)}</span>
              </>
            ) : (
              blank(a.role, "date of birth")
            )}
          </Td>
          <Td>{a.employer ?? <Empty />}</Td>
          <Td right>{a.gross_annual_income !== null ? money(a.gross_annual_income) : blank(a.role, "gross income")}</Td>
        </Row>
      ))}
    </Table>
  );
}

function PropertiesTable({ properties, missing }: { properties: Property[]; missing: string[] }) {
  if (properties.length === 0) return <EmptyBlock>No properties listed on the form.</EmptyBlock>;

  const rows = properties.map((p, i) => {
    const owed = sumOf(p.mortgages.map((m) => m.balance));
    return { p, i, owed, equity: p.value !== null ? p.value - owed : null, ltv: p.value ? owed / p.value : null };
  });
  const totalValue = sumOf(properties.map((p) => p.value));
  const totalOwed = sumOf(rows.map((r) => r.owed));

  return (
    <>
      <Table
        minWidth={760}
        head={
          <>
            <Th icon={<PinGlyph />}>Address</Th>
            <Th icon={<HashGlyph />} right>
              Valuation
            </Th>
            <Th icon={<HashGlyph />} right>
              Mortgages
            </Th>
            <Th icon={<HashGlyph />} right>
              Equity
            </Th>
            <Th icon={<PercentGlyph />} className="w-[150px]">
              Loan-to-value
            </Th>
          </>
        }
        foot={properties.length > 1 ? <SumRow cells={["Total", money(totalValue), money(totalOwed), money(totalValue - totalOwed), ""]} /> : undefined}
      >
        {rows.map(({ p, i, owed, equity, ltv }) => (
          <Row key={i}>
            <Td className="min-w-[220px] font-medium whitespace-normal!">{p.address ?? <Empty text="No address" />}</Td>
            <Td right>{p.value !== null ? money(p.value) : <Tag tone="yellow">{missing.includes(`properties_owned[${i}].value`) ? "Missing" : "Empty"}</Tag>}</Td>
            <Td right>
              {p.mortgages.length === 0 ? (
                <Empty text="None" />
              ) : (
                <span className="flex flex-col items-end gap-0.5">
                  {p.mortgages.length > 1 &&
                    p.mortgages.map((m, k) => (
                      <span key={k} className="text-[12px] text-muted">
                        {ordinal(k + 1)}{" "}
                        {missing.includes(`properties_owned[${i}].mortgages[${k}].balance`) ? "unreadable" : money(m.balance)}
                      </span>
                    ))}
                  <span>{money(owed)}</span>
                </span>
              )}
            </Td>
            <Td right className={equity !== null && equity < 0 ? "text-danger" : ""}>
              {equity !== null ? money(equity) : <Empty />}
            </Td>
            <Td>
              {ltv !== null ? (
                <span className="flex items-center gap-2.5">
                  <span className="num w-12 shrink-0">{pct(ltv, 1)}</span>
                  <span className="h-1 w-full overflow-hidden rounded-full bg-surface" aria-hidden>
                    <span
                      className={`grow-x block h-full rounded-full ${ltv > 0.8 ? "bg-warn" : "bg-bar-assets"}`}
                      style={{ width: `${Math.min(ltv, 1) * 100}%` }}
                    />
                  </span>
                </span>
              ) : (
                <Empty />
              )}
            </Td>
          </Row>
        ))}
      </Table>
      <p className="mt-2.5 text-[12px] text-muted">The V2.1 form has no lender field, so lenders aren’t shown. Loan-to-value above 80% is marked.</p>
    </>
  );
}

function CompaniesTable({ data, missing }: { data: ApplicationData; missing: string[] }) {
  if (data.companies.length === 0) return <EmptyBlock>No companies listed on the form.</EmptyBlock>;
  return (
    <Table
      minWidth={300}
      head={
        <>
          <Th icon={<TextGlyph />}>Name</Th>
          <Th icon={<HashGlyph />} right>
            Value
          </Th>
        </>
      }
      foot={data.companies.length > 1 ? <SumRow cells={["Total", money(sumOf(data.companies.map((c) => c.value)))]} /> : undefined}
    >
      {data.companies.map((c, i) => (
        <Row key={i}>
          <Td className="font-medium">{c.name}</Td>
          <Td right>
            {c.value !== null ? money(c.value) : <Tag tone="yellow">{missing.includes(`companies[${i}].value`) ? "Missing" : "Empty"}</Tag>}
          </Td>
        </Row>
      ))}
    </Table>
  );
}

function OtherTotals({ data, missing }: { data: ApplicationData; missing: string[] }) {
  const rows = [
    {
      label: "Other assets",
      note: "Savings, RRSP, stocks and bonds, receivables, vehicles",
      value: data.other_assets_total,
      missing: missing.some((m) => m.startsWith("other_assets")),
    },
    {
      label: "Other liabilities",
      note: "Personal loans, credit cards",
      value: data.other_liabilities_total,
      missing: missing.some((m) => m.startsWith("other_liabilities")),
    },
  ];
  return (
    <dl className="border-t border-line">
      {rows.map((r) => (
        <div key={r.label} className="flex items-center justify-between gap-4 border-b border-line px-2 py-2.5 transition-colors duration-150 hover:bg-hover">
          <dt className="min-w-0">
            <span className="flex items-center gap-2 text-[14px] font-medium">
              {r.label}
              {r.missing && <Tag tone="yellow">Missing</Tag>}
            </span>
            <span className="block text-[12px] text-muted">{r.note}</span>
          </dt>
          <dd className="num text-[14px]">{money(r.value)}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ───────────── Raw response toggle ───────────── */

function RawToggle({ raw }: { raw: unknown }) {
  const json = JSON.stringify(raw, null, 2);
  return (
    <details id="raw-response" className="group scroll-mt-20">
      <summary className="press -mx-2 flex w-fit cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-[14px] text-ink-2 select-none hover:bg-hover">
        <svg viewBox="0 0 16 16" className="chevron size-3 text-muted" fill="currentColor" aria-hidden>
          <path d="M6 3.5 11 8l-5 4.5v-9Z" />
        </svg>
        Raw API response
      </summary>
      <div className="relative mt-2">
        <CopyButton text={json} />
        <pre className="max-h-[480px] overflow-auto rounded-lg bg-surface p-4 pr-20 font-mono text-[12.5px] leading-[1.6] text-ink-2">{json}</pre>
      </div>
    </details>
  );
}

function CopyButton({ text }: { text: string }) {
  return (
    <button
      type="button"
      onClick={async (e) => {
        const button = e.currentTarget;
        try {
          await navigator.clipboard.writeText(text);
          button.textContent = "Copied";
          setTimeout(() => (button.textContent = "Copy"), 1400);
        } catch {
          /* clipboard blocked: the text is selectable */
        }
      }}
      className="press absolute top-2.5 right-2.5 h-7 rounded-md bg-bg px-2.5 text-[12px] text-ink-2 shadow-soft hover:bg-hover"
    >
      Copy
    </button>
  );
}

/* ───────────── Errors ───────────── */

const ERROR_COPY: Record<string, { title: string; hint: string }> = {
  missing_file: { title: "The file was empty", hint: "Choose the PDF again. Nothing was sent." },
  invalid_file_type: { title: "That isn’t a PDF", hint: "Only PDF files can be read. Export or print the application to PDF and try again." },
  file_too_large: { title: "The file is too large", hint: "The service accepts files up to 20 MB." },
  could_not_parse: {
    title: "This document couldn’t be read",
    hint: "Only the Freedom Capital Application Form V2.1 is supported. Scans with no text layer, password-protected PDFs and other document types can’t be read.",
  },
  no_applicant_found: {
    title: "No applicant on the form",
    hint: "The form layout was recognised, but the applicant’s legal name is blank. Fill in at least the primary applicant’s name.",
  },
  internal_error: { title: "Something went wrong", hint: "The service hit an unexpected error. Try again, and report it if it keeps happening." },
  network_error: {
    title: "The extraction service is unreachable",
    hint: "Start the backend with “bun run dev” in one-sovereign-backend (port 3000), then try again.",
  },
};

export function ErrorPage({ result, upload, onReset }: { result: ErrorResult; upload: Upload; onReset: () => void }) {
  const copy = ERROR_COPY[result.code] ?? ERROR_COPY.internal_error;
  return (
    <article>
      <PageHeader
        icon={
          <span className="grid size-[72px] place-items-center rounded-2xl bg-danger-bg text-danger">
            <AlertGlyph />
          </span>
        }
        title={copy.title}
        props={[
          { icon: <StatusGlyph />, label: "Status", value: <Tag tone="red">Not read</Tag> },
          {
            icon: <HashGlyph />,
            label: "Response",
            value: (
              <code className="font-mono text-[13px]">
                {result.status ? `${result.status} · ` : ""}
                {result.code}
              </code>
            ),
          },
          { icon: <FileGlyph />, label: "Source", value: <span>{upload.name} <span className="text-muted">· {fileSize(upload.size)}</span></span> },
        ]}
      />
      <Block i={2} className="mt-8">
        <p className="max-w-[620px] text-[16px] leading-7 text-ink">{copy.hint}</p>
        {result.message && <p className="mt-3 text-[14px] text-muted">The service said: “{result.message}”</p>}
        <button
          type="button"
          onClick={onReset}
          className="press mt-8 h-11 rounded-full bg-cta px-6 text-[16px] font-medium text-cta-ink hover:opacity-85"
        >
          Try another file
        </button>
      </Block>
      {result.raw != null && (
        <Block i={3} className="mt-16">
          <RawToggle raw={result.raw} />
        </Block>
      )}
    </article>
  );
}

/* ───────────── Atoms ───────────── */

const TAG = {
  gray: "bg-surface text-ink-2",
  blue: "bg-[rgba(35,131,226,0.12)] text-[#1f6fbf] dark:text-[#7ab8f5]",
  green: "bg-ok-bg text-ok-ink",
  yellow: "bg-warn-bg text-warn-ink",
  red: "bg-danger-bg text-danger-ink",
} as const;

function Tag({ tone, children }: { tone: keyof typeof TAG; children: ReactNode }) {
  return (
    <span className={`inline-flex h-5 shrink-0 items-center rounded-[4px] px-1.5 text-[12px] leading-5 whitespace-nowrap ${TAG[tone]}`}>
      {children}
    </span>
  );
}

function Initials({ name, small = false }: { name: string; small?: boolean }) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
  return small ? (
    <span aria-hidden className="grid size-[22px] shrink-0 place-items-center rounded-full bg-surface text-[10px] font-semibold text-ink-2">
      {letters}
    </span>
  ) : (
    <span aria-hidden className="grid size-[72px] place-items-center rounded-2xl bg-surface text-[26px] font-semibold tracking-[-0.02em] text-ink-2">
      {letters}
    </span>
  );
}

function Empty({ text = "Empty" }: { text?: string }) {
  return <span className="text-faint">{text}</span>;
}

function EmptyBlock({ children }: { children: ReactNode }) {
  return <p className="border-y border-line px-2 py-3 text-[14px] text-muted">{children}</p>;
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function pct(value: number, digits = 0) {
  return `${(value * 100).toFixed(digits)}%`;
}

function ordinal(n: number) {
  return ["1st", "2nd", "3rd"][n - 1] ?? `${n}th`;
}

function readAt(at: Date) {
  return `Today at ${new Intl.DateTimeFormat("en-CA", { hour: "numeric", minute: "2-digit" }).format(at)}`;
}

/* ───────────── Glyphs (Notion-style property icons, 14px) ───────────── */

function Glyph({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 16 16" className="size-[14px]" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}
const StatusGlyph = () => (
  <Glyph>
    <circle cx="8" cy="8" r="5.5" />
    <path d="M8 5v3l2 1.5" />
  </Glyph>
);
const FlagGlyph = () => (
  <Glyph>
    <path d="M3.5 14V2.5h8.5l-1.8 3 1.8 3H3.5" />
  </Glyph>
);
const EyeGlyph = () => (
  <Glyph>
    <path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8Z" />
    <circle cx="8" cy="8" r="2" />
  </Glyph>
);
const CheckGlyph = () => (
  <Glyph>
    <path d="m3.5 8.5 3 3 6-7" />
  </Glyph>
);
const FileGlyph = () => (
  <Glyph>
    <path d="M4 1.5h5.5l3 3V14a.5.5 0 0 1-.5.5H4a.5.5 0 0 1-.5-.5V2a.5.5 0 0 1 .5-.5Z" />
    <path d="M9.5 1.5v3h3" />
  </Glyph>
);
const ClockGlyph = () => (
  <Glyph>
    <circle cx="8" cy="8" r="5.5" />
    <path d="M8 5v3h2.5" />
  </Glyph>
);
const TextGlyph = () => (
  <Glyph>
    <path d="M3 4h10M3 8h10M3 12h6" />
  </Glyph>
);
const SelectGlyph = () => (
  <Glyph>
    <circle cx="8" cy="8" r="5.5" />
    <path d="m5.5 7 2.5 2.5L10.5 7" />
  </Glyph>
);
const CalendarGlyph = () => (
  <Glyph>
    <rect x="2.5" y="3.5" width="11" height="10" rx="1.5" />
    <path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" />
  </Glyph>
);
const HashGlyph = () => (
  <Glyph>
    <path d="M6 2.5 5 13.5M11 2.5l-1 11M3 6h10.5M2.5 10H13" />
  </Glyph>
);
const PinGlyph = () => (
  <Glyph>
    <path d="M8 14s4.5-4 4.5-7.5a4.5 4.5 0 0 0-9 0C3.5 10 8 14 8 14Z" />
    <circle cx="8" cy="6.5" r="1.5" />
  </Glyph>
);
const PercentGlyph = () => (
  <Glyph>
    <path d="m12.5 3.5-9 9" />
    <circle cx="4.5" cy="4.5" r="1.5" />
    <circle cx="11.5" cy="11.5" r="1.5" />
  </Glyph>
);
const AlertGlyph = () => (
  <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
    <path d="M12 3.5 21.5 20h-19L12 3.5Z" strokeLinejoin="round" />
    <path d="M12 10v4.5M12 17.2v.1" />
  </svg>
);
