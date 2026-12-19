import React from 'react';

/*
 * Motion helpers shared by every screen.
 * One curve (expo out), a few set speeds, transform and opacity only,
 * and everything stands still for people who turn motion down.
 */

export function useReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = React.useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  React.useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setReduced(list.matches);
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, []);
  return reduced;
}

/** Fades and lifts its children in the first time they scroll into view. */
export function Reveal({ children, delay = 0, className = '', as: Tag = 'div' }: {
  children: React.ReactNode; delay?: number; className?: string; as?: React.ElementType;
}) {
  const ref = React.useRef<HTMLElement>(null);
  const [shown, setShown] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) { setShown(true); observer.disconnect(); }
    }, { rootMargin: '0px 0px -8% 0px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={`dn-reveal ${className}`} data-in={shown || undefined} style={{ '--d': `${delay}ms` } as React.CSSProperties}>
      {children}
    </Tag>
  );
}

/** Splits a line into letters that settle out of a blur one after another. Screen readers get the plain text. */
export function SplitText({ text, delay = 0, className = '' }: { text: string; delay?: number; className?: string }) {
  const [shown, setShown] = React.useState(false);
  React.useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, []);
  let index = 0;
  return (
    <span className={`dn-split ${className}`} data-in={shown || undefined} style={{ '--d': `${delay}ms` } as React.CSSProperties}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(' ').map((word, w) => (
          <React.Fragment key={w}>
            {w > 0 && ' '}
            <span className="dn-word">
              {/* Bangla letters join into clusters, so a Bangla word settles in whole rather than letter by letter. */}
              {(/[\u0980-\u09FF]/.test(word) ? [word] : [...word]).map((ch) => <span key={index} className="dn-char" style={{ '--i': index++ } as React.CSSProperties}>{ch}</span>)}
            </span>
          </React.Fragment>
        ))}
      </span>
    </span>
  );
}

/** Lets a button lean toward the pointer, a few pixels at most. */
export function useMagnetic<T extends HTMLElement>() {
  const ref = React.useRef<T>(null);
  const reduced = useReducedMotion();
  React.useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.2}px, ${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
    };
    const leave = () => { el.style.transform = ''; };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [reduced]);
  return ref;
}

/* ---------- Moving backgrounds, drawn by the graphics card ---------- */

export type BackgroundKind = 'candlelight' | 'steam' | 'embers' | 'silk';

