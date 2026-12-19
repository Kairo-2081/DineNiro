import React from 'react';
import { clockTime, minutesSince, taka, useNow, usePolling } from '../../lib/format';
import type { FloorTable, TableState } from '../../types';
import { ErrorNote } from '../ui';
import { CountUp, Skeleton, useTabPill } from '../motion';
import { ScreenHeader } from './Rail';
import { can, useWorkspace } from './workspace';

/**
 * One tint per state, so the floor reads at a glance. Every state also shows its name in words,
 * so colour is never the only signal. Tiles fade between states instead of jumping.
 */
export const TABLE_STATES: Record<TableState, { label: string; tile: string; chip: string }> = {
  free: { label: 'Free', tile: 'border border-dashed border-cream/25 bg-transparent text-muted', chip: 'border border-dashed border-cream/40' },
  reserved: { label: 'Reserved', tile: 'border border-gold/55 bg-gold/[0.06] text-gold', chip: 'border border-gold bg-gold/20' },
  seated: { label: 'Seated', tile: 'border border-gold bg-gold/[0.18] text-cream', chip: 'bg-gold' },
  cooking: { label: 'Cooking', tile: 'border border-ember/70 bg-ember/[0.16] text-cream', chip: 'bg-ember' },
  ready: { label: 'Food ready', tile: 'dn-ready border border-sage bg-sage/[0.18] text-cream', chip: 'bg-sage' },
  served: { label: 'Served', tile: 'border border-cream/30 bg-cream/[0.07] text-cream', chip: 'bg-cream/60' },
  bill: { label: 'Bill printed', tile: 'border border-sky bg-sky/[0.16] text-cream', chip: 'bg-sky' },
};

