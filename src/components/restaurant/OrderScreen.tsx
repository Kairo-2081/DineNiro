import React from 'react';
import { taka, usePolling } from '../../lib/format';
import type { MenuItem, Order, OrderLine, Station } from '../../types';
import { ErrorNote, Glyph } from '../ui';
import { CountUp, useTabPill } from '../motion';
import { ScreenHeader } from './Rail';
import { can, useWorkspace } from './workspace';
import { useT } from '../../lib/i18n';

const TICKET_LABEL = { new: 'In queue', cooking: 'Cooking', ready: 'Ready', served: 'Served' } as const;

/** Choosing options and a note for one dish before it goes on the ticket. */
function DishSheet({ item, onAdd, onClose }: { item: MenuItem; onAdd: (optionIds: string[], quantity: number, note: string) => void; onClose: () => void }) {
  const t = useT();
  const [chosen, setChosen] = React.useState<string[]>([]);
  const [quantity, setQuantity] = React.useState(1);
  const [note, setNote] = React.useState('');
  const unit = item.price + item.options.filter((o) => chosen.includes(o.id)).reduce((n, o) => n + o.priceDelta, 0);
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="dish-title" className="dn-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form className="panel dn-dialog flex w-full max-w-md flex-col gap-4 p-6" onSubmit={(e) => { e.preventDefault(); onAdd(chosen, quantity, note.trim()); }}>
        <h2 id="dish-title" className="t-title">{item.name}</h2>
        {item.options.length > 0 && (
          <fieldset className="m-0 flex flex-col gap-1 border-0 p-0">
            <legend className="eyebrow mb-2">{t('Options')}</legend>
            {item.options.map((o) => (
              <label key={o.id} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
                <input type="checkbox" className="h-5 w-5 accent-gold" checked={chosen.includes(o.id)}
                  onChange={() => setChosen(chosen.includes(o.id) ? chosen.filter((id) => id !== o.id) : [...chosen, o.id])} />
                <span className="flex-1">{o.name}</span>
                {o.priceDelta > 0 && <span className="text-muted">+{taka(o.priceDelta)}</span>}
              </label>
            ))}
          </fieldset>
        )}
        <label className="field">{t('Note for the kitchen')}<input className="input" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('e.g. no green chilli')} /></label>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-4">
            <button type="button" className="h-11 w-11 cursor-pointer rounded-full border border-line bg-surface text-xl text-cream" aria-label={t('One fewer')} onClick={() => setQuantity(Math.max(1, quantity - 1))}>−</button>
            <span className="min-w-6 text-center text-xl font-medium">{quantity}</span>
            <button type="button" className="h-11 w-11 cursor-pointer rounded-full border border-line bg-surface text-xl text-cream" aria-label={t('One more')} onClick={() => setQuantity(Math.min(99, quantity + 1))}>+</button>
          </span>
          <span className="font-mono text-lg font-medium text-gold"><CountUp value={unit * quantity} format={(n) => taka(Math.round(n * 100) / 100)} /></span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" className="btn" onClick={onClose}>{t('Cancel')}</button>
          <button type="submit" className="btn btn-gold">{t('Add')}</button>
        </div>
      </form>
    </div>
  );
}

