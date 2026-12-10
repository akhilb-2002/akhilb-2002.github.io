"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, X } from "lucide-react";
import { Portfolio } from "@/data/portfolio";
import { PortfolioMedia } from "@/components/portfolio-media";

const TRANSITION_MS = 300;

const linkifyHtml = (html: string) =>
  html.replace(
    /<a /g,
    '<a target="_blank" rel="noopener noreferrer" class="underline text-zinc-900 hover:text-zinc-600 transition-colors duration-300" '
  );

function ModalLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group inline-flex items-center gap-2 text-xs text-zinc-500 hover:text-zinc-900 transition-colors duration-300"
    >
      <ArrowUpRight
        size={12}
        className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-300"
      />
      <span className="tracking-wider uppercase">{label}</span>
    </a>
  );
}

export function PortfolioModal({
  portfolio,
  onClose,
}: {
  portfolio: Portfolio | null;
  onClose: () => void;
}) {
  // Keep the last project rendered while the close animation plays.
  const [shown, setShown] = useState<Portfolio | null>(null);
  const [visible, setVisible] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (portfolio) {
      returnFocusRef.current = document.activeElement as HTMLElement | null;
      setShown(portfolio);
      const raf = requestAnimationFrame(() =>
        requestAnimationFrame(() => setVisible(true))
      );
      return () => cancelAnimationFrame(raf);
    }
    setVisible(false);
    const t = setTimeout(() => {
      setShown(null);
      returnFocusRef.current?.focus?.();
    }, TRANSITION_MS);
    return () => clearTimeout(t);
  }, [portfolio]);

  // Lock page scroll (without layout shift) and close on Escape while open.
  useEffect(() => {
    if (!shown) return;
    const { body, documentElement } = document;
    const scrollbar = window.innerWidth - documentElement.clientWidth;
    const prevOverflow = body.style.overflow;
    const prevPadding = body.style.paddingRight;
    body.style.overflow = "hidden";
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    closeButtonRef.current?.focus({ preventScroll: true });

    return () => {
      body.style.overflow = prevOverflow;
      body.style.paddingRight = prevPadding;
      window.removeEventListener("keydown", onKey);
    };
  }, [shown, onClose]);

  if (!shown || typeof document === "undefined") return null;

  const images = [
    ...(shown.imageUrl
      ? [{ src: shown.imageUrl, caption: undefined, poster: shown.imagePoster }]
      : []),
    ...(shown.gallery ?? []),
  ];
  const learnings = shown.learnings ?? [];
  const isDev = process.env.NODE_ENV === "development";

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8"
      role="dialog"
      aria-modal="true"
      data-lenis-prevent
      aria-labelledby="portfolio-modal-title"
    >
      {/* Blurred backdrop */}
      <div
        className={`absolute inset-0 bg-zinc-900/20 backdrop-blur-md transition-opacity ease-out ${
          visible ? "opacity-100" : "opacity-0"
        }`}
        style={{ transitionDuration: `${TRANSITION_MS}ms` }}
        onClick={onClose}
      />

      {/* Window */}
      <div
        className={`relative w-full max-w-5xl max-h-[88vh] bg-white rounded-2xl shadow-2xl ring-1 ring-zinc-900/5 overflow-y-auto md:overflow-hidden flex flex-col md:flex-row transition-all ease-out ${
          visible
            ? "opacity-100 translate-y-0 scale-100"
            : "opacity-0 translate-y-4 scale-[0.98]"
        }`}
        style={{ transitionDuration: `${TRANSITION_MS}ms` }}
      >
        <button
          ref={closeButtonRef}
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 z-10 p-2 rounded-full text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors duration-300"
        >
          <X size={18} />
        </button>

        {/* Left: pictures */}
        <div className="md:w-1/2 shrink-0 bg-white border-b md:border-b-0 md:border-r border-zinc-200 p-6 md:overflow-y-auto space-y-6">
          {images.map((img, i) => (
            <figure key={img.src + i} className="space-y-2">
              <a
                href={img.src}
                target="_blank"
                rel="noopener noreferrer"
                title="Open full size"
                className="block rounded-lg overflow-hidden cursor-zoom-in ring-1 ring-transparent hover:ring-zinc-300 transition-shadow duration-300"
              >
                <PortfolioMedia
                  src={img.src}
                  poster={"poster" in img ? img.poster : undefined}
                  alt={img.caption ?? shown.title}
                  width={1200}
                  height={900}
                  className="w-full h-auto rounded-lg"
                />
              </a>
              {img.caption && (
                <figcaption className="text-xs text-zinc-500 italic">
                  {img.caption}
                </figcaption>
              )}
            </figure>
          ))}
          {isDev && !shown.gallery?.length && (
            <div className="rounded-lg border border-dashed border-zinc-300 p-8 text-center text-xs text-zinc-400">
              Space for more pictures: add them to <code>gallery</code> in
              src/data/portfolio.ts
              <br />
              (this note only shows in dev)
            </div>
          )}
        </div>

        {/* Right: text */}
        <div className="flex-1 md:overflow-y-auto p-6 md:p-10 md:pt-12">
          {shown.technologies && (
            <div className="flex gap-2 mb-4 flex-wrap">
              {shown.technologies.map((tech) => (
                <span
                  key={tech}
                  className="text-xs text-zinc-600 px-2 py-1 bg-zinc-100 rounded-full"
                >
                  {tech}
                </span>
              ))}
            </div>
          )}

          <h2
            id="portfolio-modal-title"
            className="font-serif text-xl leading-snug mb-4 pr-8"
          >
            {shown.title}
          </h2>

          <div className="flex gap-6 mb-10">
            {shown.projectUrl && (
              <ModalLink href={shown.projectUrl} label="Project" />
            )}
            {shown.reportUrl && (
              <ModalLink href={shown.reportUrl} label="Report" />
            )}
            {shown.paperUrl && (
              <ModalLink href={shown.paperUrl} label="Paper" />
            )}
            {shown.codeUrl && <ModalLink href={shown.codeUrl} label="Code" />}
          </div>

          <section className="mb-10">
            <h3 className="font-serif text-xs tracking-wide uppercase text-zinc-500 mb-3">
              Abstract
            </h3>
            <p
              className="font-serif text-sm leading-relaxed text-zinc-700"
              dangerouslySetInnerHTML={{ __html: linkifyHtml(shown.description) }}
            />
          </section>

          {learnings.length > 0 && (
            <section>
              <h3 className="font-serif text-xs tracking-wide uppercase text-zinc-500 mb-3">
                Learnings
              </h3>
              <ul className="list-disc pl-5 space-y-2 font-serif text-sm leading-relaxed text-zinc-700 marker:text-zinc-400">
                {learnings.map((item, i) => (
                  <li key={i} dangerouslySetInnerHTML={{ __html: linkifyHtml(item) }} />
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