const PRELUDE = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 r;uniform float t;uniform vec2 m;
const vec3 INK=vec3(.078,.039,.047);
float hs(float n){return fract(sin(n)*43758.5453123);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),u.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*ns(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
`;

/** Out-of-focus warm lights drifting up, like a dining room shot wide open. */
const CANDLELIGHT = `void main(){
 vec2 uv=gl_FragCoord.xy/r;vec2 p=(gl_FragCoord.xy-.5*r)/r.y;float asp=r.x/r.y;
 vec3 col=mix(INK*.75,vec3(.15,.055,.065),uv.y);
 float hz=fbm(p*1.2+vec2(t*.01,-t*.025));
 col+=vec3(.35,.14,.1)*pow(hz,3.)*.7;
 for(int i=0;i<34;i++){
  float fi=float(i);
  float z=hs(fi*7.13+.3);
  float sz=mix(.025,.17,z*z);
  vec2 c=vec2((hs(fi*1.71)-.5)*asp*1.15,hs(fi*3.13)*2.4-1.2);
  c.y=mod(c.y+t*.008*(.4+z)+1.2,2.4)-1.2;
  c.x+=sin(t*.07+fi*1.3)*.04;
  c+=(m-.5)*vec2(.14,.09)*(z-.3);
  float d=length(p-c);
  float disc=1.-smoothstep(sz*.82,sz,d);
  float rim=smoothstep(sz*.6,sz*.97,d)*disc;
  float k=hs(fi*5.31);
  vec3 lc=k<.45?vec3(1.,.78,.5):k<.7?vec3(1.,.5,.32):k<.88?vec3(.85,.35,.42):vec3(1.,.92,.8);
  float fl=.8+.2*sin(t*(.8+hs(fi)*1.5)+fi*2.);
  col+=lc*(disc*.55+rim*.45)*mix(.5,.14,z)*fl*.5;
 }
 col*=1.-.55*pow(length(uv-.5)*1.25,2.);
 gl_FragColor=vec4(col,1.);}`;

/** Slow vapour rising, warmest near the bottom. */
const STEAM = `void main(){
 vec2 uv=gl_FragCoord.xy/r;vec2 p=(gl_FragCoord.xy-.5*r)/r.y;float asp=r.x/r.y;
 vec2 q=p*1.4;q.y-=t*.06;
 vec2 w=vec2(fbm(q+vec2(0.,t*.02)),fbm(q+vec2(5.2,1.3)));
 float f=fbm(q*1.2+w*2.2+vec2(sin(t*.05)*.3,-t*.08));
 vec3 c=INK;
 c+=vec3(.6,.33,.24)*pow(f,2.6)*.7*(.35+.65*(1.-smoothstep(-.5,.5,p.y)));
 c+=vec3(.5,.17,.14)*.3*exp(-(p.y+.62)*(p.y+.62)*4.);
 c+=vec3(.35,.2,.12)*exp(-length(p-(m-.5)*vec2(asp,1.))*3.)*.22;
 c*=1.-.5*pow(length(uv-.5)*1.3,2.);
 gl_FragColor=vec4(c,1.);}`;

/** Sparks lifting off a low grill glow. */
const EMBERS = `void main(){
 vec2 uv=gl_FragCoord.xy/r;vec2 p=(gl_FragCoord.xy-.5*r)/r.y;float asp=r.x/r.y;
 vec3 c=INK;
 c+=vec3(.62,.18,.08)*.55*exp(-(p.y+.38)*(p.y+.38)*4.84)*(.65+.35*fbm(vec2(p.x*3.,t*.4)));
 c+=vec3(.3,.08,.06)*fbm(p*2.+vec2(0.,-t*.1))*.25;
 for(int i=0;i<46;i++){
  float fi=float(i);
  float sp=mix(.05,.14,hs(fi*2.3));
  float y=fract(hs(fi*4.7)+t*sp*.3);
  vec2 c0=vec2((hs(fi*1.9)-.5)*asp*1.1+sin(t*.9+fi)*.04*y+(fbm(vec2(fi,t*.3))-.5)*.2*y,-.45+y*1.15);
  c0+=(m-.5)*.04*y;
  float d=length(p-c0);
  float sz=mix(.003,.0065,hs(fi*8.1));
  float life=sin(y*3.14159);
  c+=vec3(1.,.58,.28)*(exp(-d*d/(sz*sz))*1.1+exp(-d*d/(sz*sz*45.))*.1)*life;
 }
 c*=1.-.5*pow(length(uv-.5)*1.3,2.);
 gl_FragColor=vec4(c,1.);}`;

/** Folds of champagne light that never repeat. */
const SILK = `void main(){
 vec2 uv=gl_FragCoord.xy/r;vec2 p=(gl_FragCoord.xy-.5*r)/r.y;
 vec2 q=p*1.6+(m-.5)*.15;
 float f=fbm(q+fbm(q+vec2(t*.04,-t*.03))*1.8+vec2(-t*.02,t*.015));
 float b=pow(sin(f*9.+t*.25)*.5+.5,4.);
 vec3 c=mix(INK,vec3(.24,.08,.1),f);
 c+=vec3(.89,.74,.52)*b*.38*(.4+.6*fbm(q*.5+t*.01));
 c*=.5+.5*smoothstep(0.,.6,length(p*vec2(.7,1.5)));
 c*=1.-.6*pow(length(uv-.5)*1.3,2.);
 gl_FragColor=vec4(c,1.);}`;

const FRAGMENTS: Record<BackgroundKind, string> = { candlelight: CANDLELIGHT, steam: STEAM, embers: EMBERS, silk: SILK };
const VERTEX = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

const pointer = { x: 0.5, y: 0.3, ready: false };
function trackPointer() {
  if (pointer.ready || typeof window === 'undefined') return;
  pointer.ready = true;
  pointer.x = window.innerWidth / 2;
  pointer.y = window.innerHeight * 0.3;
  window.addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
}

/** Starts drawing `kind` on the canvas. Returns a cleanup, or null when the browser can't draw it. */
function startBackground(canvas: HTMLCanvasElement, kind: BackgroundKind, reduced: boolean): (() => void) | null {
  let gl: WebGLRenderingContext | null = null;
  try {
    gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'low-power' });
  } catch {
    gl = null;
  }
  if (!gl) return null;
  const compile = (type: number, source: string) => {
    const shader = gl!.createShader(type);
    if (!shader) return null;
    gl!.shaderSource(shader, source);
    gl!.compileShader(shader);
    return gl!.getShaderParameter(shader, gl!.COMPILE_STATUS) ? shader : null;
  };
  const vs = compile(gl.VERTEX_SHADER, VERTEX);
  const fs = compile(gl.FRAGMENT_SHADER, PRELUDE + FRAGMENTS[kind]);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.bindAttribLocation(program, 0, 'a');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(program, 'r');
  const uTime = gl.getUniformLocation(program, 't');
  const uMouse = gl.getUniformLocation(program, 'm');

  trackPointer();
  const scale = Math.min(1, (window.devicePixelRatio || 1) * 0.6);
  let mx = 0.5, my = 0.5, visible = false, frame = 0;

  const paint = (time: number) => {
    const rect = canvas.getBoundingClientRect();
    const tx = rect.width ? (pointer.x - rect.left) / rect.width : 0.5;
    const ty = rect.height ? 1 - (pointer.y - rect.top) / rect.height : 0.5;
    mx += (Math.max(-0.5, Math.min(1.5, tx)) - mx) * 0.05;
    my += (Math.max(-0.5, Math.min(1.5, ty)) - my) * 0.05;
    gl!.uniform2f(uRes, canvas.width, canvas.height);
    gl!.uniform1f(uTime, time % 3600);
    gl!.uniform2f(uMouse, mx, my);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  };
  const loop = (now: number) => {
    if (!visible) { frame = 0; return; }
    paint(now / 1000);
    frame = requestAnimationFrame(loop);
  };
  const fit = () => {
    canvas.width = Math.max(2, Math.round(canvas.clientWidth * scale));
    canvas.height = Math.max(2, Math.round(canvas.clientHeight * scale));
    gl!.viewport(0, 0, canvas.width, canvas.height);
    if (reduced) paint(20);
  };
  const resizer = new ResizeObserver(fit);
  resizer.observe(canvas);
  fit();
  // Only draw while on screen; a still frame for reduced motion.
  const watcher = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting && !reduced;
    if (visible && !frame) frame = requestAnimationFrame(loop);
  });
  watcher.observe(canvas);
  if (reduced) paint(20);

  return () => {
    visible = false;
    cancelAnimationFrame(frame);
    resizer.disconnect();
    watcher.disconnect();
    gl!.getExtension('WEBGL_lose_context')?.loseContext();
  };
}

/** A full-bleed moving background. Falls back to a still warm glow where WebGL isn't available. */
export function LiveBackground({ kind, className = '' }: { kind: BackgroundKind; className?: string }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    if (!ref.current) return;
    const stop = startBackground(ref.current, kind, reduced);
    if (!stop) { setFailed(true); return; }
    return stop;
  }, [kind, reduced]);
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden ${className}`}
      style={{ background: 'radial-gradient(ellipse 70% 60% at 70% 20%, rgb(168 52 62 / 0.35), transparent 70%), radial-gradient(ellipse 50% 50% at 20% 30%, rgb(226 189 134 / 0.14), transparent 70%), #140a0c' }}>
      {!failed && <canvas ref={ref} className="dn-fade-in block h-full w-full" />}
    </div>
  );
}

