import React from 'react';
import { BrandLockup } from './brand';
import type { RestaurantStatus, StaffRole } from '../types';

export function TopBar({ children }: { children?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-40 border-b border-gold-hair bg-ink/70 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex min-h-[68px] max-w-[1320px] flex-wrap items-center gap-x-6 gap-y-3 px-6 py-3 sm:px-8">
        <BrandLockup />
        {children}
      </div>
    </header>
  );
}

/** Page heading for owner and admin pages: a quiet panel lit from one side. */
export function HeroBand({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="panel relative isolate flex min-h-[170px] flex-wrap items-end justify-between gap-4 overflow-hidden px-8 pb-7 pt-9">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10"
        style={{ background: 'radial-gradient(ellipse 60% 140% at 85% 30%, rgb(168 52 62 / 0.28) 0%, transparent 60%), radial-gradient(ellipse 40% 90% at 60% 110%, rgb(226 189 134 / 0.12) 0%, transparent 70%)' }} />
      <div className="flex flex-col gap-2.5 dn-rise">
        <span className="eyebrow">{eyebrow}</span>
        <h1 className="m-0 font-display text-5xl font-light leading-none sm:text-[56px]">{title}</h1>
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
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1.5 text-xs font-semibold capitalize ${STATUS_STYLES[status]}`}>
      {status}
    </span>
  );
}

export const ROLE_LABELS: Record<StaffRole, string> = {
  owner: 'Owner', manager: 'Manager', waiter: 'Waiter', chef: 'Chef', cashier: 'Cashier', host: 'Host',
};

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return <p role="alert" className="m-0 rounded-xl border border-ember/40 bg-danger-bg px-3.5 py-2.5 text-sm text-danger">{message}</p>;
}

export function Initials({ name }: { name: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join('');
  return (
    <span aria-hidden="true" className="flex h-10 w-10 flex-none items-center justify-center rounded-full border border-line bg-raised text-[13px] font-medium">
      {initials || '·'}
    </span>
  );
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}
