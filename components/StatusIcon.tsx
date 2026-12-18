import type { ReactNode } from "react";
import type { Status } from "@/lib/engine";

// Simple inline icons (BRIEF 9: no icon library). Always shown with text,
// never colour alone. Decorative: the text next to them carries the meaning.
const PATHS: Record<Status, ReactNode> = {
  // Tick
  APPROVED: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  // Tick with a question mark
  APPROVED_RATE_UNKNOWN: (
    <>
      <path d="M2.5 13l3.5 3.5 7-8" />
      <path d="M15.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7" />
      <path d="M18 17.5v.5" />
    </>
  ),
  // Warning triangle
  AMOUNT_DIFFERS: (
    <>
      <path d="M12 3.5L2 20.5h20z" />
      <path d="M12 10v4.5" />
      <path d="M12 17.5v.5" />
    </>
  ),
  // Stop sign
  PROHIBITED: (
    <>
      <path d="M8.3 2.5h7.4l5.8 5.8v7.4l-5.8 5.8H8.3l-5.8-5.8V8.3z" />
      <path d="M7.5 12h9" />
    </>
  ),
  // Magnifying glass
  NOT_ON_LIST: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5l5.5 5.5" />
    </>
  ),
  // Question mark in a circle
  UNSURE: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7" />
      <path d="M12 17v.5" />
    </>
  ),
};

export function StatusIcon({ status, className = "" }: { status: Status; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="32"
      height="32"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {PATHS[status]}
    </svg>
  );
}