/* ---------- In-app motion: the same calm as the sign-in page, sized for working screens ---------- */

/**
 * A soft marker that slides to the selected tab (or the current menu item) instead of jumping.
 * Put `pill` first inside the container and pass the selected value so it moves when that changes.
 */
export function useTabPill(selected: unknown, variant: 'pill' | 'line' | 'rail' = 'pill', selector = '[aria-selected="true"]') {
  const ref = React.useRef<HTMLElement | null>(null);
  const pillRef = React.useRef<HTMLSpanElement>(null);
  const place = React.useCallback(() => {
    const box = ref.current, pill = pillRef.current;
    const target = box?.querySelector<HTMLElement>(selector);
    if (!box || !pill) return;
    if (!target) { pill.style.opacity = '0'; return; }
    pill.style.opacity = '1';
    pill.style.width = `${target.offsetWidth}px`;
    pill.style.height = variant === 'line' ? '2px' : `${target.offsetHeight}px`;
    const y = variant === 'line' ? target.offsetTop + target.offsetHeight - 2 : target.offsetTop;
    pill.style.transform = `translate(${target.offsetLeft}px, ${y}px)`;
  }, [selector, variant]);
  React.useLayoutEffect(place, [place, selected]);
  React.useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const observer = new ResizeObserver(() => place());
    observer.observe(box);
    void document.fonts?.ready.then(() => place());
    return () => observer.disconnect();
  }, [place]);
  const pill = <span ref={pillRef} aria-hidden="true" className={`dn-pill dn-pill-${variant}`} />;
  return { ref: ref as React.RefObject<never>, pill };
}

/** A number that counts to its new value instead of jumping. */
export function CountUp({ value, format = (n) => Math.round(n).toLocaleString('en-IN') }: { value: number; format?: (n: number) => string }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = React.useState(reduced ? value : 0);
  const from = React.useRef(reduced ? value : 0);
  React.useEffect(() => {
    if (reduced) { setShown(value); from.current = value; return; }
    const start = performance.now(), a = from.current, b = value, duration = 900;
    let frame = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / duration);
      const v = k >= 1 ? b : a + (b - a) * (1 - Math.pow(1 - k, 4));
      setShown(v);
      from.current = v;
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);
  return <span className="tabular-nums">{format(shown)}</span>;
}

/** Shimmering placeholder rows while a screen loads, in place of "Loading…". */
export function Skeleton({ rows = 3, className = '' }: { rows?: number; className?: string }) {
  return (
    <div role="status" aria-label="Loading" className={`flex flex-col gap-3 ${className}`}>
      {Array.from({ length: rows }, (_, i) => <div key={i} className="dn-skel h-14 rounded-2xl" style={{ width: `${100 - (i % 3) * 12}%` }} />)}
    </div>
  );
}

/** Lets `.dn-spot` cards catch a soft light at the pointer. Call once near the top of the app. */
export function useSpotlight() {
  React.useEffect(() => {
    const move = (e: PointerEvent) => {
      const card = (e.target as Element | null)?.closest?.('.dn-spot') as HTMLElement | null;
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);
}

/** Waits for a leaving animation, or not at all when motion is reduced. */
export function afterLeave(ms = 320) {
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return new Promise<void>((resolve) => setTimeout(resolve, reduced ? 0 : ms));
}
