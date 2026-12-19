import React from 'react';
import { clockTime, longDate, minutesSince, useNow, usePolling } from '../../lib/format';
import type { AvailableTable, Reservation, WaitlistEntry } from '../../types';
import { ErrorNote, Glyph } from '../ui';
import { CountUp } from '../motion';
import { ScreenHeader } from './Rail';
import { can, useWorkspace } from './workspace';
import { useT } from '../../lib/i18n';

/** The timeline runs from 11:00 to midnight so lunch and dinner both fit; it scrolls sideways on a tablet. */
const OPEN_HOUR = 11;
const CLOSE_HOUR = 24;
const SLOT_MINUTES = 30;
const SLOT_WIDTH = 64;
const LABEL_WIDTH = 72;
const SLOTS = ((CLOSE_HOUR - OPEN_HOUR) * 60) / SLOT_MINUTES;
const DURATIONS = [60, 90, 120, 150, 180];

const BLOCK_STYLES: Record<Reservation['status'], string> = {
  booked: 'border-[1.5px] border-gold bg-raised text-cream',
  seated: 'bg-sage text-on-light',
  completed: 'bg-raised text-muted',
  no_show: 'border border-dashed border-ember/40 bg-transparent text-danger',
  cancelled: 'hidden',
};
const STATUS_LABEL: Record<Reservation['status'], string> = {
  booked: 'Booked', seated: 'Seated', completed: 'Finished', no_show: 'No-show', cancelled: 'Cancelled',
};

function dayStart(offsetDays: number) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return d;
}

function atMinutes(day: Date, minutesFromOpen: number) {
  return new Date(day.getTime() + (OPEN_HOUR * 60 + minutesFromOpen) * 60_000);
}

function minutesFromOpen(day: Date, iso: string) {
  return (new Date(iso).getTime() - day.getTime()) / 60_000 - OPEN_HOUR * 60;
}

function timeOptions() {
  const out: { value: number; label: string }[] = [];
  for (let m = 0; m < (CLOSE_HOUR - OPEN_HOUR) * 60; m += 15) {
    const h = OPEN_HOUR + Math.floor(m / 60);
    out.push({ value: m, label: `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${h < 12 || h === 24 ? 'am' : 'pm'}` });
  }
  return out;
}
const TIME_OPTIONS = timeOptions();

interface Draft {
  id?: string;
  minutes: number;
  durationMinutes: number;
  partySize: number;
  guestName: string;
  phone: string;
  note: string;
  tableId: string;
}

