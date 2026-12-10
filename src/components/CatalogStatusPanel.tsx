import React from "react";
import { Link } from "react-router-dom";
import type { CatalogLoadState } from "../lib/publicCatalogFetch";

interface CatalogStatusPanelProps {
  state: Exclude<CatalogLoadState, "ready">;
  onRetry?: () => void;
  /** Render the heading as the page's h1 (used when the panel is the whole page). */
  asPageHeading?: boolean;
}

/**
 * Shown in place of the style list while it loads, when it fails to load,
 * or when no styles are published. Always gives the shopper a next step.
 */
export default function CatalogStatusPanel({ state, onRetry, asPageHeading = false }: CatalogStatusPanelProps) {
  const Heading = asPageHeading ? "h1" : "p";

  if (state === "loading") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="bg-white border border-[#1C1917]/15 rounded-2xl p-8 sm:p-10 text-center max-w-xl mx-auto space-y-4"
      >
        <div className="mx-auto h-8 w-8 rounded-full border-2 border-[#1C1917]/15 border-t-[#008080] animate-spin" aria-hidden="true" />
        <Heading className="font-serif text-xl sm:text-2xl text-[#1C1917]">Gathering the studio's styles…</Heading>
      </div>
    );
  }

  const isError = state === "error";

  return (
    <div
      role={isError ? "alert" : "status"}
      className="bg-white border border-[#1C1917]/15 rounded-2xl p-8 sm:p-10 text-center max-w-xl mx-auto space-y-4"
    >
      <Heading className="font-serif text-xl sm:text-2xl text-[#1C1917]">
        {isError ? "We couldn't load the styles just now" : "New styles are on the hook"}
      </Heading>
      <p className="text-sm text-[#1C1917]/80 leading-relaxed">
        {isError
          ? "This is usually a brief connection hiccup. Try again, or send the studio a note and we'll start your piece together."
          : "The next round of silhouettes is being finished in the studio. Send a note and we'll help you plan a custom piece."}
      </p>
      <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
        {isError && onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#1C1917] text-[#FAF8F5] text-xs font-mono uppercase tracking-widest font-semibold hover:bg-[#008080] transition-colors min-h-[44px]"
          >
            Try again
          </button>
        )}
        <Link
          to="/contact"
          className="inline-flex items-center justify-center px-6 py-3 rounded-xl border border-[#1C1917]/25 text-[#1C1917] text-xs font-mono uppercase tracking-widest font-semibold hover:border-[#008080] hover:text-[#008080] transition-colors min-h-[44px]"
        >
          Message the studio
        </Link>
      </div>
    </div>
  );
}
