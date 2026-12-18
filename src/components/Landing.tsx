import React from 'react';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { ApplyForm } from './ApplyForm';
import { ErrorNote, TopBar } from './ui';
import { LiveBackground, Reveal, SplitText, useMagnetic } from './motion';

function SignInForm({ onApply }: { onApply: () => void }) {
  const { setSession } = useAuth();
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
      setError(err instanceof Error ? err.message : 'Could not sign in.');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="glass relative isolate flex flex-col gap-5 p-8 sm:p-9" aria-labelledby="signin-title">
      <div className="flex flex-col gap-2">
        <span className="eyebrow">Staff and owners</span>
        <h2 id="signin-title" className="m-0 font-display text-4xl font-light">Sign in</h2>
      </div>
      <ErrorNote message={error} />
      <label className="field">
        Email or username
        <input className="input" autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
      </label>
      <label className="field">
        Password
        <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </label>
      <button type="submit" className="btn btn-gold min-h-[52px]" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      <p className="m-0 text-center text-sm text-muted">
        Running a restaurant?{' '}
        <button type="button" onClick={onApply} className="cursor-pointer border-0 bg-transparent p-0 font-medium text-gold underline-offset-4 hover:underline">
          Apply to join DineNiro
        </button>
      </p>
    </form>
  );
}

const PARTS = [
  ['Floor', 'Every table and its state, seen at a glance by the whole team.'],
  ['Kitchen', 'Tickets that warm from green to coral as they wait.'],
  ['Office', 'Bills, stock and reports, quiet until you need them.'],
];

export function Landing() {
  const [applying, setApplying] = React.useState(false);
  const applyRef = useMagnetic<HTMLButtonElement>();

  return (
    <div className="min-h-screen">
      <TopBar />
      <main className="relative isolate overflow-hidden">
        <LiveBackground kind="candlelight" className="[mask-image:linear-gradient(#000_60%,transparent)]" />
        <div className="mx-auto max-w-[1320px] px-6 pb-16 pt-14 sm:px-8 lg:pb-24 lg:pt-24">
          {applying ? (
            <div className="dn-rise"><ApplyForm onCancel={() => setApplying(false)} /></div>
          ) : (
            <div className="grid items-center gap-12 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
              <section className="flex flex-col gap-7">
                <span className="dn-rise inline-flex w-max items-center gap-2.5 rounded-full border border-line bg-ink/40 px-3.5 py-1.5 text-[13px] text-muted backdrop-blur-md">
                  <span className="h-2 w-2 rounded-full bg-sage shadow-[0_0_0_4px_rgb(159_209_166/0.15)]" />
                  Restaurant operations
                </span>
                <h1 className="m-0 font-display text-[clamp(52px,8vw,112px)] font-light leading-[0.95]">
                  <SplitText text="Every table, one calm room." delay={150} />
                </h1>
                <Reveal delay={700}>
                  <p className="m-0 max-w-[50ch] text-lg leading-relaxed text-muted">
                    DineNiro runs the floor, the kitchen and the bill from one screen, with a role for everyone on your team,
                    so they watch guests instead of tablets.
                  </p>
                </Reveal>
                <Reveal delay={850} className="flex flex-wrap gap-3 pt-1">
                  <button ref={applyRef} type="button" className="btn btn-gold min-h-[52px] px-6" onClick={() => setApplying(true)}>
                    Apply for your restaurant <span aria-hidden="true">→</span>
                  </button>
                </Reveal>
              </section>
              <Reveal delay={400} className="order-first lg:order-none"><SignInForm onApply={() => setApplying(true)} /></Reveal>
            </div>
          )}
        </div>
      </main>
      {!applying && (
        <section className="mx-auto grid max-w-[1320px] gap-4 px-6 pb-20 sm:px-8 md:grid-cols-3">
          {PARTS.map(([title, text], i) => (
            <Reveal key={title} delay={i * 120} className="panel flex flex-col gap-2 p-7">
              <span className="font-display text-3xl font-light">{title}</span>
              <span className="text-muted">{text}</span>
            </Reveal>
          ))}
        </section>
      )}
    </div>
  );
}
