import React from 'react';
import { useReducedMotion } from '../motion';
import { useT } from '../../lib/i18n';

/*
 * Moving demos of the product for the front page. Everything here is sample data for a made-up
 * restaurant, drawn in the browser; nothing talks to the API.
 */

const STATES = [
  ['free', 'Free', 'rgb(246 234 222 / 0.3)'], ['reserved', 'Reserved', 'rgb(226 189 134 / 0.55)'], ['seated', 'Seated', '#e2bd86'],
  ['cooking', 'Cooking', '#ff7a5c'], ['ready', 'Ready', '#9fd1a6'], ['served', 'Served', 'rgb(246 234 222 / 0.5)'], ['bill', 'Bill', '#8fb8d6'],
] as const;

type Shape = 'round' | 'sq' | 'long';
const TABLES: [number, Shape, number, number, number][] = [
  [1, 'round', 12, 30, 2], [2, 'round', 24, 30, 4], [3, 'sq', 36, 30, 6], [4, 'long', 51, 30, 3],
  [5, 'sq', 12, 72, 1], [6, 'round', 24, 72, 4], [7, 'long', 39, 72, 5], [8, 'sq', 54, 72, 2],
  [9, 'round', 75, 26, 0], [10, 'round', 87, 26, 3], [11, 'sq', 75, 58, 4], [12, 'sq', 87, 58, 6], [13, 'long', 81, 86, 2], [14, 'round', 66, 86, 0],
];
const EVENT_TEXT: Record<string, string> = {
  reserved: 'Table {n} booked for 8:15', seated: 'Table {n} seated', cooking: 'Table {n} order fired',
  ready: 'Table {n} ready to run', served: 'Table {n} served', bill: 'Table {n} asked for the bill', free: 'Table {n} paid and free',
};

/** `text` is English source text; it is translated when shown, so the feed follows a language switch. */
type FeedItem = { id: number; text: string; n: number; colour: string; time: string };

/** A floor plan whose tables move through the evening on their own, with a feed of what just happened. */
export function LiveFloor() {
  const reduced = useReducedMotion();
  const t = useT();
  const [states, setStates] = React.useState(() => TABLES.map((t) => t[4]));
  const [popped, setPopped] = React.useState<number | null>(null);
  const [covers, setCovers] = React.useState(86);
  const [feed, setFeed] = React.useState<FeedItem[]>([
    { id: 3, text: 'Table {n} ready to run', n: 10, colour: '#9fd1a6', time: '7:41' },
    { id: 2, text: 'Table {n} order fired', n: 12, colour: '#ff7a5c', time: '7:39' },
    { id: 1, text: 'Table {n} seated, party of 6', n: 3, colour: '#e2bd86', time: '7:38' },
  ]);
  const minute = React.useRef(42);
  const nextId = React.useRef(4);

  const statesRef = React.useRef(states);
  React.useEffect(() => {
    if (reduced) return;
    const timer = setInterval(() => {
      const k = Math.floor(Math.random() * TABLES.length);
      const next = [...statesRef.current];
      next[k] = (next[k]! + 1) % STATES.length;
      statesRef.current = next;
      const [key, , colour] = STATES[next[k]!]!;
      minute.current += 1;
      const time = `${7 + Math.floor(minute.current / 60)}:${String(minute.current % 60).padStart(2, '0')}`;
      const id = nextId.current++;
      setStates(next);
      setFeed((f) => [{ id, text: EVENT_TEXT[key]!, n: TABLES[k]![0], colour, time }, ...f].slice(0, 5));
      if (key === 'seated') setCovers((c) => c + 4);
      setPopped(k);
      setTimeout(() => setPopped(null), 500);
    }, 1900);
    return () => clearInterval(timer);
  }, [reduced]);

  const open = states.filter((s) => s !== 0).length;
  return (
    <div className="lp-wbody">
      <div className="lp-floorwrap">
        <div className="lp-kpis">
          <div className="lp-kpi"><small>{t('Covers tonight')}</small><b>{covers}</b></div>
          <div className="lp-kpi"><small>{t('Tables open')}</small><b>{open} / 14</b></div>
          <div className="lp-kpi"><small>{t('Avg ticket')}</small><b>৳1,840</b></div>
          <div className="lp-kpi"><small>{t('Longest wait')}</small><b>11:04</b></div>
        </div>
        <div className="lp-floor" role="img" aria-label={t('Sample floor plan with fourteen tables changing state')}>
          <div className="zone" style={{ left: 14, top: 10 }}>{t('Window')}</div>
          <div className="zone" style={{ left: 14, bottom: 10 }}>{t('Main hall')}</div>
          <div className="zone" style={{ right: 14, top: 10 }}>{t('Terrace')}</div>
          <div className="wall" style={{ left: '64%', top: 0, bottom: '38%', width: 1 }} />
          {TABLES.map(([n, shape, x, y], i) => {
            const [key, label] = STATES[states[i]!]!;
            return (
              <div key={n} className={`lp-tb ${shape} ${key}${popped === i ? ' pop' : ''}`} style={{ left: `${x}%`, top: `${y}%` }}>
                <div><b>{n}</b><small>{t(label)}</small></div>
              </div>
            );
          })}
        </div>
        <div className="lp-legend">
          {STATES.map(([key, label, colour]) => <div key={key}><i style={{ background: colour }} />{t(label)}</div>)}
        </div>
      </div>
      <aside className="lp-side">
        <h4>{t('Happening now')}</h4>
        <div className="lp-feed">
          {feed.map((e) => (
            <div key={e.id} className="lp-ev"><i style={{ background: e.colour }} /><span>{t(e.text, { n: e.n })}</span><em>{e.time}</em></div>
          ))}
        </div>
      </aside>
    </div>
  );
}

