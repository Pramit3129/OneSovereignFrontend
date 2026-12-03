"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useInViewOnce } from "../_lib/hooks";

// A part of an illustration to animate, by the order of its shapes in the file (g, path, circle, ...).
// `wrap` puts the shapes in a new <g> so CSS transforms don't override their own `transform` attribute.
export type ArtPart = { idx: number[]; cls: string; wrap?: boolean };

const SHAPES = "g,path,circle,ellipse,rect,polygon,line,polyline";
const SVG_NS = "http://www.w3.org/2000/svg";

/*
  An unDraw illustration that comes alive: it first paints as a plain <img> (no layout shift), then swaps in the
  same SVG inline so its parts can move. Animations wait until the art scrolls into view (data-live).
  Files are local, checked assets; anything with a <script> is refused and stays a static image.
*/
export function LiveArt({
  src,
  w,
  h,
  parts,
  className = "",
}: {
  src: string;
  w: number;
  h: number;
  parts: ArtPart[];
  className?: string;
}) {
  const [markup, setMarkup] = useState<string | null>(null);
  const [ref, seen] = useInViewOnce<HTMLSpanElement>(0.2);
  const host = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(src)
      .then((r) => (r.ok ? r.text() : Promise.reject()))
      .then((text) => {
        if (!cancelled && /^\s*(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(text) && !/<script/i.test(text)) setMarkup(text);
      })
      .catch(() => {
        /* stays a static image */
      });
    return () => {
      cancelled = true;
    };
  }, [src]);

  // Tag (and where needed, wrap) the parts once the inline SVG is in the DOM.
  useEffect(() => {
    const svg = host.current?.querySelector("svg");
    // Tag once: effects can run twice in development, and wrapping again would shift the shape order.
    if (!svg || svg.dataset.tagged) return;
    svg.dataset.tagged = "true";
    svg.removeAttribute("width");
    svg.removeAttribute("height");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const shapes = Array.from(svg.querySelectorAll(SHAPES));
    for (const part of parts) {
      const nodes = part.idx.map((i) => shapes[i]).filter(Boolean);
      if (nodes.length === 0) continue;
      const siblings = nodes.every((n) => n.parentNode === nodes[0].parentNode);
      if (part.wrap && siblings) {
        const group = document.createElementNS(SVG_NS, "g");
        group.setAttribute("class", part.cls);
        nodes[0].parentNode!.insertBefore(group, nodes[0]);
        for (const n of nodes) group.appendChild(n);
      } else {
        for (const n of nodes) n.classList.add(...part.cls.split(" "));
      }
    }
  }, [markup, parts]);

  return (
    <span ref={ref} data-live={seen} className={`art live-art block ${className}`} aria-hidden>
      {markup ? (
        <span ref={host} className="block [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: markup }} />
      ) : (
        <Image src={src} width={w} height={h} alt="" unoptimized draggable={false} className="block h-auto w-full select-none" />
      )}
    </span>
  );
}

/* ───────────── Part maps for the four scenes ───────────── */

// Property Agreement: the signed document floats; its lines write in, then the signature.
export const PROPERTY_AGREEMENT: ArtPart[] = [
  { idx: [1], cls: "a-float", wrap: true },
  ...[4, 5, 6, 7, 8, 9, 10, 11].map((i, n) => ({ idx: [i], cls: `a-write a-n${n}` })),
  { idx: [12], cls: "a-write a-n0" },
  { idx: [13], cls: "a-sign" },
];

// Agreement: the document behind the handshake sways gently and gets signed.
export const HANDSHAKE: ArtPart[] = [
  { idx: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17], cls: "a-float a-float-slow", wrap: true },
  ...[9, 10, 11, 12, 13, 14, 15, 16].map((i, n) => ({ idx: [i], cls: `a-write a-n${n}` })),
  { idx: [17], cls: "a-sign" },
];

// House searching: the magnifier pans across the house, inspecting it.
export const HOUSE_SEARCH: ArtPart[] = [{ idx: [22, 23, 24, 25, 26], cls: "a-scan", wrap: true }];

// Sweet home: the sun rises and glows, smoke curls from the chimney, the trees sway.
export const SWEET_HOME: ArtPart[] = [
  { idx: [6], cls: "a-sun", wrap: true },
  { idx: [7], cls: "a-smoke", wrap: true },
  { idx: [12], cls: "a-sway", wrap: true },
  { idx: [16], cls: "a-sway a-sway-late", wrap: true },
];
