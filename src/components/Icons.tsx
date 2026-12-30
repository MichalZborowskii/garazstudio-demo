import type { ReactNode, SVGProps } from 'react';

type IconProps = Omit<SVGProps<SVGSVGElement>, 'children'>;

function createIcon(paths: ReactNode) {
  return function Icon(props: IconProps) {
    return (
      <svg
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        {...props}
      >
        {paths}
      </svg>
    );
  };
}

export const GateIcon = createIcon(
  <>
    <path d="M3 20V9l9-5 9 5v11" />
    <path d="M7 20v-8h10v8M7 15h10M7 17.5h10" />
  </>,
);
export const RoofOffIcon = createIcon(
  <>
    <path d="M4 20v-8h16v8" />
    <path d="M3 8.5 12 4l9 4.5" strokeDasharray="2.4 2.6" />
  </>,
);
export const CarIcon = createIcon(
  <>
    <path d="M3 16v-3.5l2.2-.8L7.5 8h7l3 3.6 3.5 1V16h-2" />
    <path d="M9 16h6M3 16h2" />
    <circle cx="7" cy="16.5" r="1.9" />
    <circle cx="17" cy="16.5" r="1.9" />
  </>,
);
export const RulerIcon = createIcon(<path d="M3 15.5 15.5 3 21 8.5 8.5 21zM7 11.5l2 2M10 8.5l3 3M13 5.5l2 2" />);
export const ChevronIcon = createIcon(<path d="m6 15 6-6 6 6" />);
export const PlusIcon = createIcon(<path d="M12 5v14M5 12h14" />);
export const MenuIcon = createIcon(<path d="M4 7h16M4 12h16M4 17h16" />);
export const MoreIcon = createIcon(
  <>
    <circle cx="5" cy="12" r="1.4" />
    <circle cx="12" cy="12" r="1.4" />
    <circle cx="19" cy="12" r="1.4" />
  </>,
);
export const CloseIcon = createIcon(<path d="M6 6l12 12M18 6 6 18" />);
export const UploadIcon = createIcon(<path d="M12 16V5M7.5 9 12 4.5 16.5 9M4 16v3.5h16V16" />);
export const DownloadIcon = createIcon(<path d="M12 4v11M7.5 11 12 15.5 16.5 11M4 16v3.5h16V16" />);
export const PencilIcon = createIcon(<path d="M4 20l1-4L16.5 4.5l3 3L8 19zM14 7l3 3" />);
export const PrintIcon = createIcon(<path d="M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z" />);
export const CheckIcon = createIcon(<path d="m5 12.5 4.5 4.5L19 7.5" />);
export const InfoIcon = createIcon(
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5M12 8v.1" />
  </>,
);
export const MoveIcon = createIcon(
  <path d="M12 3v18M3 12h18M9.5 5.5 12 3l2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5" />,
);
export const CopyIcon = createIcon(<path d="M9 9h11v11H9zM5 15H4V4h11v1" />);

export const TrashIcon = createIcon(<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10.5 10.5v5.5M13.5 10.5v5.5" />);
export const PlanIcon = createIcon(<path d="M4 4h16v16h-4M10 20H4V4M10 20a6 6 0 0 1 6-6v6" />);
export const LinkIcon = createIcon(
  <path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" />,
);

/** Spad w przód i w tył widać z boku garażu: front jest po lewej stronie ikony. */
export const RoofRearIcon = createIcon(<path d="M4 19V7l16 4v8zM2.5 6.6l19 4.8M4 14h3v5" />);
export const RoofFrontIcon = createIcon(<path d="M4 19v-8l16-4v12zM2.5 11.4l19-4.8M4 14h3v5" />);
/** Spad w bok widać od frontu, z bramą pośrodku. */
export const RoofRightIcon = createIcon(<path d="M4 19V7l16 4v8zM2.5 6.6l19 4.8M8 19v-5h8v5" />);
export const RoofLeftIcon = createIcon(<path d="M4 19v-8l16-4v12zM2.5 11.4l19-4.8M8 19v-5h8v5" />);
export const RoofGableSideIcon = createIcon(<path d="M4 19v-8h16v8zM2.5 11 6 5h12l3.5 6zM8 19v-5h8v5" />);
export const RoofGableIcon = createIcon(<path d="M4 19v-8l8-5 8 5v8zM2.5 12 12 6l9.5 6M8 19v-5h8v5" />);
export const RoofHiddenIcon = createIcon(<path d="M4 19V7h16v12zM3 7h18V4.5H3zM8 19v-6h8v6" />);

export const GateSectionalIcon = createIcon(<path d="M4 20V5h16v15M4 9h16M4 13h16M4 17h16" />);
export const GateUpIcon = createIcon(<path d="M4 20V5h16v15M4 11h16l-2.5 5h-11zM12 13.5v.1" />);
export const GateDoubleIcon = createIcon(<path d="M4 20V5h16v15M12 5v15M10 12.5v1.5M14 12.5v1.5" />);

export function LogoMark(props: IconProps) {
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" focusable="false" {...props}>
      <path d="M3 13 16 5l13 8v14H3z" fill="currentColor" />
      <path d="M8 16h16v3H8zM8 20.5h16v3H8zM8 25h16v2H8z" style={{ fill: 'var(--logo-accent, var(--accent))' }} />
    </svg>
  );
}