function BookingForm({ day, draft: initial, onDone, onCancel }: { day: Date; draft: Draft; onDone: () => void; onCancel: () => void }) {
  const t = useT();
  const { calls } = useWorkspace();
  const [draft, setDraft] = React.useState(initial);
  const [tables, setTables] = React.useState<AvailableTable[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const startsAt = atMinutes(day, draft.minutes).toISOString();

  React.useEffect(() => {
    let current = true;
    setTables(null);
    calls.availability(startsAt, draft.durationMinutes, draft.partySize, draft.id)
      .then((list) => { if (current) setTables(list); })
      .catch((err) => { if (current) setError(err instanceof Error ? err.message : 'Could not check tables.'); });
    return () => { current = false; };
  }, [calls, startsAt, draft.durationMinutes, draft.partySize, draft.id]);

  const chosenFree = tables?.some((t) => t.tableId === draft.tableId);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await calls.book({
        id: draft.id, tableId: draft.tableId, guestName: draft.guestName.trim(), phone: draft.phone.trim() || undefined,
        partySize: draft.partySize, startsAt, durationMinutes: draft.durationMinutes, note: draft.note.trim() || undefined,
      });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the booking.');
      setBusy(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="booking-title" className="dn-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
      onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <form onSubmit={submit} className="panel dn-dialog flex max-h-[92vh] w-full max-w-xl flex-col gap-4 overflow-auto p-6">
        <h2 id="booking-title" className="t-title">{draft.id ? t('Change booking') : t('New booking')}</h2>
        <p className="m-0 text-sm text-muted">{longDate(day)}</p>
        <ErrorNote message={error} />
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="field">{t('Time')}
            <select className="input" value={draft.minutes} onChange={(e) => setDraft({ ...draft, minutes: Number(e.target.value) })}>
              {TIME_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          <label className="field">{t('Length')}
            <select className="input" value={draft.durationMinutes} onChange={(e) => setDraft({ ...draft, durationMinutes: Number(e.target.value) })}>
              {DURATIONS.map((m) => <option key={m} value={m}>{m >= 120 ? t('{n} hours', { n: m / 60 }) : m === 90 ? t('1½ hours') : t('1 hour')}</option>)}
            </select>
          </label>
          <label className="field">{t('Guests')}<input className="input" type="number" min={1} max={60} required value={draft.partySize}
            onChange={(e) => setDraft({ ...draft, partySize: Math.max(1, Math.min(60, Number(e.target.value) || 1)) })} /></label>
        </div>
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="eyebrow mb-2">{t('Free tables')}</legend>
          {tables === null ? <p className="m-0 text-sm text-muted">{t('Checking…')}</p> : tables.length === 0 ? (
            <p className="m-0 text-sm text-warn">{t('No table is free for this time and party. Try another time.')}</p>
          ) : (
            <div role="radiogroup" aria-label={t('Table')} className="flex flex-wrap gap-2">
              {tables.map((table) => (
                <button key={table.tableId} type="button" role="radio" aria-checked={draft.tableId === table.tableId} onClick={() => setDraft({ ...draft, tableId: table.tableId })}
                  className={`flex min-h-14 min-w-[84px] cursor-pointer flex-col items-center justify-center rounded-xl border px-3 transition-[background-color,border-color,color] duration-300 ${draft.tableId === table.tableId ? 'border-gold bg-gold/15 text-gold' : 'border-gold-line bg-surface-2 text-cream'}`}>
                  <span className="t-item">{table.label}</span>
                  <span className="text-[11px] text-muted">{t('{n} seats', { n: table.seats })}</span>
                </button>
              ))}
            </div>
          )}
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="field">{t('Guest name')}<input className="input" required maxLength={120} value={draft.guestName} onChange={(e) => setDraft({ ...draft, guestName: e.target.value })} /></label>
          <label className="field">{t('Phone')}<input className="input" type="tel" maxLength={50} value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} /></label>
        </div>
        <label className="field">{t('Note')}<input className="input" maxLength={300} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder={t('Birthday, high chair, window seat…')} /></label>
        <div className="flex justify-end gap-2.5">
          <button type="button" className="btn" onClick={onCancel}>{t('Cancel')}</button>
          <button type="submit" className="btn btn-gold" disabled={busy || !chosenFree}>{draft.id ? t('Save booking') : t('Book table')}</button>
        </div>
      </form>
    </div>
  );
}

function SeatDialog({ entry, onDone, onCancel }: { entry: WaitlistEntry; onDone: (orderId: string) => void; onCancel: () => void }) {
  const t = useT();
  const { calls } = useWorkspace();
  const { data: floor } = usePolling(() => calls.floor(), 15_000, [calls]);
  const [error, setError] = React.useState<string | null>(null);
  const free = (floor ?? []).filter((t) => (t.state === 'free' || t.state === 'reserved') && t.seats + 2 >= entry.partySize);
  const seat = async (tableId: string) => {
    setError(null);
    try {
      onDone((await calls.seatFromWaitlist(entry.id, tableId)).orderId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not seat the party.');
    }
  };
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="seat-title" className="dn-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
      onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div className="panel dn-dialog flex w-full max-w-md flex-col gap-4 p-6">
        <h2 id="seat-title" className="t-title">{t('Seat {name}', { name: entry.guestName })}</h2>
        <p className="m-0 text-sm text-muted">{t('{n} guests. Choose a free table.', { n: entry.partySize })}</p>
        <ErrorNote message={error} />
        <div className="dn-stagger flex flex-wrap gap-2">
          {floor && free.length === 0 && <p className="m-0 text-sm text-warn">{t('No free table fits {n} right now.', { n: entry.partySize })}</p>}
          {free.map((table) => (
            <button key={table.tableId} type="button" onClick={() => void seat(table.tableId)}
              className={`dn-lift flex min-h-14 min-w-[84px] cursor-pointer flex-col items-center justify-center rounded-xl border px-3 text-cream ${table.state === 'reserved' ? 'border-dashed border-gold bg-transparent' : 'border-gold-line bg-surface-2'}`}>
              <span className="t-item">{table.label}</span>
              <span className="text-[11px] text-muted">{t('{n} seats', { n: table.seats })}{table.state === 'reserved' ? ` · ${t('booked soon')}` : ''}</span>
            </button>
          ))}
        </div>
        <button type="button" className="btn" onClick={onCancel}>{t('Cancel')}</button>
      </div>
    </div>
  );
}

function Waitlist() {
  const t = useT();
  const { calls, role, afterSeating } = useWorkspace();
  const now = useNow();
  const { data: entries, error, refresh } = usePolling(() => calls.waitlist(), 15_000, [calls]);
  const [adding, setAdding] = React.useState(false);
  const [form, setForm] = React.useState({ guestName: '', phone: '', partySize: 2, quotedMinutes: 15 });
  const [seating, setSeating] = React.useState<WaitlistEntry | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    setActionError(null);
    try {
      await calls.addToWaitlist({ ...form, guestName: form.guestName.trim(), phone: form.phone.trim() || undefined });
      setForm({ guestName: '', phone: '', partySize: 2, quotedMinutes: 15 });
      setAdding(false);
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not add the party.');
    }
  };

  return (
    <section aria-labelledby="waitlist-title" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 id="waitlist-title" className="t-title">{t('Waitlist')}</h2>
        <span className="text-[13px] text-muted"><CountUp value={entries?.length ?? 0} /> {t('waiting')}</span>
      </div>
      <ErrorNote message={error ?? actionError} />
      <div className="dn-stagger flex flex-col gap-3">
      {entries?.map((w) => {
        const waited = minutesSince(w.addedAt, now);
        return (
          <div key={w.id} className="dn-lift flex flex-col gap-2.5 rounded-2xl border border-gold-line bg-surface-2 p-3.5">
            <div className="flex justify-between gap-2"><span className="font-medium">{w.guestName}</span><span className="font-mono text-[13px] text-gold">{t('{n} ppl', { n: w.partySize })}</span></div>
            <div className={`text-xs ${waited > w.quotedMinutes ? 'text-warn' : 'text-muted'}`}>
              {t('Waiting {a} min · quoted {b} min', { a: waited, b: w.quotedMinutes })}{w.phone && ` · ${w.phone}`}
            </div>
            {can.book(role) && (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="btn btn-sm" onClick={() => void calls.waitlistLeft(w.id).then(refresh)}>{t('Left')}</button>
                <button type="button" className="btn btn-gold btn-sm" onClick={() => setSeating(w)}>{t('Seat')}</button>
              </div>
            )}
          </div>
        );
      })}
      </div>
      {entries?.length === 0 && <p className="m-0 text-sm text-muted">{t('No one is waiting.')}</p>}
      {can.book(role) && (adding ? (
        <form onSubmit={add} className="dn-rise flex flex-col gap-3 rounded-2xl border border-gold-line bg-surface-2 p-3.5">
          <label className="field">{t('Name')}<input className="input" required maxLength={120} value={form.guestName} onChange={(e) => setForm({ ...form, guestName: e.target.value })} /></label>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="field">{t('Guests')}<input className="input" type="number" min={1} max={60} value={form.partySize} onChange={(e) => setForm({ ...form, partySize: Number(e.target.value) || 1 })} /></label>
            <label className="field">{t('Quoted wait (min)')}<input className="input" type="number" min={0} max={240} value={form.quotedMinutes} onChange={(e) => setForm({ ...form, quotedMinutes: Number(e.target.value) || 0 })} /></label>
          </div>
          <label className="field">{t('Phone')}<input className="input" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
          <div className="grid grid-cols-2 gap-2"><button type="button" className="btn" onClick={() => setAdding(false)}>{t('Cancel')}</button><button type="submit" className="btn btn-gold">{t('Add')}</button></div>
        </form>
      ) : <button type="button" className="btn" onClick={() => setAdding(true)}>{t('Add walk-in')}</button>)}
      {seating && <SeatDialog entry={seating} onCancel={() => setSeating(null)} onDone={(orderId) => { setSeating(null); afterSeating(orderId); }} />}
    </section>
  );
}

