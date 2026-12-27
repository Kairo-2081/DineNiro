import React from 'react';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { ApplyForm } from './ApplyForm';
import { ErrorNote, Glyph, TopBar } from './ui';
import { LangSwitch, useLang, useT } from '../lib/i18n';
import { BrandMark } from './brand';
import { CountUp, LiveBackground, SplitText, useMagnetic, useReducedMotion } from './motion';
import { KitchenDemo, LiveFloor, Slots, StoryDevice, Toggle86 } from './landing/demos';
import './landing/landing.css';

function SignInForm({ onApply }: { onApply: () => void }) {
  const { setSession } = useAuth();
  const t = useT();
  const [identifier, setIdentifier] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setSession(await api.login(identifier.trim(), password));
    } catch (err) {
      setError(err instanceof Error ? t(err.message) : t('Could not sign in.'));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="glass dn-dialog relative isolate flex flex-col gap-5 p-8 sm:p-9" aria-labelledby="signin-title">
      <div className="flex flex-col gap-2">
        <h2 id="signin-title" className="t-title">{t('Sign in')}</h2>
      </div>
      <ErrorNote message={error} />
      <label className="field">
        {t('Email or username')}
        <input className="input" autoComplete="username" autoFocus value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
      </label>
      <label className="field">
        {t('Password')}
        <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </label>
      <button type="submit" className="btn btn-gold btn-lg" disabled={busy}>{busy ? t('Signing in…') : t('Sign in')}</button>
      <p className="m-0 text-center text-sm text-muted">
        {t('Running a restaurant?')}{' '}
        <button type="button" onClick={onApply} className="cursor-pointer border-0 bg-transparent p-0 font-medium text-gold underline-offset-4 hover:underline">
          {t('Apply to join DineNiro')}
        </button>
      </p>
    </form>
  );
}

/** The sign-in form in a frosted sheet over the page. Escape or a click outside closes it. */
function SignInSheet({ onClose, onApply }: { onClose: () => void; onApply: () => void }) {
  const t = useT();
  React.useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={t('Sign in')} className="lp-sheet dn-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div><SignInForm onApply={onApply} /></div>
    </div>
  );
}

/** A curtain with the name, shown once per visit so staff signing in later aren't kept waiting. */
function Curtain({ onDone }: { onDone: () => void }) {
  const [count, setCount] = React.useState(0);
  const [lifting, setLifting] = React.useState(false);
  React.useEffect(() => {
    let n = 0;
    const timer = setInterval(() => {
      n = Math.min(100, n + Math.ceil(Math.random() * 9));
      setCount(n);
      if (n >= 100) {
        clearInterval(timer);
        setTimeout(() => { setLifting(true); onDone(); }, 250);
      }
    }, 45);
    return () => clearInterval(timer);
  }, [onDone]);
  const [gone, setGone] = React.useState(false);
  React.useEffect(() => { if (lifting) { const t = setTimeout(() => setGone(true), 1200); return () => clearTimeout(t); } }, [lifting]);
  if (gone) return null;
  return (
    <div className={`lp-pre${lifting ? ' go' : ''}`} aria-hidden="true">
      <div className="w">{[...'DineNiro'].map((c, i) => <span key={i} className={i > 3 ? 'g' : ''} style={{ '--i': i } as React.CSSProperties}>{c}</span>)}</div>
      <div className="ct">{String(count).padStart(3, '0')}</div>
      <div className="ln" style={{ width: `${count}%` }} />
    </div>
  );
}

/** Marks itself `data-in` the first time it scrolls into view. */
function useSeen<T extends HTMLElement>() {
  const ref = React.useRef<T>(null);
  const [seen, setSeen] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry?.isIntersecting) { setSeen(true); observer.disconnect(); } }, { rootMargin: '0px 0px -8% 0px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, seen] as const;
}

/** Fades and lifts in when it scrolls into view, after `delay` ms. */
function In({ children, delay = 0, className = '', as: Tag = 'div' }: { children: React.ReactNode; delay?: number; className?: string; as?: React.ElementType }) {
  const [ref, seen] = useSeen<HTMLElement>();
  return <Tag ref={ref} className={`dn-reveal ${className}`} data-in={seen || undefined} style={{ '--d': `${delay}ms` } as React.CSSProperties}>{children}</Tag>;
}