function TableTile({ table, selected, onSelect, now }: { table: FloorTable; selected: boolean; onSelect: () => void; now: number }) {
  const s = TABLE_STATES[table.state];
  const size = table.shape === 'long' ? 'col-span-2 h-[104px]' : 'h-[104px]';
  const meta = table.state === 'free' ? `${table.seats} seats`
    : table.state === 'reserved' && table.nextBooking ? `${clockTime(table.nextBooking.startsAt)} · ${table.nextBooking.partySize}`
    : `${table.guests} · ${minutesSince(table.openedAt, now)}m`;
  return (
    <button type="button" onClick={onSelect} aria-pressed={selected}
      aria-label={`Table ${table.label}, ${s.label}${table.state === 'free' ? `, ${table.seats} seats` : `, ${table.guests} guests`}`}
      className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 transition-[background-color,border-color,box-shadow,transform] duration-700 ease-out-expo hover:-translate-y-0.5 ${size} ${table.shape === 'round' ? 'mx-auto aspect-square w-[104px] rounded-full' : 'rounded-2xl'} ${s.tile} ${selected ? 'outline-2 outline-offset-4 outline-gold' : ''}`}>
      <span className="font-display text-[28px] font-light leading-none">{table.label}</span>
      <span className="font-mono text-[11px] text-muted">{meta}</span>
      {table.unsentItems > 0 && <span className="rounded-full bg-ember px-2 py-0.5 text-[10px] font-semibold text-on-light">{table.unsentItems} not sent</span>}
    </button>
  );
}

function SeatPanel({ table, onSeated }: { table: FloorTable; onSeated: (orderId: string) => void }) {
  const { calls, role } = useWorkspace();
  const [guests, setGuests] = React.useState(Math.min(2, table.seats));
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const booking = table.nextBooking;
  const seatBooking = async () => {
    setBusy(true);
    setError(null);
    try {
      onSeated((await calls.seatBooking(booking!.id)).orderId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not seat the booking.');
      setBusy(false);
    }
  };
  if (!can.seat(role)) return <p className="m-0 text-muted">This table is free.</p>;
  const seat = async () => {
    setBusy(true);
    setError(null);
    try {
      onSeated((await calls.seat(table.tableId, guests)).id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not seat the table.');
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-4">
      <ErrorNote message={error} />
      {booking && (
        <div className={`flex flex-col gap-2.5 rounded-xl border px-4 py-3 ${table.state === 'reserved' ? 'border-gold bg-raised' : 'border-gold-line bg-surface-2'}`}>
          <span className="text-sm">Booked at <span className="font-semibold">{clockTime(booking.startsAt)}</span> for {booking.guestName} ({booking.partySize})</span>
          {table.state === 'reserved' && (
            <button type="button" className="btn btn-gold min-h-12" disabled={busy} onClick={() => void seatBooking()}>Seat {booking.guestName}</button>
          )}
        </div>
      )}
      {table.state === 'reserved' && <p className="m-0 text-sm text-warn">Seating a walk-in here may leave {booking?.guestName} without their table.</p>}
      <div className="flex items-center justify-between rounded-xl border border-gold-line bg-surface-2 px-4 py-3">
        <span className="text-sm">Guests</span>
        <span className="flex items-center gap-4">
          <button type="button" className="h-11 w-11 cursor-pointer rounded-full border border-line bg-surface text-xl text-cream" aria-label="One fewer guest" onClick={() => setGuests(Math.max(1, guests - 1))}>−</button>
          <span className="min-w-6 text-center text-xl font-semibold">{guests}</span>
          <button type="button" className="h-11 w-11 cursor-pointer rounded-full border border-line bg-surface text-xl text-cream" aria-label="One more guest" onClick={() => setGuests(Math.min(60, guests + 1))}>+</button>
        </span>
      </div>
      {guests > table.seats && <p className="m-0 text-sm text-warn">More guests than seats: bring extra chairs.</p>}
      <button type="button" className="btn btn-gold min-h-14" disabled={busy} onClick={() => void seat()}>Seat {guests} {guests === 1 ? 'guest' : 'guests'}</button>
    </div>
  );
}

export function FloorScreen() {
  const { calls, go, role, afterSeating } = useWorkspace();
  const now = useNow();
  const { data: floor, error } = usePolling(() => calls.floor(), 10_000, [calls]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [section, setSection] = React.useState<string | null>(null);

  const sections = [...new Set((floor ?? []).map((t) => t.section))];
  const activeSection = section && sections.includes(section) ? section : sections[0];
  const tables = (floor ?? []).filter((t) => t.section === activeSection);
  const selected = floor?.find((t) => t.tableId === selectedId) ?? null;
  const busy = (floor ?? []).filter((t) => t.state !== 'free' && t.state !== 'reserved');
  const sectionTabs = useTabPill(activeSection);

  return (
    <div className="flex min-h-screen min-w-0 flex-1 flex-wrap">
      <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-5 px-6 py-6 sm:px-8">
        <ScreenHeader title={<>Floor</>}>
          <div className="flex gap-6 text-right text-[13px] text-muted">
            <div><div className="font-mono text-2xl font-medium tracking-tight text-cream"><CountUp value={busy.length} />/{floor?.length ?? 0}</div>tables seated</div>
            <div><div className="font-mono text-2xl font-medium tracking-tight text-cream"><CountUp value={busy.reduce((n, t) => n + (t.guests ?? 0), 0)} /></div>covers now</div>
          </div>
        </ScreenHeader>
        <ErrorNote message={error} />

        {floor && floor.length === 0 ? (
          <section className="panel dn-rise flex flex-col items-start gap-3 p-8">
            <h2 className="m-0 font-display text-3xl font-light">No tables yet</h2>
            <p className="m-0 text-muted">Add your tables and menu in Setup, and they will appear here.</p>
            {can.supervise(role) && <button type="button" className="btn btn-gold" onClick={() => go({ name: 'setup' })}>Go to setup</button>}
          </section>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div ref={sectionTabs.ref} role="tablist" aria-label="Floor section" className="dn-tabs flex flex-wrap gap-2">
                {sectionTabs.pill}
                {sections.map((s) => (
                  <button key={s} type="button" role="tab" aria-selected={s === activeSection} onClick={() => setSection(s)}
                    className={`min-h-11 cursor-pointer rounded-full border px-5 text-[13px] font-medium transition-colors duration-500 ${s === activeSection ? 'border-cream bg-cream text-on-light' : 'border-gold-line bg-surface-2 text-muted'}`}>{s}</button>
                ))}
              </div>
              <div className="flex flex-wrap gap-3.5 text-xs text-muted">
                {(Object.keys(TABLE_STATES) as TableState[]).map((state) => (
                  <span key={state} className="flex items-center gap-1.5">
                    <span className={`h-2.5 w-2.5 rounded-[3px] ${TABLE_STATES[state].chip}`} />{TABLE_STATES[state].label}
                  </span>
                ))}
              </div>
            </div>
            <div className="relative isolate flex-1 overflow-hidden rounded-2xl border border-gold-line p-6"
              style={{ background: 'radial-gradient(circle at 1px 1px, rgb(246 234 222 / 0.06) 1px, transparent 0) 0 0 / 22px 22px, radial-gradient(ellipse 70% 60% at 50% 30%, rgb(168 52 62 / 0.16), transparent 70%), rgb(15 7 9 / 0.5)' }}>
              {!floor ? <Skeleton rows={3} /> : (
                <div key={activeSection} className="dn-stagger grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-6">
                  {tables.map((t) => <TableTile key={t.tableId} table={t} now={now} selected={t.tableId === selectedId} onSelect={() => setSelectedId(t.tableId)} />)}
                </div>
              )}
            </div>
          </>
        )}
      </main>

      <aside aria-label="Selected table" className="relative isolate flex w-full flex-col gap-5 overflow-hidden border-l border-gold-hair bg-surface px-6 py-7 lg:w-[340px] lg:flex-none">
        <div aria-hidden="true" className="kantha absolute inset-x-0 top-0 -z-10" />
        {!selected ? (
          <p className="m-0 pt-6 text-muted">Tap a table to see who is there and what they ordered.</p>
        ) : (
          <>
            <div key={selected.tableId} className="dn-rise flex flex-col gap-2.5 pt-3">
              <span className="eyebrow">{selected.section} · {selected.seats} seats</span>
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="m-0 font-display text-[44px] font-light leading-none">Table {selected.label}</h2>
                <span className="flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-xs font-medium text-cream"><span className={`h-2 w-2 rounded-full ${TABLE_STATES[selected.state].chip}`} />{TABLE_STATES[selected.state].label}</span>
              </div>
            </div>
            {selected.state === 'free' || selected.state === 'reserved' ? (
              <SeatPanel key={selected.tableId} table={selected} onSeated={(orderId) => { setSelectedId(null); afterSeating(orderId); }} />
            ) : (
              <>
                <dl className="dn-rise m-0 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-gold-line bg-gold-line">
                  {[['Guests', String(selected.guests)], ['Seated', clockTime(selected.openedAt!)], ['Server', selected.serverName ?? '—']].map(([k, v]) => (
                    <div key={k} className="bg-surface-2 p-3"><dt className="text-[11px] text-muted">{k}</dt><dd className="m-0 mt-1.5 truncate text-[17px] font-medium">{v}</dd></div>
                  ))}
                </dl>
                <div className="flex justify-between text-base font-semibold"><span className="font-medium text-muted">Running total</span><span className="font-mono">{taka(selected.runningTotal)}</span></div>
                <div className="flex-1" />
                <button type="button" className="btn btn-gold min-h-14" onClick={() => go({ name: 'order', orderId: selected.orderId! })}>
                  {can.order(role) ? 'Open order' : 'View order'}
                </button>
              </>
            )}
          </>
        )}
      </aside>
    </div>
  );
}
