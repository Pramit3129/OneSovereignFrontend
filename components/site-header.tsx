"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { listEmailChanges, listIntakes } from "@/lib/api";
import { clearToken } from "@/lib/auth";

import { NotificationBell } from "./notifications";

const LINKS = [
  { href: "/", label: "Overview" },
  { href: "/cases", label: "Cases" },
];

const PENDING_CHANGED = "pending-requests-changed";

// For a decision made without leaving the page: every pending count reads again.
export function refreshPendingCount() {
  window.dispatchEvent(new Event(PENDING_CHANGED));
}

// How many requests wait for a decision: chatbot requests and email changes. Read again on every
// page change, so the count follows approvals and rejections.
export function usePendingCount(): number {
  const pathname = usePathname();
  const [count, setCount] = useState(0);
  useEffect(() => {
    let alive = true;
    async function load() {
      // Each list fails on its own, so one does not hide the other's count.
      const [intakes, emailChanges] = await Promise.all([
        listIntakes("PENDING").catch(() => []),
        listEmailChanges("PENDING").catch(() => []),
      ]);
      if (alive) setCount(intakes.length + emailChanges.length);
    }
    load();
    window.addEventListener(PENDING_CHANGED, load);
    return () => {
      alive = false;
      window.removeEventListener(PENDING_CHANGED, load);
    };
  }, [pathname]);
  return count;
}

// A small count of the requests waiting for a decision. Hidden when there are none.
export function PendingBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="ml-1.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-black px-1 text-[11px] font-medium text-white tabular-nums">
      {count}
    </span>
  );
}

// The account button: change password, sign out. `wide` is the sidebar version: name and avatar,
// with the menu opening upward.
export function AccountMenu({ wide = false, name }: { wide?: boolean; name?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onClick(event: MouseEvent) {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function signOut() {
    clearToken();
    router.replace("/login");
  }

  return (
    <div ref={box} className="relative">
      {wide ? (
        <button
          type="button"
          aria-label="Account"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="outline-link w-full"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black text-[11px] font-semibold text-white uppercase">
            {name ? name.charAt(0) : "B"}
          </span>
          <span className="min-w-0 flex-1 truncate text-left">{name || "Broker"}</span>
          <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true" className="text-[var(--color-faint)]">
            <path d="M5 6.5 8 3.5l3 3M5 9.5l3 3 3-3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : (
        <button
          type="button"
          aria-label="Account"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-warm)] text-[var(--color-ink-2)] transition-colors duration-150 hover:bg-[var(--color-sand)]"
        >
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
            <circle cx="8" cy="5.5" r="2.6" stroke="currentColor" strokeWidth="1.5" />
            <path d="M2.8 14c.6-2.6 2.6-3.8 5.2-3.8s4.6 1.2 5.2 3.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      )}
      {open && (
        <div
          className={
            "card pop-in absolute z-50 flex flex-col p-1 shadow-[var(--shadow-float)] " +
            (wide ? "bottom-full left-0 mb-2 w-full origin-bottom" : "right-0 mt-2 w-44 origin-top-right")
          }
        >
          <Link href="/account" onClick={() => setOpen(false)} className="nav-link justify-start">
            Change password
          </Link>
          <button type="button" onClick={signOut} className="nav-link justify-start text-left">
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

// The small-screen header (the dashboard and the case page have a sidebar from lg up).
// Transparent over the top of the page; a translucent sheet with a hairline once content scrolls under it.
export function SiteHeader({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const pendingCount = usePendingCount();

  useEffect(() => {
    const header = ref.current;
    if (!header) return;
    let frame = 0;
    function update() {
      frame = 0;
      header!.dataset.scrolled = String(window.scrollY > 8);
    }
    function onScroll() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <header ref={ref} data-scrolled="false" className={"site-header sticky top-0 z-40 print:hidden " + className}>
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="group flex items-center gap-2.5 text-[15px] font-semibold tracking-[-0.01em]">
            <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-black text-[13px] font-semibold text-white transition-transform duration-300 ease-[var(--ease-spring)] group-hover:-rotate-6 group-active:scale-90">
              O
            </span>
            OneSovereign
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-0.5 md:flex">
            {LINKS.map((link) => (
              <Link key={link.href} href={link.href} className="nav-link">
                {link.label}
              </Link>
            ))}
            <Link href="/requests" className="nav-link">
              Requests
              <PendingBadge count={pendingCount} />
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-1.5">
          <Link href="/cases/new" className="btn btn-primary btn-sm group">
            New case
            <svg
              viewBox="0 0 12 12"
              width="10"
              height="10"
              fill="none"
              aria-hidden="true"
              className="transition-transform duration-200 group-hover:translate-x-0.5"
            >
              <path d="M4.5 2.5 8 6l-3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
          <NotificationBell align="right" />
          <AccountMenu />
        </div>
      </div>
      {/* Small screens: the same links as a row of pills under the bar. */}
      <nav aria-label="Main" className="no-scrollbar mx-auto flex max-w-6xl gap-0.5 overflow-x-auto px-4 pb-2 md:hidden">
        {[...LINKS, { href: "/requests", label: "Requests" }].map((link) => (
          <Link key={link.href} href={link.href} className="nav-link shrink-0">
            {link.label}
            {link.href === "/requests" && <PendingBadge count={pendingCount} />}
          </Link>
        ))}
      </nav>
    </header>
  );
}
