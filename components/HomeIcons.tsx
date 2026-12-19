import type { ReactNode } from "react";

// Small inline icons for the home screen (BRIEF 9: no icon library, no image
// files). Decorative: the text next to each icon carries the meaning.

function Icon({ children, className = "h-6 w-6" }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {children}
    </svg>
  );
}

type IconProps = { className?: string };

export const ClipboardCheckIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="9" y="3" width="6" height="4" rx="1" />
    <path d="M9 5H6.5A1.5 1.5 0 0 0 5 6.5v13A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-13A1.5 1.5 0 0 0 17.5 5H15" />
    <path d="M8.5 13.5l2.5 2.5 4.5-5" />
  </Icon>
);

export const CameraIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3.5 8.5A1.5 1.5 0 0 1 5 7h2.5l1.5-2h6l1.5 2H19a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z" />
    <circle cx="12" cy="13" r="3.5" />
  </Icon>
);

export const FolderIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3.5 7A1.5 1.5 0 0 1 5 5.5h4l2 2h8A1.5 1.5 0 0 1 20.5 9v9a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18z" />
  </Icon>
);

export const ChevronIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M9 5l7 7-7 7" />
  </Icon>
);

export const ChatIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 4.5h14A1.5 1.5 0 0 1 20.5 6v9a1.5 1.5 0 0 1-1.5 1.5h-8L6.5 20v-3.5H5A1.5 1.5 0 0 1 3.5 15V6A1.5 1.5 0 0 1 5 4.5z" />
    <path d="M8 9.5h8M8 12.5h5" />
  </Icon>
);

export const RuleCheckIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M13.5 3.5H6.5a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-11z" />
    <path d="M13.5 3.5v5h5" />
    <path d="M9 14.5l2 2 4-4.5" />
  </Icon>
);

export const SendIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M20.5 3.5l-17 7 7 3 3 7z" />
    <path d="M20.5 3.5l-10 10" />
  </Icon>
);

export const ScalesIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 4v16M8 20h8M5 7.5h14" />
    <path d="M5 7.5l-2.5 6a2.5 2.5 0 0 0 5 0zM19 7.5l-2.5 6a2.5 2.5 0 0 0 5 0z" />
  </Icon>
);

export const LockIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="5" y="10.5" width="14" height="10" rx="1.5" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2" />
  </Icon>
);

export const OfflineIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M2.5 8.5a14 14 0 0 1 19 0M5.5 12a9.5 9.5 0 0 1 13 0M8.5 15.5a5 5 0 0 1 7 0M12 19h.01M3.5 3.5l17 17" />
  </Icon>
);

export const GlobeIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M3.5 12h17M12 3.5c-3.3 4.5-3.3 12.5 0 17M12 3.5c3.3 4.5 3.3 12.5 0 17" />
  </Icon>
);

export const ShieldIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z" />
    <path d="M12 8.5v4M12 15.5v.5" />
  </Icon>
);

export const InfoIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5.5M12 7.5v.5" />
  </Icon>
);

export const WarningIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 3.5L2 20.5h20z" />
    <path d="M12 10v4.5M12 17.5v.5" />
  </Icon>
);

/** Hero picture: a receipt with a naira sign and a tick. Decorative. */
export function ReceiptArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 124 136" aria-hidden="true" focusable="false" className={className}>
      <circle cx="58" cy="62" r="56" fill="#0F766E" opacity=".35" />
      <path
        d="M22 12h64a6 6 0 0 1 6 6v100l-7.6-6-7.6 6-7.6-6-7.6 6-7.6-6-7.6 6-7.6-6-7.6 6-7.6-6-7.6 6V18a6 6 0 0 1 6-6z"
        fill="#fff"
      />
      <g fill="none" stroke="#0E2238" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M43 62V30l22 32V30" />
        <path d="M36 42h36M36 50h36" strokeWidth="3.5" />
      </g>
      <path d="M30 80h48M30 93h30" stroke="#E4E7EC" strokeWidth="5" strokeLinecap="round" />
      <circle cx="98" cy="108" r="20" fill="#0F766E" stroke="#0E2238" strokeWidth="4" />
      <path
        d="M88.5 108.5l6.5 6.5 12.5-13.5"
        fill="none"
        stroke="#fff"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
