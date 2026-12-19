import React from 'react';
import { BrandLockup } from './brand';
import { LiveBackground } from './motion';
import type { RestaurantStatus, StaffRole } from '../types';
import { currentLang, LangSwitch, useT } from '../lib/i18n';

export function TopBar({ children }: { children?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-40 border-b border-gold-hair bg-ink/70 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex min-h-[68px] max-w-[1320px] flex-wrap items-center gap-x-6 gap-y-3 px-6 py-3 sm:px-8">
        <BrandLockup />
        {children}
        <LangSwitch className="ml-auto" />
      </div>
    </header>
  );
}

/** Page heading for owner and admin pages: a quiet panel lit from one side. */
export function HeroBand({ detail, title, children }: { detail?: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="panel relative isolate flex min-h-[170px] flex-wrap items-end justify-between gap-4 overflow-hidden px-8 pb-7 pt-9">
      <LiveBackground kind="silk" className="opacity-80" />
      <div className="flex flex-col gap-2.5 dn-rise">
        <h1 className="t-page">{title}</h1>
        {detail && <span className="text-[15px] text-muted">{detail}</span>}
      </div>
      {children}
    </div>
  );
}

const STATUS_STYLES: Record<RestaurantStatus, string> = {
  pending: 'bg-warn-bg text-warn',
  approved: 'bg-ok-bg text-ok',
  suspended: 'bg-danger-bg text-danger',
  rejected: 'bg-danger-bg text-danger',
};

export function StatusBadge({ status }: { status: RestaurantStatus }) {
  const t = useT();
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1.5 text-xs font-medium capitalize ${STATUS_STYLES[status]}`}>
      {t(status)}
    </span>
  );
}

export const ROLE_LABELS: Record<StaffRole, string> = {
  owner: 'Owner', manager: 'Manager', waiter: 'Waiter', chef: 'Chef', cashier: 'Cashier', host: 'Host',
};

/** Small line icons in the same 1.6 stroke as the rail, in place of text glyphs. */
const GLYPHS = {
  'arrow-left': <path d="M19 12H5M11 6l-6 6 6 6" />,
  'arrow-right': <path d="M5 12h14M13 6l6 6-6 6" />,
  'chevron-left': <path d="m15 6-6 6 6 6" />,
  'chevron-right': <path d="m9 6 6 6-6 6" />,
  check: <path d="m5 12.5 4.5 4.5L19 7" />,
  alert: <path d="M12 6v7M12 17.5v.5" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
};

export function Glyph({ name, className = 'h-4 w-4' }: { name: keyof typeof GLYPHS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`inline-block flex-none ${className}`} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      {GLYPHS[name]}
    </svg>
  );
}

/** Shows an error. Messages from the server are in English and are translated here when Bangla has them. */
export function ErrorNote({ message }: { message: string | null }) {
  const t = useT();
  if (!message) return null;
  return <p role="alert" className="m-0 rounded-xl border border-ember/40 bg-danger-bg px-3.5 py-2.5 text-sm text-danger">{t(message)}</p>;
}

export function Initials({ name }: { name: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join('');
  return (
    <span aria-hidden="true" className="flex h-10 w-10 flex-none items-center justify-center rounded-full border border-line bg-raised text-[13px] font-medium">
      {initials || '·'}
    </span>
  );
}

/** 12 Dec, 7:40 pm; in Bangla the month name is Bangla and the digits stay Latin, as on receipts. */
export function formatDate(iso: string) {
  const locale = currentLang() === 'bn' ? 'bn-BD-u-nu-latn' : 'en-GB';
  return new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}
