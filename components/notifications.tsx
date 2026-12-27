"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";

import { listNotifications, markNotificationsRead } from "@/lib/api";
import { formatTimeAgo } from "@/lib/format";
import type { Notification, Notifications } from "@/lib/types";

const POLL_MS = 20000;

type NotificationsApi = { data: Notifications | null; markRead: () => void };

const NotificationsContext = createContext<NotificationsApi | null>(null);

// One poll shared by every bell on the page.
export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Notifications | null>(null);

  useEffect(() => {
    let alive = true;
    function load() {
      // A failed poll is silent: the next one tries again.
      listNotifications()
        .then((result) => alive && setData(result))
        .catch(() => undefined);
    }
    load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  function markRead() {
    if (!data || data.unread === 0) return;
    setData({ ...data, unread: 0 });
    markNotificationsRead().catch(() => undefined);
  }

  return <NotificationsContext value={{ data, markRead }}>{children}</NotificationsContext>;
}

function notificationHref(item: Notification): string {
  // No case: it is something to decide in the Requests inbox.
  if (item.caseId === null) return "/requests";
  // "All required documents are in" opens the broker's part of the case.
  if (item.kind === "REQUIRED_DOCUMENTS_READY") return "/cases/" + item.caseId + "#finish";
  return "/cases/" + item.caseId;
}

// The bell and its panel. `align` says which edge of the bell the panel lines up with.
export function NotificationBell({ align }: { align: "left" | "right" }) {
  const api = useContext(NotificationsContext);
  if (!api) throw new Error("<NotificationBell> must be used inside <NotificationsProvider>.");

  const [open, setOpen] = useState(false);
  // The list as it was when opened, so the unread dots stay while it is being read.
  const [shown, setShown] = useState<Notification[] | null>(null);
  const box = useRef<HTMLDivElement>(null);

  // Next.js hides a left page instead of unmounting it: come back to a closed panel.
  useLayoutEffect(() => () => setOpen(false), []);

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

  function toggle() {
    if (!open) {
      setShown(api?.data?.items ?? null);
      api?.markRead();
    }
    setOpen(!open);
  }

  const unread = api.data?.unread ?? 0;
  const items = shown ?? api.data?.items;

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        className="relative flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-ink-2)] transition-colors duration-150 hover:bg-black/[0.05]"
      >
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3.5 11.5h9c-.8-.9-1.2-1.7-1.2-3.2V7a3.3 3.3 0 0 0-6.6 0v1.3c0 1.5-.4 2.3-1.2 3.2ZM6.7 13.5a1.4 1.4 0 0 0 2.6 0" />
        </svg>
        {unread > 0 && (
          <span aria-hidden="true" className="absolute top-0 right-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-black px-1 text-[10px] font-medium text-white tabular-nums">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          className={
            "card pop-in absolute top-full z-50 mt-2 max-h-[min(26rem,70vh)] w-[min(20rem,calc(100vw-5rem))] overflow-y-auto p-1 text-left font-normal tracking-normal shadow-[var(--shadow-float)] " +
            (align === "left" ? "left-0" : "right-0")
          }
        >
          {!items && <p className="px-3 py-4 text-sm text-[var(--color-muted)]">Loading…</p>}
          {items?.length === 0 && <p className="px-3 py-4 text-sm text-[var(--color-muted)]">No notifications yet.</p>}
          <ul>
            {items?.map((item) => (
              <li key={item.notificationId}>
                <Link
                  href={notificationHref(item)}
                  onClick={() => setOpen(false)}
                  className="flex gap-2.5 rounded-[8px] px-3 py-2.5 transition-colors duration-150 hover:bg-[var(--color-warm)]"
                >
                  <span className={"mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full " + (item.readAt ? "" : "bg-[var(--color-art-blue)]")}>
                    {!item.readAt && <span className="sr-only">Unread</span>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] leading-5 break-words">{item.message}</span>
                    <span className="block truncate text-xs text-[var(--color-faint)]">
                      {item.caseName ? item.caseName + " · " : ""}
                      {formatTimeAgo(item.createdAt)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
