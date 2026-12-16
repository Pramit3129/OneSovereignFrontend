"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { AccountMenu } from "./account-menu";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#documents", label: "Documents" },
  { href: "/#cases", label: "Cases" },
];

// Transparent over the top of the page; a translucent sheet with a hairline once content scrolls under it.
export function SiteHeader({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLElement>(null);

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
          </nav>
        </div>
        <div className="flex items-center gap-1.5">
          {/* Utilities lose to the unlayered .nav-link, so the breakpoint lives on a wrapper. */}
          <span className="md:hidden">
            <Link href="/#cases" className="nav-link">
              Cases
            </Link>
          </span>
          <Link href="/#new-case" className="btn btn-primary btn-sm group">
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
          <span className="ml-1.5 flex">
            <AccountMenu />
          </span>
        </div>
      </div>
    </header>
  );
}
