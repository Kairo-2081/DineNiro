import React from 'react';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import type { PlatformStats, RestaurantStatus, RestaurantStatusChange, RestaurantSummary } from '../../types';
import { ErrorNote, formatDate, Glyph, HeroBand, Initials, StatusBadge, TopBar } from '../ui';
import { CountUp, Skeleton, useTabPill } from '../motion';
import { useT } from '../../lib/i18n';

const TABS: { status: RestaurantStatus; label: string }[] = [
  { status: 'pending', label: 'Pending' },
  { status: 'approved', label: 'Active' },
  { status: 'suspended', label: 'Suspended' },
  { status: 'rejected', label: 'Rejected' },
];

/** The moves an admin can make from each status. Rejecting and suspending need a reason. */
const ACTIONS: Record<RestaurantStatus, { to: RestaurantStatus; label: string; needsReason: boolean; primary?: boolean }[]> = {
  pending: [{ to: 'rejected', label: 'Reject', needsReason: true }, { to: 'approved', label: 'Approve', needsReason: false, primary: true }],
  approved: [{ to: 'suspended', label: 'Suspend', needsReason: true }],
  suspended: [{ to: 'approved', label: 'Reinstate', needsReason: false, primary: true }],
  rejected: [{ to: 'pending', label: 'Reopen', needsReason: false }],
};