function BookingDetail({ booking, onEdit, onChanged, onClose }: { booking: Reservation; onEdit: () => void; onChanged: () => void; onClose: () => void }) {
  const t = useT();
  const { calls, go, role, afterSeating } = useWorkspace();
  const [error, setError] = React.useState<string | null>(null);
  const act = async (fn: () => Promise<unknown>) => {
    setError(null);
    try { await fn(); onChanged(); } catch (err) { setError(err instanceof Error ? err.message : 'That did not work.'); }
  };
  const upcoming = booking.status === 'booked' && can.book(role);
  return (
    <section aria-labelledby="booking-detail" className="dn-rise flex flex-col gap-3">
      <button type="button" onClick={onClose} className="link-btn group w-fit gap-1.5"><span className="inline-flex transition-transform duration-500 ease-out-expo group-hover:-translate-x-1"><Glyph name="arrow-left" /></span>{t('Waitlist')}</button>
      <span className="eyebrow">{t(STATUS_LABEL[booking.status])} · {t('Table {n}', { n: booking.tableLabel })}</span>
      <h2 id="booking-detail" className="t-title">{booking.guestName}</h2>
      <dl className="m-0 flex flex-col text-sm">
        {[['Time', t('{a} to {b}', { a: clockTime(booking.startsAt), b: clockTime(booking.endsAt) })], ['Guests', String(booking.partySize)], ['Phone', booking.phone || '—'], ['Note', booking.note || '—'], ['Booked by', booking.createdByName ?? '—']].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 border-b border-gold-hair py-2.5"><dt className="text-muted">{t(k!)}</dt><dd className="m-0 text-right">{v}</dd></div>
        ))}
      </dl>
      <ErrorNote message={error} />
      {upcoming && (
        <div className="flex flex-col gap-2.5 pt-2">
          <button type="button" className="btn btn-gold btn-lg" onClick={() => void act(async () => afterSeating((await calls.seatBooking(booking.id)).orderId))}>{t('Seat now')}</button>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" className="btn btn-sm" onClick={onEdit}>{t('Change')}</button>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => void act(() => calls.closeBooking(booking.id, 'no_show'))}>{t('No-show')}</button>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => { if (window.confirm(t("Cancel {name}'s booking?", { name: booking.guestName }))) void act(() => calls.closeBooking(booking.id, 'cancelled')); }}>{t('Cancel')}</button>
          </div>
        </div>
      )}
      {booking.status === 'seated' && booking.orderId && (
        <button type="button" className="btn" onClick={() => go({ name: 'order', orderId: booking.orderId! })}>{t('Open their order')}</button>
      )}
    </section>
  );
}

