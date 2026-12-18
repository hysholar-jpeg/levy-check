"use client";

import type { ReactNode } from "react";

/** A big answer button (BRIEF 9: big buttons, not dropdowns; at least 48px). */
export function ChoiceButton({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`flex min-h-14 w-full items-center rounded-lg border-2 px-4 py-3 text-left text-lg font-semibold ${
        selected
          ? "border-teal bg-teal text-white"
          : "border-line bg-white text-navy hover:border-teal"
      }`}
    >
      {children}
    </button>
  );
}