const DISHES: [string, string][] = [['Beef tehari', ''], ['Kacchi biryani', 'Extra aloo'], ['Shorshe ilish', 'No mustard oil'], ['Chicken rezala', ''],
  ['Bhuna khichuri', ''], ['Morog polao', 'No peanuts'], ['Chingri malai', ''], ['Beef kala bhuna', 'Mild']];
const SERVERS = ['Rakib', 'Nadia', 'Tanvir', 'Mitu'];

type DemoTicket = { id: number; table: number; server: string; age: number; out: boolean; items: { qty: number; dish: string; note: string }[] };

function makeTicket(id: number, age: number): DemoTicket {
  const table = 1 + Math.floor(Math.random() * 14);
  const count = 2 + Math.floor(Math.random() * 2);
  return {
    id, table, server: SERVERS[table % 4]!, age, out: false,
    items: Array.from({ length: count }, () => {
      const [dish, note] = DISHES[Math.floor(Math.random() * DISHES.length)]!;
      return { qty: 1 + Math.floor(Math.random() * 3), dish, note };
    }),
  };
}

/** A kitchen rail on a sped-up clock: tickets warm from sage to brass to coral, and the oldest is bumped every few seconds. */
export function KitchenDemo() {
  const reduced = useReducedMotion();
  const tr = useT();
  const nextId = React.useRef(26);
  const [tickets, setTickets] = React.useState<DemoTicket[]>(() => [760, 640, 520, 300, 140, 30].map((age, i) => makeTicket(20 + i, age)));

  const ticketsRef = React.useRef(tickets);
  ticketsRef.current = tickets;
  const bump = React.useCallback((id: number) => {
    setTickets((all) => all.map((t) => (t.id === id ? { ...t, out: true } : t)));
    setTimeout(() => setTickets((all) => all.filter((t) => t.id !== id)), 700);
  }, []);

  React.useEffect(() => {
    if (reduced) return;
    const clock = setInterval(() => setTickets((all) => all.map((t) => (t.out ? t : { ...t, age: t.age + 20 }))), 1000);
    const flow = setInterval(() => {
      const first = ticketsRef.current.find((t) => !t.out);
      if (first) bump(first.id);
      const fresh = makeTicket(nextId.current++, 0);
      setTimeout(() => setTickets((all) => [...all, fresh]), 500);
    }, 3600);
    return () => { clearInterval(clock); clearInterval(flow); };
  }, [reduced, bump]);

  const live = tickets.filter((t) => !t.out);
  const average = live.reduce((n, t) => n + t.age, 0) / Math.max(1, live.length);
  const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  return (
    <div className="lp-kds">
      <div className="top"><span><b>{tr('Hot line')}</b> · {tr('{n} open', { n: live.length })}</span><span>{tr('Average')} <b className="num">{clock(average)}</b> · {tr('Target')} 12:00</span></div>
      <div className="lp-rail">
        {tickets.map((t) => (
          <div key={t.id} className={`lp-tk${t.age >= 720 ? ' late' : t.age >= 480 ? ' amber' : ''}${t.out ? ' out' : ''}`}>
            <div className="h"><b>T{t.table}</b><span>{clock(t.age)}</span></div>
            <div className="who">#{t.id} · {tr(t.server)}</div>
            <ul>
              {t.items.map((item, i) => (
                <React.Fragment key={i}>
                  <li><b>{item.qty}×</b>{tr(item.dish)}</li>
                  {item.note && <div className="mod">{tr(item.note)}</div>}
                </React.Fragment>
              ))}
            </ul>
            <button type="button" onClick={() => bump(t.id)}>{tr('Bump')}</button>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The four steps of one table's night, shown on a tablet beside the story text. */
export function StoryDevice({ step }: { step: number }) {
  const reduced = useReducedMotion();
  const t = useT();
  const [total, setTotal] = React.useState(0);
  React.useEffect(() => {
    if (step !== 3) return;
    if (reduced) { setTotal(4860); return; }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / 1400);
      setTotal(Math.round(4860 * (1 - Math.pow(1 - k, 4))));
      if (k < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [step, reduced]);
  const k = (n: number) => ({ '--k': n }) as React.CSSProperties;
  const on = (n: number) => `lp-st${step === n ? ' on' : ''}`;
  return (
    <div className="lp-dev">
      <div className="hd"><span><b>{t('Table {n}', { n: 6 })}</b> · {t('Window')}</span><span className="num">{['7:42 PM', '7:49 PM', '8:01 PM', '8:46 PM'][step]}</span></div>
      <div className={on(0)}>
        <div className="x lp-tag" style={k(0)}><i style={{ background: 'var(--color-gold)' }} />{t('Seated by Nadia')}</div>
        <div className="x big" style={k(1)}>{t('Party of four')}</div>
        <div className="x lp-faces" style={k(2)}><i style={{ background: '#e2bd86' }}>RA</i><i style={{ background: '#c99a8b' }}>SM</i><i style={{ background: '#9fb6c9' }}>TK</i><i style={{ background: '#a9c9a0' }}>FN</i></div>
        <div className="x lp-row" style={k(3)}><span>{t('Note')}</span><span>{t('Birthday, window seat asked')}</span></div>
        <div className="x lp-row" style={k(4)}><span>{t('Server')}</span><span>{t('Rakib')}</span></div>
      </div>
      <div className={on(1)}>
        <div className="x lp-tag" style={k(0)}><i style={{ background: 'var(--color-ember)' }} />{t('Sent to kitchen')}</div>
        <div className="x lp-send" style={k(1)}><i /></div>
        <div className="x lp-row" style={k(2)}><span>2 × {t('Beef tehari')}</span><span>{t('Hot line')}</span></div>
        <div className="x lp-row" style={k(3)}><span>1 × {t('Shorshe ilish')}</span><span>{t('Hot line')}</span></div>
        <div className="x lp-row" style={k(4)}><span>4 × {t('Borhani')}</span><span>{t('Bar')}</span></div>
        <div className="x" style={{ ...k(5), color: 'var(--color-ember)', fontSize: 14 }}>{t('No peanuts on seat 3')}</div>
      </div>
      <div className={on(2)}>
        <div className="x lp-tag" style={k(0)}><i style={{ background: 'var(--color-sage)' }} />{t('Ready at the pass')}</div>
        <div className="x lp-ring" style={k(1)}>
          <svg viewBox="0 0 100 100" aria-hidden="true"><circle className="bgr" cx="50" cy="50" r="44" /><circle className="fg" cx="50" cy="50" r="44" pathLength={1} /></svg>
          <div><span><b>11:24</b><span className="small">{t('from order')}</span></span></div>
        </div>
        <div className="x lp-row" style={k(2)}><span>{t('Runner')}</span><span>{t('Rakib, on the way')}</span></div>
      </div>
      <div className={on(3)}>
        <div className="x lp-row" style={k(0)}><span>{t('Food')}</span><span>৳3,960</span></div>
        <div className="x lp-row" style={k(1)}><span>{t('Drinks')}</span><span>৳640</span></div>
        <div className="x lp-row" style={k(2)}><span>{t('VAT and service')}</span><span>৳260</span></div>
        <div className="x big num" style={k(3)}>৳{total.toLocaleString('en-IN')}</div>
        <div className="x" style={{ ...k(4), display: 'flex', gap: 8, flexWrap: 'wrap' }}><span className="lp-tag">{t('Split {n} ways', { n: 2 })}</span><span className="lp-tag">{t('bKash')}</span><span className="lp-tag">{t('Card')}</span></div>
        <div className="lp-paid">{t('Paid')}</div>
      </div>
    </div>
  );
}

/** Tonight's reservation slots filling in one after another. */
export function Slots({ shown }: { shown: boolean }) {
  const [filled, setFilled] = React.useState<Set<number>>(new Set());
  React.useEffect(() => {
    if (!shown) return;
    const order = Array.from({ length: 18 }, (_, i) => i).sort(() => Math.random() - 0.5).slice(0, 12);
    const timers = order.map((i, k) => setTimeout(() => setFilled((f) => new Set(f).add(i)), 200 + k * 120));
    return () => timers.forEach(clearTimeout);
  }, [shown]);
  return <div className="vis lp-slots">{Array.from({ length: 18 }, (_, i) => <i key={i} className={filled.has(i) ? 'f' : ''} />)}</div>;
}

/** One dish switching between on the menu and sold out. */
export function Toggle86() {
  const reduced = useReducedMotion();
  const [on, setOn] = React.useState(false);
  React.useEffect(() => {
    if (reduced) return;
    const timer = setInterval(() => setOn((v) => !v), 2400);
    return () => clearInterval(timer);
  }, [reduced]);
  return <i className={`lp-sw${on ? ' on' : ''}`} />;
}