function LineRow({ line, order, onChange }: { line: OrderLine; order: Order; onChange: (o: Order) => void }) {
  const t = useT();
  const { calls, role } = useWorkspace();
  const [error, setError] = React.useState<string | null>(null);
  const act = async (fn: () => Promise<Order>) => {
    setError(null);
    try { onChange(await fn()); } catch (err) { setError(err instanceof Error ? err.message : 'That did not work.'); }
  };
  const isDraft = line.status === 'draft';
  return (
    <li className={`dn-rise flex flex-col gap-2 border-b border-gold-hair py-3.5 transition-opacity duration-500 ${line.status === 'void' ? 'opacity-50' : ''}`}>
      <div className="flex justify-between gap-3 text-[15px] font-medium">
        <span className={line.status === 'void' ? 'line-through' : ''}><span className="text-gold">{line.quantity}×</span> {line.name}</span>
        <span>{taka(line.unitPrice * line.quantity)}</span>
      </div>
      {(line.options.length > 0 || line.note) && (
        <span className="text-[13px] text-gold">{[...line.options, line.note].filter(Boolean).join(' · ')}</span>
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted">
          {line.status === 'void' ? t('Void: {reason}', { reason: line.voidReason ?? '' }) : isDraft ? t('Not sent yet') : t(TICKET_LABEL[line.ticketStatus ?? 'new'])}
        </span>
        {isDraft && can.order(role) && (
          <span className="flex items-center gap-3">
            <button type="button" aria-label={t('Remove one {name}', { name: line.name })} className="h-11 w-11 cursor-pointer rounded-full border border-line bg-surface-2 text-xl text-cream"
              onClick={() => void act(() => calls.setQuantity(order.id, line.id, line.quantity - 1))}>−</button>
            <span className="min-w-5 text-center font-medium">{line.quantity}</span>
            <button type="button" aria-label={t('Add one {name}', { name: line.name })} className="h-11 w-11 cursor-pointer rounded-full border border-line bg-surface-2 text-xl text-cream"
              onClick={() => void act(() => calls.setQuantity(order.id, line.id, Math.min(99, line.quantity + 1)))}>+</button>
          </span>
        )}
        {line.status === 'sent' && can.supervise(role) && order.status !== 'paid' && (
          <button type="button" className="btn btn-danger btn-sm" onClick={() => {
            const reason = window.prompt(t('Why is {name} being voided? Owners see this reason in the order.', { name: line.name }));
            if (reason?.trim()) void act(() => calls.voidLine(order.id, line.id, reason.trim()));
          }}>{t('Void')}</button>
        )}
      </div>
      <ErrorNote message={error} />
    </li>
  );
}

export function OrderScreen({ orderId }: { orderId: string }) {
  const t = useT();
  const { calls, go, role } = useWorkspace();
  const { data: menu, error: menuError } = usePolling(() => calls.menu(), 60_000, [calls]);
  const { data: order, error: orderError, setData: setOrder } = usePolling(() => calls.order(orderId), 15_000, [calls, orderId]);
  const [category, setCategory] = React.useState('all');
  const [search, setSearch] = React.useState('');
  const [picking, setPicking] = React.useState<MenuItem | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const editable = order && order.status !== 'paid' && order.status !== 'void' && can.order(role);
  const items = (menu ?? []).flatMap((c) => c.items.map((i) => ({ ...i, categoryName: c.name })))
    .filter((i) => (category === 'all' || i.categoryId === category) && i.name.toLowerCase().includes(search.trim().toLowerCase()));
  const drafts = order?.lines.filter((l) => l.status === 'draft') ?? [];
  const sent = order?.lines.filter((l) => l.status !== 'draft') ?? [];
  const draftTotal = drafts.reduce((n, l) => n + l.unitPrice * l.quantity, 0);
  const categoryTabs = useTabPill(category);

  const run = async (fn: () => Promise<Order | unknown>, after?: () => void) => {
    setBusy(true);
    setError(null);
    try {
      const result = await fn();
      if (result && typeof result === 'object' && 'lines' in result) setOrder(result as Order);
      after?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  };

  const add = (item: MenuItem, optionIds: string[] = [], quantity = 1, note = '') =>
    run(() => calls.addItem(orderId, { menuItemId: item.id, quantity, optionIds, note }), () => setPicking(null));

  return (
    <div className="flex min-h-screen min-w-0 flex-1 flex-wrap">
      <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-4 px-6 py-6 sm:px-8">
        <ScreenHeader
          back={<button type="button" onClick={() => go({ name: 'floor' })} className="link-btn group w-fit gap-1.5"><span className="inline-flex transition-transform duration-500 ease-out-expo group-hover:-translate-x-1"><Glyph name="arrow-left" /></span>{t('Floor')}</button>}
          title={<>{t('Table {n}', { n: order?.tableLabel ?? '…' })} <span className="font-sans text-base font-normal not-italic text-muted">· {t('{n} guests', { n: order?.guests ?? '–' })}{order?.serverName ? ` · ${order.serverName}` : ''}</span></>}>
          {editable && (
            <label className="flex h-12 w-60 items-center gap-2.5 rounded-full border border-line bg-ink-deep/60 px-4 text-muted transition-[border-color,box-shadow] duration-300 focus-within:border-gold focus-within:shadow-[0_0_0_4px_rgb(226_189_134/0.12)]">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.6}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
              <span className="sr-only">{t('Search menu')}</span>
              <input type="search" placeholder={t('Search menu')} value={search} onChange={(e) => setSearch(e.target.value)} className="min-w-0 flex-1 border-0 bg-transparent text-sm text-cream outline-none" />
            </label>
          )}
        </ScreenHeader>
        <ErrorNote message={error ?? orderError ?? menuError} />

        {editable ? (
          <>
            <div ref={categoryTabs.ref} role="tablist" aria-label={t('Menu category')} className="dn-tabs flex gap-2 overflow-x-auto pb-0.5">
              {categoryTabs.pill}
              {[{ id: 'all', name: t('All') }, ...(menu ?? [])].map((c) => (
                <button key={c.id} type="button" role="tab" aria-selected={category === c.id} onClick={() => setCategory(c.id)}
                  className={`chip flex-none whitespace-nowrap ${category === c.id ? 'chip-on' : ''}`}>{c.name}</button>
              ))}
            </div>
            {menu && items.length === 0 && <p className="text-muted">{menu.length ? t('No dishes match.') : t('The menu is empty. Owners and managers add dishes in Setup.')}</p>}
            <div key={category} className="dn-stagger grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-3 pb-6">
              {items.map((item) => (
                <button key={item.id} type="button" disabled={!item.available || busy}
                  onClick={() => (item.options.length ? setPicking(item) : void add(item))}
                  aria-label={item.available ? t('Add {name}, {price}', { name: item.name, price: taka(item.price) }) : t('{name}, sold out', { name: item.name })}
                  className="panel dn-lift dn-spot relative isolate flex min-h-[118px] cursor-pointer flex-col justify-between gap-2.5 overflow-hidden p-4 text-left text-cream hover:border-line disabled:cursor-not-allowed disabled:bg-ink-deep disabled:text-faint">
                  <span className="flex flex-col gap-1.5">
                    <span className="t-item">{item.name}</span>
                    {item.description && <span className="text-xs leading-snug text-muted">{item.description}</span>}
                  </span>
                  <span className="flex items-center justify-between gap-2">
                    <span className={`font-mono text-[15px] font-medium ${item.available ? 'text-gold' : ''}`}>{taka(item.price)}</span>
                    {!item.available && <span className="rounded-full border border-line px-2 py-1 text-[11px] font-medium text-muted">{t('Sold out')}</span>}
                    {item.available && item.portionsLeft !== null && item.portionsLeft <= 5 ? (
                      <span className="rounded-full bg-ember px-2 py-1 text-[11px] font-medium text-on-light">{item.portionsLeft === 0 ? t('Check stock') : t('{n} left', { n: item.portionsLeft })}</span>
                    ) : item.available && item.options.length > 0 && <span className="rounded-full border border-gold-soft px-2 py-1 text-[11px] font-medium text-gold">{t('Options')}</span>}
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : order && (
          <section className="panel p-7">
            <p className="m-0 text-muted">{order.status === 'paid' ? t('This visit is paid and closed.') : order.status === 'void' ? t('This visit was cancelled.') : t('You can view this order but not change it.')}</p>
          </section>
        )}
      </main>

      <aside aria-label={t('Order ticket')} className="relative isolate flex w-full flex-col border-l border-gold-hair bg-surface lg:h-screen lg:w-[380px] lg:flex-none lg:sticky lg:top-0">
        <div aria-hidden="true" className="kantha" />
        <div className="flex items-baseline justify-between border-b border-gold-hair px-6 pb-3.5 pt-5">
          <h2 className="t-section">{t('Ticket')}</h2>
          <span className="eyebrow">{order?.status === 'billed' ? t('Bill printed') : order?.status ? t(order.status) : ''}</span>
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-6 py-2">
          {drafts.length === 0 && sent.length === 0 && <p className="my-6 text-sm text-muted">{t('Tap a dish to add it. New dishes go to the kitchen when you press Send.')}</p>}
          {order && drafts.length > 0 && <ul className="m-0 list-none p-0">{drafts.map((l) => <LineRow key={l.id} line={l} order={order} onChange={setOrder} />)}</ul>}
          {order && sent.length > 0 && (
            <div className="mt-4 flex flex-col">
              <span className="eyebrow">{t('Sent to the kitchen')}</span>
              <ul className="m-0 list-none p-0">{sent.map((l) => <LineRow key={l.id} line={l} order={order} onChange={setOrder} />)}</ul>
            </div>
          )}
        </div>
        {order && (
          <div className="flex flex-col gap-3 border-t border-gold-line px-6 pb-6 pt-4">
            {drafts.length > 0 && <div className="flex justify-between text-sm text-muted"><span>{t('Not sent ({n})', { n: drafts.reduce((n, l) => n + l.quantity, 0) })}</span><span className="font-mono text-xl font-medium text-cream"><CountUp value={draftTotal} format={(n) => taka(Math.round(n * 100) / 100)} /></span></div>}
            {editable && (
              <button type="button" className="btn btn-gold btn-lg" disabled={busy || drafts.length === 0} onClick={() => void run(() => calls.send(orderId))}>
                {t('Send to kitchen')}
              </button>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              {can.bill(role) && order.status !== 'paid' && order.status !== 'void' && (
                <button type="button" className="btn" disabled={busy || sent.length === 0 || drafts.length > 0}
                  onClick={() => order.status === 'billed' && order.billId
                    ? go({ name: 'bills', billId: order.billId })
                    : void run(async () => go({ name: 'bills', billId: (await calls.prepareBill(orderId)).id }))}>
                  {order.status === 'billed' ? t('Open bill') : t('Print bill')}
                </button>
              )}
              {editable && sent.length === 0 && (
                <button type="button" className="btn btn-danger" disabled={busy} onClick={() => {
                  if (window.confirm(t('Cancel this visit? Use this when guests leave before ordering.'))) void run(() => calls.cancelOrder(orderId), () => go({ name: 'floor' }));
                }}>{t('Guests left')}</button>
              )}
            </div>
          </div>
        )}
      </aside>
      {picking && <DishSheet item={picking} onClose={() => setPicking(null)} onAdd={(ids, q, note) => void add(picking, ids, q, note)} />}
    </div>
  );
}
