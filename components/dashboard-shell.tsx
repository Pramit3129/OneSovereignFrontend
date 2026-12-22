"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { getBrokerMe } from "@/lib/api";

import { NotificationBell } from "./notifications";
import { AccountMenu, PendingBadge, SiteHeader, usePendingCount } from "./site-header";

type NavItem = { href: string; label: string; icon: React.ReactNode; match: (path: string) => boolean };

const NAV: NavItem[] = [
  { href: "/", label: "Overview", icon: <HomeIcon />, match: (path) => path === "/" },
  {
    href: "/cases",
    label: "Cases",
    icon: <FolderIcon />,
    match: (path) => path === "/cases" || (path.startsWith("/cases/") && path !== "/cases/new"),
  },
  { href: "/requests", label: "Requests", icon: <InboxIcon />, match: (path) => path.startsWith("/requests") },
];

// The broker's dashboard: a warm sidebar on the left (as on the case page), one white sheet on the
// right. Below lg the sidebar gives way to the top header.
export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader className="lg:hidden" />
      <div className="flex-1 lg:grid lg:min-h-screen lg:grid-cols-[16.5rem_minmax(0,1fr)]">
        <DashboardSidebar />
        <main className="min-w-0 px-6 pt-8 pb-24 lg:px-12 lg:pt-12 xl:px-16 print:p-0">
          <div className="mx-auto w-full max-w-[72rem]">{children}</div>
        </main>
      </div>
    </>
  );
}

function DashboardSidebar() {
  const pathname = usePathname();
  const pending = usePendingCount();
  const [username, setUsername] = useState<string | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    getBrokerMe()
      .then((me) => alive && setUsername(me.username))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  return (
    <aside className="sticky top-0 z-30 hidden h-screen flex-col self-start border-r border-[var(--color-frame)] bg-[var(--color-warm-2)] lg:flex print:hidden">
      <div className="flex h-16 shrink-0 items-center justify-between px-3">
        <Link href="/" className="group flex items-center gap-2.5 rounded-[8px] px-2 py-1.5 text-[15px] font-semibold tracking-[-0.01em]">
          <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-black text-[13px] font-semibold text-white transition-transform duration-300 ease-[var(--ease-spring)] group-hover:-rotate-6 group-active:scale-90">
            O
          </span>
          OneSovereign
        </Link>
        <NotificationBell align="left" />
      </div>

      <div className="px-3 pt-1">
        <Link href="/cases/new" className="btn btn-primary group h-9 w-full justify-start gap-2 px-3" aria-current={pathname === "/cases/new" ? "page" : undefined}>
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true" className="transition-transform duration-300 ease-[var(--ease-spring)] group-hover:rotate-90">
            <path d="M8 3.5v9M3.5 8h9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
          New case
        </Link>
      </div>

      <nav aria-label="Dashboard" className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pt-5 pb-6">
        <p className="px-2 pb-1.5 text-[11px] font-medium text-[var(--color-faint)]">Workspace</p>
        <ul className="flex flex-col gap-px">
          {NAV.map((item) => {
            const current = item.match(pathname);
            return (
              <li key={item.href}>
                <Link href={item.href} aria-current={current ? "page" : undefined} className="outline-link">
                  <span className={current ? "text-[var(--color-ink)]" : "text-[var(--color-muted)]"}>{item.icon}</span>
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.href === "/requests" && <PendingBadge count={pending} />}
                </Link>
              </li>
            );
          })}
        </ul>

        <p className="mt-6 px-2 pb-1.5 text-[11px] font-medium text-[var(--color-faint)]">Settings</p>
        <ul className="flex flex-col gap-px">
          <li>
            <Link href="/account" aria-current={pathname === "/account" ? "page" : undefined} className="outline-link">
              <span className={pathname === "/account" ? "text-[var(--color-ink)]" : "text-[var(--color-muted)]"}>
                <KeyIcon />
              </span>
              Password
            </Link>
          </li>
        </ul>
      </nav>

      {/* A small hint card, like Notion's sidebar tips: what the chatbot inbox is for. */}
      {pending > 0 && !pathname.startsWith("/requests") && (
        <div className="mx-3 mb-3 rounded-[12px] border border-[var(--color-frame)] bg-white p-3.5 shadow-[var(--shadow-panel)] rise-in">
          <p className="text-[13px] font-medium">
            {pending} request{pending === 1 ? "" : "s"} waiting
          </p>
          <p className="mt-0.5 text-[12px] leading-[18px] text-[var(--color-muted)]">Borrowers from the chatbot need a decision.</p>
          <Link href="/requests" className="link mt-2 inline-block text-[12px] font-medium">
            Review now →
          </Link>
        </div>
      )}

      <div className="border-t border-[var(--color-frame)] p-3">
        <AccountMenu wide name={username} />
      </div>
    </aside>
  );
}

function HomeIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M2.5 7.2 8 2.8l5.5 4.4V13a.7.7 0 0 1-.7.7H9.7V10H6.3v3.7H3.2a.7.7 0 0 1-.7-.7z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

function FolderIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M2 4.3c0-.5.4-.9.9-.9h3.3l1.4 1.5h5.5c.5 0 .9.4.9.9v6.9c0 .5-.4.9-.9.9H2.9a.9.9 0 0 1-.9-.9z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

function InboxIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M2.2 9.2 4 3.4c.1-.3.4-.5.7-.5h6.6c.3 0 .6.2.7.5l1.8 5.8V12.4c0 .4-.3.7-.7.7H2.9a.7.7 0 0 1-.7-.7z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M2.2 9.2h3.3l.8 1.5h3.4l.8-1.5h3.3" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

function KeyIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true" className="shrink-0">
      <circle cx="5.5" cy="10.5" r="2.8" stroke="currentColor" strokeWidth="1.3" />
      <path d="m7.5 8.5 5.5-5.5M11 5l1.5 1.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}
