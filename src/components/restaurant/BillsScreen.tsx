import React from 'react';
import { clockTime, taka, usePolling } from '../../lib/format';
import { PAYMENT_METHODS, type PaymentMethod, type Receipt } from '../../types';
import { ErrorNote } from '../ui';
import { BrandMark } from '../brand';
import { CountUp, Skeleton, useTabPill } from '../motion';
import { ScreenHeader } from './Rail';
import { can, useWorkspace } from './workspace';
import { useT } from '../../lib/i18n';

const METHOD_LABELS: Record<PaymentMethod, string> = { cash: 'Cash', card: 'Card', bkash: 'bKash', nagad: 'Nagad' };

/**
 * The printed slip, sized for 80 mm thermal paper. Before payment it is marked as a bill, not a receipt.
 * It stays in English whichever language the staff use, since it goes to the guest and the tax records.
 */
function PrintedReceipt({ receipt }: { receipt: Receipt }) {
  const { bill, lines, restaurant } = receipt;
  const paid = bill.status === 'paid';
  const change = bill.payments.reduce((n, p) => n + (p.tendered !== null ? p.tendered - p.amount : 0), 0);
  const row = (label: React.ReactNode, value: React.ReactNode, strong = false) => (
    <div className={`flex justify-between gap-2 ${strong ? 'text-[15px] font-medium' : ''}`}><span>{label}</span><span>{value}</span></div>
  );
  return (
    <div className="print-area mx-auto flex w-[310px] flex-col gap-2.5 bg-[#fbf7f0] px-4 pb-6 pt-5 font-mono text-xs leading-relaxed text-on-light shadow-[0_10px_30px_rgb(0_0_0/0.45)]">
      <div className="text-center font-display text-[26px] font-light leading-none">{restaurant.name}</div>
      <div className="text-center">{restaurant.address}, {restaurant.area}<br />{restaurant.phone}{restaurant.vatBin && <><br />BIN {restaurant.vatBin}</>}</div>
      <div className="border-t border-dashed border-[#6b5643]" />
      {!paid && <div className="text-center font-medium">BILL: NOT A RECEIPT</div>}
      {row(`${paid ? 'Receipt' : 'Bill'} #${String(bill.number).padStart(4, '0')}`, new Date(paid ? bill.paidAt! : bill.createdAt).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', hour: 'numeric', minute: '2-digit' }))}
      {row(`Table ${bill.tableLabel} · ${bill.guests} guests`, bill.serverName ?? '')}
      <div className="border-t border-dashed border-[#6b5643]" />
      {lines.map((l) => (
        <div key={l.id}>
          {row(`${l.quantity} ${l.name}`, (l.unitPrice * l.quantity).toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
          {l.options.length > 0 && <div className="pl-4 italic">{l.options.join(', ')}</div>}
        </div>
      ))}
      <div className="border-t border-dashed border-[#6b5643]" />
      {row('Subtotal', bill.subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
      {bill.discount > 0 && row('Discount', `-${bill.discount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`)}
      {bill.serviceCharge > 0 && row(`Service ${bill.serviceChargePct}%`, bill.serviceCharge.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
      {bill.vat > 0 && row(`VAT ${bill.vatPct}%`, bill.vat.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
      {row('TOTAL ৳', bill.total.toLocaleString('en-IN', { minimumFractionDigits: 2 }), true)}
      {bill.payments.map((p) => row(METHOD_LABELS[p.method] + (p.reference ? ` ${p.reference}` : ''), p.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })))}
      {change > 0 && row('Change', change.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
      {restaurant.receiptFooter && <><div className="border-t border-dashed border-[#6b5643]" /><div className="text-center">{restaurant.receiptFooter}</div></>}
      <div className="mt-1 flex items-center justify-center gap-1.5 text-[11px]"><BrandMark size={18} tone="mono" />Powered by DineNiro</div>
    </div>
  );
}

function PaymentForm({ receipt, onPaid }: { receipt: Receipt; onPaid: (r: Receipt) => void }) {
  const t = useT();
  const { calls } = useWorkspace();
  const { bill } = receipt;
  const remaining = Math.round((bill.total - bill.paid) * 100) / 100;
  const [method, setMethod] = React.useState<PaymentMethod>('cash');
  const methodTabs = useTabPill(method, 'pill', '[aria-checked="true"]');
  const [ways, setWays] = React.useState(1);
  const share = Math.min(remaining, Math.ceil((bill.total / ways) * 100) / 100);
  const [amount, setAmount] = React.useState(String(remaining));
  const [tendered, setTendered] = React.useState('');
  const [reference, setReference] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => { setAmount(String(ways > 1 ? share : remaining)); }, [ways, remaining, share]);

  const value = Number(amount);
  const cashIn = Number(tendered);
  const change = method === 'cash' && tendered ? Math.round((cashIn - value) * 100) / 100 : 0;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await calls.pay(bill.id, {
        method, amount: value,
        tendered: method === 'cash' && tendered ? cashIn : undefined,
        reference: method === 'bkash' || method === 'nagad' || method === 'card' ? reference.trim() || undefined : undefined,
      });
      setTendered('');
      setReference('');
      onPaid(await calls.receipt(bill.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record the payment.');
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <ErrorNote message={error} />
      <div className="flex flex-col gap-2.5">
        <h3 className="eyebrow m-0">{t('Split')}</h3>
        <div className="flex items-center justify-between rounded-2xl border border-gold-line bg-surface px-4 py-3">
          <span className="text-[15px]">{t('Ways')}</span>
          <span className="flex items-center gap-4">
            <button type="button" className="h-11 w-11 cursor-pointer rounded-full border border-line bg-surface-2 text-xl text-cream" aria-label={t('One fewer way')} onClick={() => setWays(Math.max(1, ways - 1))}>−</button>
            <span className="min-w-6 text-center font-mono text-xl font-medium">{ways}</span>
            <button type="button" className="h-11 w-11 cursor-pointer rounded-full border border-line bg-surface-2 text-xl text-cream" aria-label={t('One more way')} onClick={() => setWays(Math.min(20, ways + 1))}>+</button>
          </span>
          <span key={ways} className="dn-rise font-mono text-lg font-medium text-gold">{ways > 1 ? t('{amount} each', { amount: taka(Math.ceil((bill.total / ways) * 100) / 100) }) : t('Whole bill')}</span>
        </div>
      </div>
      <div className="flex flex-col gap-2.5">
        <h3 className="eyebrow m-0">{ways > 1 ? t('Payment {n} of {total}', { n: bill.payments.length + 1, total: ways }) : t('Payment {n}', { n: bill.payments.length + 1 })}</h3>
        <div ref={methodTabs.ref} role="radiogroup" aria-label={t('Payment method')} className="dn-tabs dn-tabs-square grid grid-cols-4 gap-2.5">
          {methodTabs.pill}
          {PAYMENT_METHODS.map((m) => (
            <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => setMethod(m)}
              className={`min-h-16 cursor-pointer rounded-2xl border text-[15px] font-medium transition-colors duration-500 ${method === m ? 'border-transparent bg-transparent text-on-light' : 'border-gold-line bg-surface-2 text-cream'}`}>
              {t(METHOD_LABELS[m])}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="field">{t('Amount (৳)')}<input className="input text-lg font-medium" inputMode="decimal" required value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        {method === 'cash' ? (
          <label className="field">{t('Cash received (৳)')}<input className="input text-lg font-medium" inputMode="decimal" value={tendered} onChange={(e) => setTendered(e.target.value)} placeholder={String(Math.ceil(value / 500) * 500 || '')} /></label>
        ) : (
          <label className="field">{method === 'card' ? t('Card slip number (optional)') : t('Transaction ID')}
            <input className="input" required={method !== 'card'} value={reference} onChange={(e) => setReference(e.target.value)} maxLength={100} />
          </label>
        )}
      </div>
      {change > 0 && <div className="dn-rise flex items-center justify-between rounded-xl bg-ok-bg px-4 py-3 text-ok"><span>{t('Change due')}</span><span className="font-mono text-xl font-medium"><CountUp value={change} format={(n) => taka(Math.round(n * 100) / 100)} /></span></div>}
      {change < 0 && <p className="m-0 text-sm text-warn">{t('Cash received is less than the amount.')}</p>}
      <button type="submit" className="btn btn-gold btn-lg" disabled={busy || !(value > 0) || change < 0}>{t('Take {amount}', { amount: taka(value || 0) })}</button>
    </form>
  );
}

function BillDetail({ billId, onChanged }: { billId: string; onChanged: () => void }) {
  const t = useT();
  const { calls, role } = useWorkspace();
  const { data: receipt, error, setData } = usePolling(() => calls.receipt(billId), 20_000, [calls, billId]);
  const [discount, setDiscount] = React.useState('');
  const [discountError, setDiscountError] = React.useState<string | null>(null);

  if (!receipt) return <div className="p-8"><ErrorNote message={error} />{!error && <Skeleton rows={4} className="max-w-xl" />}</div>;
  const { bill } = receipt;
  const applyDiscount = async () => {
    setDiscountError(null);
    try {
      await calls.prepareBill(bill.orderId, Number(discount) || 0);
      setData(await calls.receipt(billId));
      setDiscount('');
      onChanged();
    } catch (err) {
      setDiscountError(err instanceof Error ? err.message : 'Could not apply the discount.');
    }
  };

  return (
    <div className="dn-rise flex flex-wrap gap-8 p-6 sm:p-8">
      <div className="flex flex-none flex-col items-center gap-4">
        <PrintedReceipt receipt={receipt} />
        <button type="button" className="btn w-[310px]" onClick={() => window.print()}>{bill.status === 'paid' ? t('Print receipt') : t('Print bill')}</button>
      </div>
      <div className="flex min-w-[300px] flex-1 flex-col gap-5">
        <div className="flex items-baseline justify-between">
          <h2 className="t-title">{t('Table {n}', { n: bill.tableLabel })}</h2>
          <span className="font-mono text-[28px] font-medium text-gold">{taka(bill.total)}</span>
        </div>
        {bill.status === 'paid' ? (
          <p className="m-0 rounded bg-ok-bg px-4 py-3 text-ok">{t('Paid in full at {time}. The table is free again.', { time: clockTime(bill.paidAt!) })}</p>
        ) : (
          <>
            {bill.paid > 0 && <p className="m-0 text-muted">{t('{amount} paid', { amount: taka(bill.paid) })} · <span className="font-medium text-cream">{t('{amount} left', { amount: taka(Math.round((bill.total - bill.paid) * 100) / 100) })}</span></p>}
            {can.supervise(role) && bill.payments.length === 0 && (
              <div className="flex flex-wrap items-end gap-2.5">
                <label className="field flex-1">{t('Discount on food (৳)')}<input className="input" inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder={bill.discount ? String(bill.discount) : '0'} /></label>
                <button type="button" className="btn" onClick={() => void applyDiscount()}>{t('Apply')}</button>
              </div>
            )}
            <ErrorNote message={discountError} />
            {can.takePayment(role) ? <PaymentForm receipt={receipt} onPaid={(r) => { setData(r); onChanged(); }} /> : <p className="m-0 text-muted">{t('A cashier or manager takes the payment.')}</p>}
          </>
        )}
      </div>
    </div>
  );
}

export function BillsScreen({ billId }: { billId?: string }) {
  const t = useT();
  const { calls, go } = useWorkspace();
  const { data: bills, error, refresh } = usePolling(() => calls.bills(), 10_000, [calls]);
  // With no bill chosen, show the oldest open one, and keep showing it after it is paid.
  const [autoId, setAutoId] = React.useState<string | undefined>();
  const firstOpen = bills?.find((b) => b.status === 'open')?.id;
  React.useEffect(() => { if (!autoId && firstOpen) setAutoId(firstOpen); }, [autoId, firstOpen]);
  const selected = billId ?? autoId ?? firstOpen;

  return (
    <div className="flex min-h-screen min-w-0 flex-1 flex-wrap">
      <aside aria-label={t('Bills')} className="relative isolate flex w-full flex-col gap-4 border-r border-gold-hair bg-surface px-5 py-6 lg:w-[320px] lg:flex-none">
        <ScreenHeader title={t('Bills')} />
        <ErrorNote message={error} />
        {bills?.length === 0 && <p className="m-0 text-sm text-muted">{t('No bills yet today. Print one from a table\'s order.')}</p>}
        <ul className="dn-stagger m-0 flex list-none flex-col p-0">
          {bills?.map((b) => (
            <li key={b.id}>
              <button type="button" onClick={() => go({ name: 'bills', billId: b.id })} aria-current={b.id === selected ? 'true' : undefined}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border-0 border-b border-gold-hair bg-transparent px-2 py-3 text-left text-cream transition-colors duration-300 ${b.id === selected ? 'bg-raised' : 'hover:bg-surface-2'}`}>
                <span className="flex flex-1 flex-col gap-1">
                  <span className="text-sm font-medium">#{String(b.number).padStart(4, '0')} · {t('Table {n}', { n: b.tableLabel })}</span>
                  <span className="text-xs text-faint">{clockTime(b.paidAt ?? b.createdAt)} · {b.status === 'paid' ? (b.methods || t('paid')) : b.paid > 0 ? t('{amount} paid', { amount: taka(b.paid) }) : t('waiting')}</span>
                </span>
                <span className="font-mono text-sm">{taka(b.total)}</span>
                <span className={`rounded-full px-2 py-1 text-[11px] font-medium transition-colors duration-500 ${b.status === 'paid' ? 'bg-ok-bg text-ok' : 'bg-warn-bg text-warn'}`}>{b.status === 'paid' ? t('Paid') : t('Open')}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <main className="min-w-0 flex-1">
        {selected ? <BillDetail key={selected} billId={selected} onChanged={() => void refresh()} /> : <p className="p-8 text-muted">{t('Choose a bill.')}</p>}
      </main>
    </div>
  );
}
