"use client";

import { useEffect, useRef } from "react";
import { ArrowRight, Lock, LockOpen, ScanLine, Store } from "lucide-react";
import { StellarIcon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { CoinStack } from "@/components/ui/coin-stack";
import { useVisibleFrame } from "@/lib/use-visible-frame";
import { calm, clamp, damp, mix, rest, smooth } from "@/lib/motion";
import { units } from "@/lib/format";
import { useMarket } from "./market";
import { panelPath } from "./panel-path";
import { BuyerPhone, SidePhone } from "./story-phone";
import { Till } from "./till";

const STEPS = [
  { tab: "Scan", Icon: ScanLine, title: () => "Coffee costs $5", note: () => "You only hold XLM. Scan anyway." },
  { tab: "Lock", Icon: Lock, title: (locked: string) => `Lock ${locked} XLM`, note: () => "It is held for you, not sold." },
  { tab: "Paid", Icon: Store, title: () => "The shop gets $5", note: () => "We lend it. They are paid in full." },
  { tab: "Repay", Icon: LockOpen, title: () => "Repay, get it all back", note: (locked: string) => `Your ${locked} XLM, plus any price gain.` },
];
/** Share of a screen you scroll for each step. */
const LENGTH = 0.72;
const EDGE = 12;
const TAB = { height: 60, inset: 8 };
/** Where the tabs rest once the panel fills the screen. The nav has left by then. */
const TABS_TOP = 68;
const PHONE = { width: 390, height: 844 };
/** Black frame around the phone screen, outside its measured size. */
const BEZEL = 8;

const order = (i: number) => ({ "--i": i }) as React.CSSProperties;

export function Story() {
  const locked = units(useMarket().lock.XLM);
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  const buyer = useRef<HTMLDivElement>(null);
  const screens = useRef<HTMLDivElement>(null);
  const flood = useRef<HTMLDivElement>(null);
  const tick = useRef<SVGPathElement>(null);
  const toast = useRef<HTMLDivElement>(null);
  const till = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const coin = useRef<HTMLDivElement>(null);
  const texts = useRef<(HTMLLIElement | null)[]>([]);
  const pointer = useRef({ x: 0, y: 0 });
  const story = useRef({ step: 0, pointerX: 0, pointerY: 0 });

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.current = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 };
    };
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, []);

  const goTo = (i: number) => {
    const top = track.current!.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + (i + 1) * LENGTH * stage.current!.clientHeight, behavior: calm() ? "auto" : "smooth" });
  };

  useVisibleFrame(track, (box, dt) => {
    const W = stage.current!.clientWidth;
    const H = stage.current!.clientHeight;
    // A hidden or resizing window can report no height, and that would spoil the eased step.
    if (!H) return;
    const s = story.current;
    const raw = clamp(-box.top / (H * LENGTH), 0, STEPS.length);
    const still = calm();
    const goal = still ? Math.round(raw) : rest(raw);
    s.step = still ? goal : damp(s.step, goal, 9, dt);
    if (Math.abs(s.step - goal) < 0.0005) s.step = goal;
    s.pointerX = still ? 0 : damp(s.pointerX, pointer.current.x, 5, dt);
    s.pointerY = still ? 0 : damp(s.pointerY, pointer.current.y, 5, dt);

    const q = s.step;
    const open = smooth(clamp(q));
    const wide = W >= 1024;

    // The panel starts under the hero text, however tall that text is.
    const text = hero.current!;
    const start = Math.max(H * 0.54, text.offsetTop + text.offsetHeight + TAB.height + 32);
    const top = mix(start, EDGE, open);
    const tabHeight = TAB.height * (1 - clamp(q * 1.6));
    panel.current!.style.clipPath = `path("${panelPath(
      { left: EDGE, top, right: W - EDGE, bottom: H - EDGE, tabWidth: tabs.current!.offsetWidth + 8, tabHeight },
      wide ? 28 : 20,
    )}")`;
    grid.current!.style.transform = `translate3d(${-s.pointerX * 14}px, ${-q * 26 - s.pointerY * 14}px, 0)`;
    tabs.current!.style.transform = `translate3d(-50%, ${mix(start - TAB.height + TAB.inset, TABS_TOP, open)}px, 0)`;
    const active = clamp(Math.round(q) - 1, 0, STEPS.length - 1);
    const pills = [...tabs.current!.querySelectorAll("button")];
    pills.forEach((el, i) => {
      if (el.getAttribute("aria-current") !== String(i === active)) el.setAttribute("aria-current", String(i === active));
    });
    // The white pill glides under the glass ones, quickly, so a label is rarely between two.
    const spot = clamp(q - 1, 0, STEPS.length - 1);
    const at = Math.floor(spot) + smooth(clamp(((spot % 1) - 0.36) / 0.28));
    const from = pills[Math.floor(at)];
    const to = pills[Math.ceil(at)];
    thumb.current!.style.width = `${mix(from.offsetWidth, to.offsetWidth, at % 1)}px`;
    thumb.current!.style.transform = `translate3d(${mix(from.offsetLeft, to.offsetLeft, at % 1)}px, 0, 0)`;

    text.style.opacity = String(clamp(1 - q * 2.4));
    text.style.transform = `translate3d(0, ${-q * 160}px, 0)`;
    text.inert = q > 0.4;

    texts.current.forEach((el, i) => {
      const d = q - 1 - i;
      if (!el) return;
      el.style.opacity = String(clamp(1 - Math.abs(d) * 2.6));
      el.style.transform = `translate3d(0, ${-d * 90}px, 0)`;
    });

    // On phones the step text sits above the screen, on desktop beside it.
    const roof = wide ? TABS_TOP + pills[0].offsetHeight : 222;
    const floor = H - EDGE;
    // The same air above and below, so the phone never leans on the foot of the panel.
    const air = (wide ? 36 : 24) + BEZEL;
    const zoom = Math.min(wide ? 0.82 : 1, (floor - roof - air * 2) / PHONE.height, (W * (wide ? 0.27 : 0.8)) / PHONE.width);
    const w = PHONE.width * zoom;
    const seat = roof + (floor - roof - PHONE.height * zoom) / 2;
    const swayX = s.pointerX * 12;
    const swayY = s.pointerY * 10;
    const put = (el: HTMLElement, center: number, y: number, turn: string) => {
      el.style.zoom = String(zoom);
      // Zoom also scales the movement, so it is taken out here.
      el.style.transform = `translate3d(${(center - w / 2) / zoom}px, ${y / zoom}px, 0) ${turn}`;
    };
    const middle = W / 2;
    const side = w + W * 0.05;
    put(buyer.current!, middle - swayX * 0.4, mix(start + 36, seat, open) - swayY * 0.4, "");

    // One screen leaves before the next arrives, so two are never read at once.
    [...screens.current!.children].forEach((el, i) => {
      const d = q - i;
      const seen = clamp((0.5 - Math.abs(d)) / 0.2);
      const style = (el as HTMLElement).style;
      style.opacity = String(seen);
      style.visibility = seen ? "visible" : "hidden";
      style.transform = `translate3d(0, ${-Math.sign(d) * (1 - seen) * 26}px, 0) scale(${0.96 + seen * 0.04})`;
    });

    // Paying floods the screen from the Pay button, then the blue settles into the receipt.
    const rise = smooth(clamp((q - 2.18) / 0.27));
    const settle = smooth(clamp((q - 2.66) / 0.22));
    flood.current!.style.opacity = String(q > 2.18 ? clamp((2.96 - q) / 0.07) : 0);
    flood.current!.style.clipPath = settle
      ? `inset(${settle * 80}px ${settle * 16}px ${settle * 338}px ${settle * 16}px round ${settle * 32}px)`
      : `circle(${rise * 900}px at 50% 89%)`;
    tick.current!.style.strokeDashoffset = String(1 - smooth(clamp((q - 2.4) / 0.18)));
    tick.current!.style.opacity = String(q > 2.4 ? 1 - settle : 0);
    const told = smooth(clamp((q - 2.84) / 0.14)) * (1 - smooth(clamp((q - 3.12) / 0.16)));
    toast.current!.style.opacity = String(clamp(told * 3));
    toast.current!.style.transform = `translate3d(0, ${(told - 1) * 110}px, 0) scale(${0.92 + told * 0.08})`;
    if (!wide) return;

    const sink = mix(start + 92, H * 1.15, open) + swayY;
    put(left.current!, W / 2 - side + swayX, sink, `rotate(${-7 - open * 10}deg)`);
    put(right.current!, W / 2 + side + swayX, sink, `rotate(${7 + open * 10}deg)`);

    // The printer comes down from above. The paper feeds one part for the bill, a second once paid.
    const paid = smooth(clamp((q - 2.3) / 0.6));
    const fed = smooth(clamp((q - 0.45) / 0.55));
    put(till.current!, W * 0.835 + swayX, mix(-PHONE.height * 0.9, seat + 8, open) + swayY, "");
    paper.current!.style.transform = `translate3d(0, ${-100 + fed * 50 + paid * 50}%, 0)`;

    // The coin drops onto the phone, hides behind it while the shop is paid, then returns.
    const held = smooth(clamp((q - 1.35) / 0.55)) * (1 - smooth(clamp((q - 2.15) / 0.45)));
    const back = smooth(clamp((q - 3.35) / 0.55));
    const out = Math.max(held, back);
    coin.current!.style.zIndex = q > 2.05 && q < 3.36 ? "0" : "2";
    coin.current!.style.opacity = String(clamp(out * 4));
    const size = coin.current!.offsetWidth;
    const early = q < 2.75;
    const x = early ? middle - w / 2 + mix(70, -34, out) : mix(middle - w * 0.7, middle, out);
    const y = early ? H * mix(q < 2.1 ? -0.1 : 0.3, 0.2, out) : seat + PHONE.height * zoom * 0.41 - size / 2;
    coin.current!.style.transform = `translate3d(${x - size / 2 - swayX}px, ${y}px, 0) rotate(${mix(-200, -10, out)}deg)`;
  });

  return (
    <section
      ref={track}
      id="top"
      className="relative"
      style={{ height: `${(1 + STEPS.length * LENGTH + 0.2) * 100}svh` }}
    >
      <span id="how" className="absolute" style={{ top: `${LENGTH * 100}svh` }} />
      <div ref={stage} className="sticky top-0 h-svh overflow-hidden">
        <div aria-hidden className="hero-grid absolute inset-0" />
        <div ref={panel} className="sky open-rise absolute inset-0 overflow-hidden">
          <div ref={grid} className="blue-bg absolute -inset-[10%] -bottom-40" />
        </div>
        <div aria-hidden className="stage-clip open-rise absolute inset-0">
          <SidePhone ref={left} show="paid" />
          <SidePhone ref={right} show="scan" />
          <Till ref={till} paper={paper} />
          <div ref={coin} className="coin absolute top-0 left-0 opacity-0 max-lg:hidden">
            <StellarIcon />
          </div>
          <div className="relative z-1">
            <BuyerPhone ref={buyer} screens={screens} flood={flood} tick={tick} toast={toast} />
          </div>
        </div>

        <div ref={hero} className="pointer-events-none relative mx-auto flex w-fit flex-col items-center px-4 pt-26 text-center">
          <h1 className="hero-title open-title">
            <span className="line">
              <span>Spend dollars.</span>
            </span>{" "}
            <span className="chips">
              <span className="chip" style={order(2)}>Keep</span>{" "}
              <span className="chip" style={order(4)}>what&rsquo;s yours.</span>
            </span>
          </h1>
          <div className="enter mt-5 flex items-center gap-x-4 gap-y-3 text-lg text-text-secondary max-md:flex-col" style={order(5)}>
            <CoinStack />
            <p>Pay against what you hold. Test money for now.</p>
          </div>
          <div className="enter pointer-events-auto mt-6 flex gap-2" style={order(6)}>
            <ButtonLink href="/home" size="md">
              Try with test money
            </ButtonLink>
            <ButtonLink href="#how" size="md" variant="secondary" className="max-sm:hidden">
              See how
              <ArrowRight aria-hidden />
            </ButtonLink>
          </div>
        </div>

        <ol className="pointer-events-none absolute inset-0 text-accent-fg">
          {STEPS.map((step, i) => (
            <li
              key={step.tab}
              ref={(el) => { texts.current[i] = el; }}
              className="absolute inset-x-7 top-34 opacity-0 lg:inset-y-0 lg:right-auto lg:left-[5%] lg:flex lg:w-[31%] lg:flex-col lg:justify-center"
            >
              <h2 className="step-title">{step.title(locked)}</h2>
              <p className="mt-3 text-lg font-medium lg:mt-6 lg:text-2xl">{step.note(locked)}</p>
            </li>
          ))}
        </ol>

        <div ref={tabs} role="group" aria-label="Steps" className="open-rise absolute top-0 left-1/2 flex gap-1.5">
          <span ref={thumb} aria-hidden className="absolute inset-y-0 left-0 rounded-full bg-surface-raised shadow-lg" />
          {STEPS.map(({ tab, Icon }, i) => (
            <button
              key={tab}
              type="button"
              aria-current={i === 0}
              onClick={() => goTo(i)}
              className="flex min-h-11 items-center gap-2 glass-pill relative rounded-full px-3 text-sm font-medium text-accent-fg aria-[current=true]:text-text-primary sm:px-5"
            >
              <Icon aria-hidden className="size-4 max-sm:hidden" />
              {tab}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