function Figure({ value, label, delay }: { value: number; label: string; delay: number }) {
  const [ref, seen] = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} className="lp-fig dn-reveal" data-in={seen || undefined} style={{ '--d': `${delay}ms` } as React.CSSProperties}>
      <b className="big">{seen ? <CountUp value={value} /> : 0}</b>
      <span className="lab">{label}</span>
    </div>
  );
}

function Card({ children, className = '', delay = 0 }: { children: (seen: boolean) => React.ReactNode; className?: string; delay?: number }) {
  const [ref, seen] = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} className={`lp-card dn-reveal ${className}`} data-in={seen || undefined} style={{ '--d': `${delay}ms` } as React.CSSProperties}>
      {children(seen)}
    </div>
  );
}

const STEPS = [
  ['Seat', 'The host taps a table. Party size, notes and the server go with it, and the floor updates for everyone.'],
  ['Fire', 'The order goes straight to the right station. Allergies travel in red so nobody reads them off a napkin.'],
  ['Serve', "When the pass marks it ready, the runner's phone and the floor plan both light up. No shouting across the room."],
  ['Settle', 'The bill is already built. Split it, take bKash or card, and the table turns free on its own.'],
];
const SAY = 'Your staff should glance, not read: one colour for what needs a hand, quiet everywhere else, and every number where the eye already is.';
const SAY_BRIGHT = new Set(['glance,', 'one', 'colour', 'চোখ', 'বুলিয়ে', 'একটি', 'রং,']);
const MARQUEE = ['Floor', 'Kitchen', 'Bills', 'Reservations', 'Stock', 'Reports', 'bKash and Nagad', 'Every role'];