export function BookingsScreen() {
  const t = useT();
  const { calls, role } = useWorkspace();
  const now = useNow(30_000);
  const [offset, setOffset] = React.useState(0);
  const day = React.useMemo(() => dayStart(offset), [offset]);
  const from = day.toISOString();
  const to = dayStart(offset + 1).toISOString();
  const { data: bookings, error, refresh } = usePolling(() => calls.reservations(from, to), 20_000, [calls, from]);
  const { data: floor } = usePolling(() => calls.floor(), 60_000, [calls]);
  const [form, setForm] = React.useState<Draft | null>(null);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const scroller = React.useRef<HTMLDivElement>(null);

  const tables = (floor ?? []).map((t) => ({ id: t.tableId, label: t.label, seats: t.seats }));
  const visible = (bookings ?? []).filter((b) => b.status !== 'cancelled');
  const selected = bookings?.find((b) => b.id === selectedId) ?? null;
  const nowOffset = offset === 0 ? minutesFromOpen(day, new Date(now).toISOString()) : null;
  const covers = visible.filter((b) => b.status !== 'no_show').reduce((n, b) => n + b.partySize, 0);

  React.useEffect(() => {
    // Open the timeline near the current time (or 6 pm on other days).
    const target = nowOffset !== null && nowOffset > 0 ? nowOffset - 60 : (18 - OPEN_HOUR) * 60;
    scroller.current?.scrollTo({ left: Math.max(0, (target / SLOT_MINUTES) * SLOT_WIDTH) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offset, floor === null]);

  const newDraft = (tableId = '', minutes?: number): Draft => {
    const start = minutes ?? Math.max(0, Math.ceil(((nowOffset ?? (19 - OPEN_HOUR) * 60) + 30) / 15) * 15);
    return { minutes: Math.min(start, (CLOSE_HOUR - OPEN_HOUR) * 60 - 60), durationMinutes: 90, partySize: 2, guestName: '', phone: '', note: '', tableId };
  };

  const onRowClick = (event: React.MouseEvent<HTMLDivElement>, tableId: string) => {
    if (!can.book(role) || event.target !== event.currentTarget) return;
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const minutes = Math.floor((x / SLOT_WIDTH) * SLOT_MINUTES / 15) * 15;
    setForm(newDraft(tableId, minutes));
  };

  return (
    <div className="flex min-h-screen min-w-0 flex-1 flex-wrap">
      <main className="flex min-w-0 flex-[999_1_620px] flex-col gap-5 px-6 py-6 sm:px-8">
        <ScreenHeader title={<>{t('Reservations')}</>}>
          <div className="flex flex-wrap items-center gap-2.5">
            <button type="button" className="btn btn-sm" aria-label={t('Previous day')} onClick={() => setOffset(offset - 1)}><Glyph name="chevron-left" /></button>
            <button type="button" className="btn btn-sm" onClick={() => setOffset(0)} disabled={offset === 0}>{t('Today')}</button>
            <button type="button" className="btn btn-sm" aria-label={t('Next day')} onClick={() => setOffset(offset + 1)}><Glyph name="chevron-right" /></button>
            {can.book(role) && <button type="button" className="btn btn-gold btn-sm" onClick={() => setForm(newDraft())}>{t('New booking')}</button>}
          </div>
        </ScreenHeader>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-muted">
          <span key={offset} className="dn-rise font-medium text-cream">{longDate(day)}</span>
          <span><span className="font-mono text-cream"><CountUp value={visible.length} /></span> {t('bookings')}</span>
          <span><span className="font-mono text-cream"><CountUp value={covers} /></span> {t('covers')}</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] border-[1.5px] border-gold" />{t('Booked')}</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] bg-sage" />{t('Seated')}</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] bg-raised" />{t('Finished')}</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] border border-dashed border-ember/40" />{t('No-show')}</span>
        </div>
        <ErrorNote message={error} />
        {floor && tables.length === 0 ? <p className="text-muted">{t('Add tables in Setup first.')}</p> : (
          <div ref={scroller} className="overflow-x-auto rounded-2xl border border-gold-line bg-surface">
            <div key={offset} className="dn-stagger relative" style={{ width: LABEL_WIDTH + SLOTS * SLOT_WIDTH }}>
              <div className="sticky top-0 flex h-9 border-b border-gold-line text-[11px] font-medium text-muted">
                <span className="sticky left-0 z-10 flex-none bg-surface pl-3.5 leading-9" style={{ width: LABEL_WIDTH }}>{t('Table')}</span>
                {Array.from({ length: SLOTS }, (_, i) => {
                  const m = i * SLOT_MINUTES;
                  return <span key={i} className="flex-none border-l border-gold-hair pl-1.5 leading-9" style={{ width: SLOT_WIDTH }}>{m % 60 === 0 ? TIME_OPTIONS[m / 15].label.replace(':00', '') : ''}</span>;
                })}
              </div>
              {tables.map((table) => (
                <div key={table.id} className="relative flex h-[54px] border-b border-gold-hair">
                  <span className="sticky left-0 z-10 flex flex-none flex-col justify-center bg-surface pl-3.5" style={{ width: LABEL_WIDTH }}>
                    <span className="font-display text-lg font-light leading-none">{table.label}</span>
                    <span className="text-[11px] text-faint">{t('{n} seats', { n: table.seats })}</span>
                  </span>
                  <div className={`relative flex-1 ${can.book(role) ? 'cursor-copy' : ''}`} onClick={(e) => onRowClick(e, table.id)}
                    style={{ backgroundImage: `repeating-linear-gradient(90deg, transparent 0 ${SLOT_WIDTH - 1}px, rgb(216 179 124 / 0.06) ${SLOT_WIDTH - 1}px ${SLOT_WIDTH}px)` }}>
                    {visible.filter((b) => b.tableId === table.id).map((b) => {
                      const left = Math.max(0, (minutesFromOpen(day, b.startsAt) / SLOT_MINUTES) * SLOT_WIDTH);
                      const right = Math.min(SLOTS * SLOT_WIDTH, (minutesFromOpen(day, b.endsAt) / SLOT_MINUTES) * SLOT_WIDTH);
                      if (right <= 0 || left >= SLOTS * SLOT_WIDTH) return null;
                      return (
                        <button key={b.id} type="button" onClick={() => setSelectedId(b.id)}
                          aria-label={`${b.guestName}, ${t('{n} guests', { n: b.partySize })}, ${clockTime(b.startsAt)}, ${t(STATUS_LABEL[b.status])}`}
                          className={`dn-grow-x absolute top-1.5 flex h-[42px] cursor-pointer flex-col justify-center overflow-hidden whitespace-nowrap rounded-lg px-2.5 text-left transition-[filter,box-shadow] duration-300 hover:brightness-110 ${BLOCK_STYLES[b.status]} ${b.id === selectedId ? 'outline-2 outline-offset-2 outline-cream' : ''}`}
                          style={{ left: left + 2, width: Math.max(28, right - left - 4) }}>
                          <span className="text-[13px] font-medium leading-tight">{b.guestName}</span>
                          <span className="text-[11px] opacity-85">{t('{n} ppl', { n: b.partySize })} · {clockTime(b.startsAt)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {nowOffset !== null && nowOffset > 0 && nowOffset < SLOTS * SLOT_MINUTES && (
                <div aria-hidden="true" className="pointer-events-none absolute bottom-0 top-7 z-20 w-0.5 bg-cream" style={{ left: LABEL_WIDTH + (nowOffset / SLOT_MINUTES) * SLOT_WIDTH }} />
              )}
            </div>
          </div>
        )}
        {can.book(role) && <p className="m-0 text-xs text-faint">{t('Tip: tap an empty spot on a table\'s row to book that table at that time.')}</p>}
      </main>

      <aside className="relative isolate flex w-full flex-col gap-4 overflow-hidden border-l border-gold-hair bg-surface px-6 py-7 lg:w-[330px] lg:flex-none">
        <div aria-hidden="true" className="kantha absolute inset-x-0 top-0 -z-10" />
        <div className="pt-3">
          {selected ? (
            <BookingDetail key={selected.id} booking={selected} onClose={() => setSelectedId(null)} onChanged={() => void refresh()}
              onEdit={() => setForm({
                id: selected.id, minutes: minutesFromOpen(day, selected.startsAt),
                durationMinutes: Math.round((new Date(selected.endsAt).getTime() - new Date(selected.startsAt).getTime()) / 60_000),
                partySize: selected.partySize, guestName: selected.guestName, phone: selected.phone, note: selected.note, tableId: selected.tableId,
              })} />
          ) : <Waitlist />}
        </div>
      </aside>
      {form && <BookingForm day={day} draft={form} onCancel={() => setForm(null)} onDone={() => { setForm(null); void refresh(); }} />}
    </div>
  );
}