function RestaurantCard({ restaurant, onChanged }: { restaurant: RestaurantSummary; onChanged: () => void }) {
  const t = useT();
  const [reasonFor, setReasonFor] = React.useState<RestaurantStatus | null>(null);
  const [reason, setReason] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const apply = async (to: RestaurantStatus, withReason = '') => {
    setBusy(true);
    setError(null);
    try {
      await api.setRestaurantStatus(restaurant.id, to, withReason);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change the status.');
      setBusy(false);
    }
  };

  const missing = [!restaurant.tradeLicenceNo && 'Trade licence', !restaurant.vatBin && 'VAT BIN'].filter(Boolean) as string[];

  return (
    <article className="panel dn-lift dn-spot relative isolate flex flex-col gap-4 overflow-hidden p-6">
      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="t-section">{restaurant.name}</h3>
            <StatusBadge status={restaurant.status} />
          </div>
          <p className="m-0 text-sm text-muted">
            {[restaurant.area, restaurant.city, restaurant.cuisine].filter(Boolean).join(' · ')} · {restaurant.phone}
          </p>
          <p className="m-0 text-sm text-muted">{restaurant.address}</p>
          <div className="flex flex-wrap gap-2 pt-1 text-xs font-medium">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 ${restaurant.tradeLicenceNo ? 'bg-ok-bg text-ok' : 'bg-warn-bg text-warn'}`}>
              <Glyph name={restaurant.tradeLicenceNo ? 'check' : 'alert'} className="h-3.5 w-3.5" />{restaurant.tradeLicenceNo ? t('Trade licence {no}', { no: restaurant.tradeLicenceNo }) : t('Trade licence missing')}
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 ${restaurant.vatBin ? 'bg-ok-bg text-ok' : 'bg-warn-bg text-warn'}`}>
              <Glyph name={restaurant.vatBin ? 'check' : 'alert'} className="h-3.5 w-3.5" />{restaurant.vatBin ? t('BIN {bin}', { bin: restaurant.vatBin }) : t('VAT BIN missing')}
            </span>
          </div>
          {restaurant.statusReason && <p className="m-0 text-sm text-danger">“{restaurant.statusReason}”</p>}
        </div>
        <div className="flex min-w-[170px] flex-col gap-1.5 text-xs text-faint">
          {t('Owner')}
          <span className="flex items-center gap-2.5 text-sm text-cream"><Initials name={restaurant.ownerName} />
            <span className="flex flex-col gap-1"><span className="font-medium">{restaurant.ownerName}</span><span className="text-xs text-muted">{restaurant.ownerEmail}</span></span>
          </span>
          <span className="pt-2">{t('Applied {date}', { date: formatDate(restaurant.createdAt) })} · {t('{n} staff', { n: restaurant.staffCount })}</span>
        </div>
      </div>

      <ErrorNote message={error} />
      {reasonFor ? (
        <form className="dn-rise flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void apply(reasonFor, reason.trim()); }}>
          <label className="field min-w-[260px] flex-1">
            {reasonFor === 'rejected' ? t('Reason (shown to the owner)') : t('Reason (shown to the owner and staff)')}
            <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} required autoFocus maxLength={1000} />
          </label>
          <button type="button" className="btn" onClick={() => { setReasonFor(null); setReason(''); }}>{t('Cancel')}</button>
          <button type="submit" className="btn btn-danger" disabled={busy || !reason.trim()}>{reasonFor === 'rejected' ? t('Confirm rejection') : t('Confirm suspension')}</button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {restaurant.status === 'pending' && missing.length > 0 && (
            <span className="mr-auto text-xs text-warn">{t('{items} not provided: check before approving.', { items: missing.map((m) => t(m)).join(t(' and ')) })}</span>
          )}
          {ACTIONS[restaurant.status].map((action) => (
            <button key={action.to} type="button" disabled={busy}
              className={`btn ${action.primary ? 'btn-gold' : action.needsReason ? 'btn-danger' : ''}`}
              onClick={() => (action.needsReason ? setReasonFor(action.to) : void apply(action.to))}>
              {t(action.label)}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

export function AdminConsole() {
  const t = useT();
  const { session, logout } = useAuth();
  const [tab, setTab] = React.useState<RestaurantStatus>('pending');
  const statusTabs = useTabPill(tab, 'line');
  const [stats, setStats] = React.useState<PlatformStats | null>(null);
  const [restaurants, setRestaurants] = React.useState<RestaurantSummary[] | null>(null);
  const [audit, setAudit] = React.useState<RestaurantStatusChange[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    try {
      const [nextStats, list, trail] = await Promise.all([api.platformStats(), api.restaurants(tab), api.auditTrail()]);
      setStats(nextStats);
      setRestaurants(list);
      setAudit(trail);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load restaurants.');
    }
  }, [tab]);

  React.useEffect(() => { setRestaurants(null); void load(); }, [load]);

  const count = (status: RestaurantStatus) => (stats ? stats[status] : 0);

  return (
    <div className="min-h-screen">
      <TopBar>
        <span className="rounded-full border border-line px-3 py-1.5 text-xs font-medium text-gold">{t('Platform admin')}</span>
        <span className="flex-1" />
        <span className="text-sm text-muted">{session?.account.name}</span>
        <button type="button" className="btn" onClick={() => void logout()}>{t('Sign out')}</button>
      </TopBar>

      <main className="mx-auto flex max-w-[1320px] flex-col gap-6 px-6 py-8 sm:px-8">
        <HeroBand title={t('Restaurant approvals')}>
          <div className="flex gap-8 text-right text-sm text-muted">
            <div><div className="font-mono text-2xl font-medium text-cream">{stats ? <CountUp value={stats.approved} /> : '–'}</div>{t('live restaurants')}</div>
            <div><div className="font-mono text-2xl font-medium text-cream">{stats ? <CountUp value={stats.activeStaff} /> : '–'}</div>{t('active staff')}</div>
          </div>
        </HeroBand>

        <ErrorNote message={error} />
        <div ref={statusTabs.ref} role="tablist" aria-label={t('Restaurant status')} className="dn-tabs flex flex-wrap gap-7 border-b border-gold-hair">
          {statusTabs.pill}
          {TABS.map((item) => (
            <button key={item.status} type="button" role="tab" aria-selected={tab === item.status} onClick={() => setTab(item.status)}
              className={`-mb-px flex min-h-11 cursor-pointer items-center gap-2 border-0 border-b-2 border-transparent bg-transparent px-1 text-sm font-medium transition-colors duration-300 ${tab === item.status ? 'text-cream' : 'text-muted hover:text-cream'}`}>
              {t(item.label)}
              <span className="rounded-full bg-raised px-2 py-0.5 font-mono text-xs text-gold">{count(item.status)}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-start gap-6">
          <section key={tab} aria-label={t('Restaurants')} className="dn-stagger flex min-w-0 flex-[999_1_620px] flex-col gap-3.5">
            {restaurants === null && <Skeleton rows={3} />}
            {restaurants?.length === 0 && (
              <p className="m-0 rounded-2xl border border-dashed border-line p-10 text-center text-muted">{t('No restaurants in this list.')}</p>
            )}
            {restaurants?.map((r) => <RestaurantCard key={r.id} restaurant={r} onChanged={() => void load()} />)}
          </section>

          <aside aria-label={t('Audit trail')} className="panel relative isolate flex flex-[1_1_320px] flex-col gap-3.5 overflow-hidden px-6 py-7">
            <h2 className="t-section">{t('Status changes')}</h2>
            {audit.length === 0 && <p className="m-0 text-sm text-muted">{t('Nothing yet.')}</p>}
            <div className="dn-stagger flex flex-col">
            {audit.map((change) => (
              <div key={change.id} className="flex flex-col gap-1 border-b border-gold-hair py-2.5">
                <span className="text-sm leading-snug">
                  <span className="font-medium">{change.restaurantName}</span>{' '}
                  {change.oldStatus ? <span className="inline-flex items-center gap-1.5">{t(change.oldStatus)}<Glyph name="arrow-right" className="h-3.5 w-3.5" />{t(change.newStatus)}</span> : t('applied')}
                  {change.reason && <span className="text-muted">: {change.reason}</span>}
                </span>
                <span className="text-xs text-faint">{change.changedByName ?? t('Removed account')} · {formatDate(change.changedAt)}</span>
              </div>
            ))}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