function PublicPage({ onSignIn, onApply }: { onSignIn: () => void; onApply: () => void }) {
  const { t, lang } = useLang();
  const reduced = useReducedMotion();
  const [ready, setReady] = React.useState(() => {
    if (reduced) return true;
    try { return sessionStorage.getItem('dn-curtain') === '1'; } catch { return true; }
  });
  const curtainDone = React.useCallback(() => {
    try { sessionStorage.setItem('dn-curtain', '1'); } catch { /* private mode */ }
    setReady(true);
  }, []);
  const [showCurtain] = React.useState(!ready);

  const barRef = React.useRef<HTMLDivElement>(null);
  const navRef = React.useRef<HTMLElement>(null);
  const winRef = React.useRef<HTMLDivElement>(null);
  const storyRef = React.useRef<HTMLElement>(null);
  const railRef = React.useRef<HTMLDivElement>(null);
  const sayRef = React.useRef<HTMLParagraphElement>(null);
  const bentoRef = React.useRef<HTMLDivElement>(null);
  const [step, setStep] = React.useState(0);
  const navSignIn = useMagnetic<HTMLButtonElement>();
  const heroSignIn = useMagnetic<HTMLButtonElement>();
  const ctaApply = useMagnetic<HTMLButtonElement>();

  // One frame loop for everything tied to scroll: progress bar, hero tilt, the pinned story and the lit words.
  React.useEffect(() => {
    let frame = 0, eased = window.scrollY, lastY = window.scrollY;
    const words = sayRef.current ? [...sayRef.current.querySelectorAll('span')] : [];
    const loop = () => {
      const y = window.scrollY;
      eased += (y - eased) * (reduced ? 1 : 0.12);
      const max = document.documentElement.scrollHeight - innerHeight;
      if (barRef.current) barRef.current.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
      if (winRef.current && !reduced) winRef.current.style.setProperty('--p', Math.min(1, eased / (innerHeight * 0.6)).toFixed(4));
      if (navRef.current) {
        if (y > 300 && y > lastY + 4) navRef.current.classList.add('hide');
        else if (y < lastY - 4 || y <= 300) navRef.current.classList.remove('hide');
      }
      lastY = y;
      if (storyRef.current && innerWidth > 900 && !reduced) {
        const r = storyRef.current.getBoundingClientRect();
        const p = Math.max(0, Math.min(1, -r.top / (r.height - innerHeight)));
        railRef.current?.style.setProperty('--sp', p.toFixed(4));
        setStep(Math.min(3, Math.floor(p * 4)));
      }
      if (sayRef.current && words.length) {
        const r = sayRef.current.getBoundingClientRect();
        const wp = reduced ? 1 : Math.max(0, Math.min(1, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35)));
        const lit = Math.round(wp * words.length);
        words.forEach((w, k) => w.classList.toggle('lit', k < lit));
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [reduced, lang]);

  // On narrow screens the story isn't pinned, so it steps through on its own.
  React.useEffect(() => {
    if (reduced || innerWidth > 900) return;
    const timer = setInterval(() => setStep((s) => (s + 1) % 4), 3200);
    return () => clearInterval(timer);
  }, [reduced]);

  // Light that follows the pointer on gold buttons, the product window and the feature cards.
  React.useEffect(() => {
    const move = (e: PointerEvent) => {
      const target = e.target as Element | null;
      const btn = target?.closest?.('.lp-btn.gold') as HTMLElement | null;
      if (btn) { const r = btn.getBoundingClientRect(); btn.style.setProperty('--hx', `${e.clientX - r.left}px`); btn.style.setProperty('--hy', `${e.clientY - r.top}px`); }
      const win = winRef.current;
      if (win && target && win.contains(target)) { const r = win.getBoundingClientRect(); win.style.setProperty('--sx', `${e.clientX - r.left}px`); win.style.setProperty('--sy', `${e.clientY - r.top}px`); }
      if (bentoRef.current && target && bentoRef.current.contains(target)) {
        bentoRef.current.querySelectorAll<HTMLElement>('.lp-card').forEach((c) => {
          const r = c.getBoundingClientRect();
          c.style.setProperty('--mx', `${e.clientX - r.left}px`);
          c.style.setProperty('--my', `${e.clientY - r.top}px`);
        });
      }
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);

  return (
    <div className="lp">
      {showCurtain && <Curtain onDone={curtainDone} />}
      <div ref={barRef} className="lp-bar" />
      <nav ref={navRef} className="lp-nav" aria-label={t('Main')}>
        <span className="logo"><BrandMark size={26} />Dine<b>Niro</b></span>
        <a className="l" href="#floor">{t('Floor')}</a>
        <a className="l" href="#service">{t('Service')}</a>
        <a className="l" href="#kitchen">{t('Kitchen')}</a>
        <a className="l" href="#features">{t('Features')}</a>
        <LangSwitch className="lang-switch-nav" />
        <button ref={navSignIn} type="button" className="lp-btn gold sm" onClick={onSignIn}><span>{t('Sign in')}</span></button>
      </nav>

      <header className="lp-hero" id="floor">
        <div className="glow"><LiveBackground kind="candlelight" /></div>
        <div className="wrap" style={{ minHeight: '60vh' }}>
          {ready && (
            <>
              <span className="lp-pill dn-rise"><span className="dot" />{t('Restaurant operations for Bangladesh')}</span>
              <h1>
                <SplitText key={lang} text={t('Every table, one calm')} delay={200} />{' '}
                <em><SplitText key={lang} text={t('room.')} delay={700} /></em>
              </h1>
              <In delay={700}><p className="lead">{t('DineNiro runs the floor, the kitchen and the bill from one screen, so your team watches guests, not tablets.')}</p></In>
              <In delay={850} className="ctas">
                <button ref={heroSignIn} type="button" className="lp-btn gold" onClick={onSignIn}><span>{t('Sign in')} <i><Glyph name="arrow-right" /></i></span></button>
                <button type="button" className="lp-btn ghost" onClick={onApply}>{t('Apply for your restaurant')}</button>
              </In>
              <In delay={1000} className="lp-stage">
                <div ref={winRef} className="lp-win">
                  <div className="lp-chrome">
                    <div className="dots"><i /><i /><i /></div>
                    <div className="t"><b>{t('Shiuli Kitchen')}</b> {t('Gulshan · Thursday dinner')}</div>
                    <div className="tabs"><span>{t('Today')}</span><span className="on">{t('Floor')}</span><span>{t('Kitchen')}</span><span>{t('Bills')}</span></div>
                  </div>
                  <LiveFloor />
                </div>
              </In>
              <p className="small">{t('A sample restaurant with made-up figures, to show how the floor works.')}</p>
            </>
          )}
        </div>
      </header>

      <div className="lp-marq" aria-hidden="true">
        <div className="tr">{[...MARQUEE, ...MARQUEE].map((m, i) => <span key={i}>{t(m)}</span>)}</div>
      </div>

      <section ref={storyRef} className="lp-story" id="service">
        <div className="pin">
          <div className="bgc" style={{ WebkitMask: 'none', mask: 'none', opacity: 0.9 }}><LiveBackground kind="steam" /></div>
          <div className="wrap grid">
            <div>
              <div className="head" style={{ marginBottom: 34 }}><In><h2>{t("One table's night, in four moves.")}</h2></In></div>
              <div ref={railRef} className="lp-steps">
                <div className="rail" />
                {STEPS.map(([title, text], i) => (
                  <div key={title} className={`lp-step${step === i ? ' on' : ''}`}><h3>{t(title!)}</h3><p>{t(text!)}</p></div>
                ))}
              </div>
            </div>
            <StoryDevice step={step} />
          </div>
        </div>
      </section>

      <section className="lp-say">
        <div className="wrap lp-say-grid">
          <p ref={sayRef} key={lang}>{t(SAY).split(' ').map((w, i) => <React.Fragment key={i}>{i > 0 && ' '}<span className={SAY_BRIGHT.has(w) ? 'br' : ''}>{w}</span></React.Fragment>)}</p>
          <In delay={150} className="lp-glance">
            {/* The line above, shown: nine quiet tables and the one that needs a hand. */}
            <div className="tiles" aria-hidden="true">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <span key={n} className={n === 6 ? 'hot' : ''}>{n}</span>)}
            </div>
            <p className="cap"><i />{t('Nine tables. Only table 6 needs a hand.')}</p>
          </In>
        </div>
      </section>

      <section className="sec iso" id="kitchen" style={{ paddingTop: 0 }}>
        <div className="bgc"><LiveBackground kind="embers" /></div>
        <div className="wrap">
          <div className="head">
            <In><h2>{t('The kitchen sees time, not tickets.')}</h2></In>
            <In delay={120}><p className="lead">{t('Each ticket warms from green to brass to coral as it waits. Cooks bump it when it leaves the pass, and the rest slide over.')}</p></In>
          </div>
          <In delay={200}><KitchenDemo /></In>
          <p className="small" style={{ marginTop: 12 }}>{t('Sample tickets on a sped-up clock, so the colours change while you watch.')}</p>
        </div>
      </section>

      <section className="sec" id="features" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="head"><In><h2>{t('Everything else, kept quiet until you need it.')}</h2></In></div>
          <div ref={bentoRef} className="lp-bento">
            <Card className="w4">{(seen) => (<>
              <h3>{t('Reservations')}</h3><p>{t("Tonight's book fills in as guests confirm. Walk-ins slot into the gaps on their own.")}</p>
              <Slots shown={seen} />
            </>)}</Card>
            <Card delay={100}>{() => (<>
              <h3>{t('Menu')}</h3><p>{t('Mark a dish sold out once, and it is off every screen.')}</p>
              <div className="vis lp-menu">
                <div className="lp-row"><span><i className="lp-sw on" />{t('Kacchi biryani')}</span><span>৳690</span></div>
                <div className="lp-row"><span><Toggle86 />{t('Chingri malai')}</span><span>৳890</span></div>
                <div className="lp-row"><span><i className="lp-sw on" />{t('Mishti doi')}</span><span>৳180</span></div>
              </div>
            </>)}</Card>
            <Card className="w3">{() => (<>
              <h3>{t('Stock')}</h3><p>{t('Recipes take stock off as dishes sell, and low items show before the rush.')}</p>
              <div className="vis lp-shifts">
                {[['Rice', '0%', '82%', '0ms'], ['Beef', '0%', '64%', '120ms'], ['Hilsa', '0%', '28%', '240ms'], ['Ghee', '0%', '51%', '360ms']].map(([n, s, w, d]) => (
                  <div key={n}><span>{t(n!)}</span><b style={{ '--s': s, '--w': w, '--d': d } as React.CSSProperties} /></div>
                ))}
              </div>
            </>)}</Card>
            <Card className="w3" delay={100}>{() => (<>
              <h3>{t('Reports')}</h3><p>{t('Sales, covers and the money breakdown from paid bills, so they match the till.')}</p>
              <svg className="vis lp-spark" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">
                <defs><linearGradient id="lp-sg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#e2bd86" stopOpacity=".35" /><stop offset="1" stopColor="#e2bd86" stopOpacity="0" /></linearGradient></defs>
                <path className="a" d="M0,96 C40,92 60,70 100,74 C140,78 160,50 200,46 C240,42 260,60 300,30 C340,10 370,22 400,14 L400,120 L0,120Z" />
                <path className="l" pathLength={1} d="M0,96 C40,92 60,70 100,74 C140,78 160,50 200,46 C240,42 260,60 300,30 C340,10 370,22 400,14" />
              </svg>
            </>)}</Card>
            <Card className="w3">{() => (<>
              <h3>{t('Payments')}</h3><p>{t('Cash with change, card, bKash and Nagad, split as many ways as the table wants.')}</p>
              <div className="vis lp-chips"><span><i />{t('Cash')}</span><span><i />{t('Card')}</span><span><i style={{ background: 'var(--color-ember)' }} />{t('bKash')}</span><span><i style={{ background: 'var(--color-gold)' }} />{t('Nagad')}</span></div>
            </>)}</Card>
            <Card className="w3" delay={100}>{() => (<>
              <h3>{t('Roles')}</h3><p>{t('Hosts see the book, cooks see tickets, owners see money. Nobody wades through the rest.')}</p>
              <div className="vis lp-chips">{['Owner', 'Manager', 'Waiter', 'Host', 'Cashier', 'Chef'].map((role) => <span key={role}>{t(role)}</span>)}</div>
            </>)}</Card>
          </div>
        </div>
      </section>

      <section className="sec" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="head"><In><h2>{t('The whole room, counted.')}</h2></In></div>
          <div className="lp-figs">
            <Figure value={7} label={t('table states, seen at a glance')} delay={0} />
            <Figure value={6} label={t('staff roles, each with its own screens')} delay={120} />
            <Figure value={4} label={t('ways to pay, split any way')} delay={240} />
          </div>
        </div>
      </section>

      <section className="lp-cta">
        <div className="bgc"><LiveBackground kind="silk" /></div>
        <div className="wrap">
          <In><h2>{t('Tonight, run the room,')} <em>{t('not the app.')}</em></h2></In>
          <In delay={150} className="ctas">
            <button ref={ctaApply} type="button" className="lp-btn gold" onClick={onApply}><span>{t('Apply for your restaurant')} <i><Glyph name="arrow-right" /></i></span></button>
            <button type="button" className="lp-btn ghost" onClick={onSignIn}>{t('Sign in')}</button>
          </In>
        </div>
      </section>

      <footer className="lp-foot">
        <div className="wrap"><span>{t('DineNiro · From the floor to the bill')}</span><span>{t('Every restaurant is approved before it goes live.')}</span></div>
      </footer>
    </div>
  );
}

export function Landing() {
  const [applying, setApplying] = React.useState(false);
  const [signingIn, setSigningIn] = React.useState(false);
  const closeSignIn = React.useCallback(() => setSigningIn(false), []);
  const apply = React.useCallback(() => { setSigningIn(false); setApplying(true); window.scrollTo(0, 0); }, []);

  if (applying) {
    return (
      <div className="min-h-screen">
        <TopBar />
        <main className="relative isolate overflow-hidden">
          <LiveBackground kind="candlelight" className="opacity-60 [mask-image:linear-gradient(#000_30%,transparent)]" />
          <div className="mx-auto max-w-[1320px] px-6 pb-16 pt-14 sm:px-8 lg:pt-20">
            <div className="dn-rise"><ApplyForm onCancel={() => setApplying(false)} /></div>
          </div>
        </main>
      </div>
    );
  }
  return (
    <>
      <PublicPage onSignIn={() => setSigningIn(true)} onApply={apply} />
      {signingIn && <SignInSheet onClose={closeSignIn} onApply={apply} />}
    </>
  );
}
