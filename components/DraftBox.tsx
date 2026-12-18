"use client";

import { useState } from "react";
import type { DraftText } from "@/lib/cases";
import { useI18n } from "@/lib/i18n/provider";
import { draftText, mailtoLink, whatsappLink } from "@/lib/report";

type CopyState = "idle" | "copied" | "failed";

/** Copy text: the Clipboard API, or a hidden text box for older phones. */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the older way.
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

/**
 * One drafted message with Copy, WhatsApp and (optionally) Email buttons.
 * `email` is the office address from the data file, or null.
 */
export function DraftBox({
  label,
  lang,
  draft,
  note,
  email,
  showEmail = true,
  testId,
}: {
  label: string;
  lang: "en" | "yo";
  draft: DraftText;
  note?: string;
  email?: string | null;
  showEmail?: boolean;
  testId?: string;
}) {
  const { t } = useI18n();
  const [copy, setCopy] = useState<CopyState>("idle");

  const onCopy = async () => {
    setCopy((await copyText(draftText(draft))) ? "copied" : "failed");
  };

  return (
    <section
      data-testid={testId}
      className="flex flex-col gap-3 rounded-lg border border-line bg-white p-4"
    >
      <h3 className="text-lg font-bold">{label}</h3>
      <div lang={lang} className="flex flex-col gap-2 rounded-lg bg-[#f4f6f8] p-3">
        <p className="text-base font-bold break-words" data-part="subject">
          {draft.subject}
        </p>
        <p className="text-base break-words whitespace-pre-wrap" data-part="body">
          {draft.body}
        </p>
      </div>
      {note && <p className="text-base font-semibold text-amber">{note}</p>}
      <div className="grid grid-cols-1 gap-2">
        <button
          type="button"
          onClick={onCopy}
          className="flex min-h-12 w-full items-center justify-center rounded-lg bg-teal px-4 text-lg font-bold text-white"
        >
          {copy === "copied" ? t("report.copied") : t("report.copy")}
        </button>
        <a
          href={whatsappLink(draft)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-12 w-full items-center justify-center rounded-lg border-2 border-teal bg-white px-4 text-lg font-bold text-teal"
        >
          {t("report.whatsapp")}
        </a>
        {showEmail && (
          <a
            href={mailtoLink(draft, email ?? null)}
            className="flex min-h-12 w-full items-center justify-center rounded-lg border-2 border-teal bg-white px-4 text-lg font-bold text-teal"
          >
            {t("report.email")}
          </a>
        )}
      </div>
      <p role="status" aria-live="polite" className="text-base">
        {copy === "copied" ? t("report.copied") : copy === "failed" ? t("report.copy_failed") : ""}
      </p>
    </section>
  );
}
