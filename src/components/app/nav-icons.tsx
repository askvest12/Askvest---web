type P = { className?: string };
const s = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const HomeIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...s}>
    <path d="M3.5 10.5 12 3.8l8.5 6.7V19a1.5 1.5 0 0 1-1.5 1.5h-4v-6h-6v6H5A1.5 1.5 0 0 1 3.5 19z" />
  </svg>
);
export const CompassIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...s}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="m15.5 8.5-2 5-5 2 2-5z" />
  </svg>
);
export const PieIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...s}>
    <path d="M12 3.5V12h8.5A8.5 8.5 0 1 1 12 3.5z" />
    <path d="M15 3.8a8.5 8.5 0 0 1 5.2 5.2H15z" />
  </svg>
);
export const ProfileIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...s}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
  </svg>
);
export const BookmarkIcon = ({ className, filled }: P & { filled?: boolean }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...s} fill={filled ? "currentColor" : "none"}>
    <path d="M6.5 3.5h11v17L12 16.5l-5.5 4z" />
  </svg>
);
export const EyeIcon = ({ className, off }: P & { off?: boolean }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...s}>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="m4 4 16 16" />}
  </svg>
);
export const ChartBarsIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...s}>
    <path d="M5 20V12M10 20V6M15 20v-9M20 20V4" />
  </svg>
);
export const CapIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...s}>
    <path d="m2.5 9 9.5-4.5L21.5 9 12 13.5z" />
    <path d="M6.5 11v4.5c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3V11" />
  </svg>
);

const I = ({ className, d, children }: P & { d?: string; children?: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...s}>
    {d && <path d={d} />}
    {children}
  </svg>
);
export const HeadsetIcon = (p: P) => <I {...p} d="M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z" />;
export const BellIcon = (p: P) => <I {...p} d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" />;
export const PlusIcon = (p: P) => <I {...p} d="M12 5v14M5 12h14" />;
export const GiftSmallIcon = (p: P) => <I {...p} d="M4 10h16v3H4zM5.5 13h13v7h-13zM12 10v10M12 10C9.5 10 8 8.8 8 7.5S9 5 10.3 5.6 12 10 12 10zm0 0c2.5 0 4-1.2 4-2.5S15 5 13.7 5.6 12 10 12 10z" />;
export const ArrowInIcon = (p: P) => <I {...p} d="M17 7 7 17M7 9v8h8" />;
export const TrendUpIcon = (p: P) => <I {...p} d="m3.5 16 6-6 4 4 7-7M15 7h5.5v5.5" />;
export const TrendDownIcon = (p: P) => <I {...p} d="m3.5 8 6 6 4-4 7 7M15 17h5.5v-5.5" />;
export const WalletIcon = (p: P) => <I {...p} d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3M4 7.5V17a2 2 0 0 0 2 2h13a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1H6.5A2.5 2.5 0 0 1 4 7.5zM16 13.5h1.5" />;
export const NewsIcon = (p: P) => <I {...p} d="M5 4.5h11v15H6.5A1.5 1.5 0 0 1 5 18zM16 8h3v10a1.5 1.5 0 0 1-3 0M8 8h5M8 11.5h5M8 15h3" />;
export const ShieldIcon = (p: P) => <I {...p} d="M12 3.5 5 6v5.5c0 4.2 3 7.4 7 9 4-1.6 7-4.8 7-9V6zM9 12l2 2 4-4" />;
export const LockSmallIcon = (p: P) => <I {...p} d="M6.5 10.5h11v9h-11zM8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />;
export const DollarIcon = (p: P) => <I {...p} d="M12 3.5v17M16 7.5c-.8-1.3-2.2-2-4-2-2.2 0-3.8 1.2-3.8 3s1.6 2.5 3.8 3 3.8 1.3 3.8 3.2-1.6 3.3-3.8 3.3c-1.9 0-3.4-.8-4.2-2.3" />;
export const DocIcon = (p: P) => <I {...p} d="M7 3.5h7l4 4v13H7zM14 3.5v4h4M9.5 12h6M9.5 15.5h6" />;
export const InfoCircleIcon = (p: P) => <I {...p} d="M12 11v5.5M12 7.8v.2"><circle cx="12" cy="12" r="8.5" /></I>;
export const LogoutIcon = (p: P) => <I {...p} d="M14 4.5H6.5v15H14M10.5 12H20M16.5 8.5 20 12l-3.5 3.5" />;
export const ChevronRightIcon = (p: P) => <I {...p} d="m9.5 6 6 6-6 6" />;
export const GearIcon = (p: P) => <I {...p} d="M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 13.5l1.6 1.2-1.8 3.1-1.9-.7a7 7 0 0 1-1.7 1l-.3 2h-3.6l-.3-2a7 7 0 0 1-1.7-1l-1.9.7-1.8-3.1 1.6-1.2a7 7 0 0 1 0-3l-1.6-1.2 1.8-3.1 1.9.7a7 7 0 0 1 1.7-1l.3-2h3.6l.3 2a7 7 0 0 1 1.7 1l1.9-.7 1.8 3.1-1.6 1.2a7 7 0 0 1 0 3z" />;
export const CalendarIcon = (p: P) => <I {...p} d="M5 6.5h14v13H5zM5 10.5h14M9 4v4M15 4v4" />;
export const SearchIcon = (p: P) => <I {...p} d="m20 20-4.2-4.2"><circle cx="11" cy="11" r="6.5" /></I>;
export const SendIcon = (p: P) => <I {...p} d="M20.5 3.5 10 14M20.5 3.5 14 20.5l-4-6.5-6.5-4z" />;
export const BulbIcon = (p: P) => <I {...p} d="M9.5 17.5h5M10 20.5h4M8 13.5a5.5 5.5 0 1 1 8 0c-.8.8-1.5 1.8-1.5 3h-5c0-1.2-.7-2.2-1.5-3z" />;
export const CheckSmallIcon = (p: P) => <I {...p} d="m5.5 12.5 4 4 9-9" />;
export const ClockSmallIcon = (p: P) => <I {...p} d="M12 7.5V12l3 2"><circle cx="12" cy="12" r="8.5" /></I>;
export const RefreshIcon = (p: P) => <I {...p} d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4" />;
export const RocketIcon = (p: P) => <I {...p} d="M14 4.5c3 0 5.5 2.5 5.5 5.5L13 16.5 7.5 11zM7.5 11 5 11l-1.5 2.5 3 .5M13 16.5v2.5L10.5 20.5 10 17.5M6.5 17.5 4.5 19.5M15.5 8.5h.01" />;
