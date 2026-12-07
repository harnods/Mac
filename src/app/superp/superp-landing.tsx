"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Script from "next/script";
import { Coffee, Croissant, Users, UtensilsCrossed } from "lucide-react";
import { COPY, LOGIN_URL, SIGNUP_URL, type Lang } from "./copy";
import s from "./landing.module.css";

/** Real screens from the app (demo tenant), captured by scripts/help-screenshots.mjs into public/landing. Rename a file on a recapture so image caches let go. */
const SHOT = { w: 1800, h: 1125 };
const PHONE = { w: 647, h: 1400 };

const USE_ICONS = [Coffee, UtensilsCrossed, Croissant, Users];

/** One screen per Store cell, in the order of COPY.grid. */
const STORE_SHOTS = [
  { src: "/landing/recipe-cost.png", alt: "recipe" },
  { src: "/landing/stock-count.png", alt: "stock" },
  { src: "/landing/purchase.png", alt: "purchase" },
  { src: "/landing/booking-calendar.png", alt: "bookings" },
  { src: "/landing/sales-report.png", alt: "reports" },
  { src: "/landing/menu-book.png", alt: "menuBook" },
] as const;

/** The chat launcher (Hayform): a round button in the platform's primary green
 * with a filled chat icon instead of its WhatsApp logo (the app's global button
 * radius would otherwise square it off). */
const CHAT_ICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 2.5c5.52 0 10 3.92 10 8.75S17.52 20 12 20c-1.13 0-2.21-.16-3.22-.46L4.1 21.4a.75.75 0 0 1-.98-.9l1.1-3.74C2.86 15.22 2 13.32 2 11.25 2 6.42 6.48 2.5 12 2.5Z'/%3E%3C/svg%3E";
const CHAT_STYLE = `.hayform-widget-bubble{background:var(--mp-colors-background-brand-bold)!important;width:60px!important;height:60px!important;padding:0!important;border-radius:50%!important;corner-shape:round!important}
.hayform-widget-bubble:hover{background:var(--mp-colors-background-brand-bold-hovered)!important}
.hayform-widget-bubble svg{display:none!important}
.hayform-widget-bubble::before{content:"";width:28px;height:28px;background:#fff;-webkit-mask:url("${CHAT_ICON}") center/contain no-repeat;mask:url("${CHAT_ICON}") center/contain no-repeat}`;

function Phone({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <div className={`${s.phoneShot} ${className ?? ""}`}>
      <Image src={src} alt={alt} width={PHONE.w} height={PHONE.h} sizes="160px" />
    </div>
  );
}

/** The whole screen (never cropped) in a framed box inside a grid cell. */
function ShotBox({ src, alt }: { src: string; alt: string }) {
  return (
    <div className={s.shotBox}>
      <Image src={src} alt={alt} width={SHOT.w} height={SHOT.h} sizes="(max-width: 900px) 90vw, 520px" />
    </div>
  );
}

function Checks({ items, center }: { items: string[]; center?: boolean }) {
  return (
    <ul className={`${s.checks} ${center ? s.checksCenter : ""}`}>
      {items.map((c) => (
        <li key={c}><span className={s.checkMark}>✔</span> {c}</li>
      ))}
    </ul>
  );
}

export function SuperpLanding() {
  const [lang, setLang] = useState<Lang>("en");
  const t = COPY[lang];

  useEffect(() => {
    // No language switch on the page for now: ?lang=id opens the Indonesian copy.
    const q = new URLSearchParams(window.location.search).get("lang");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the URL after hydration
    if (q === "id") setLang("id");
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // The floating Get started / Sign in bar shows once the hero's buttons scroll
  // away, and hides again while the closing CTA (same buttons) is in view.
  const heroActions = useRef<HTMLDivElement>(null);
  const ctaBand = useRef<HTMLElement>(null);
  const [pastHero, setPastHero] = useState(false);
  const [atCta, setAtCta] = useState(false);
  const showBar = pastHero && !atCta;
  useEffect(() => {
    const hero = heroActions.current;
    const cta = ctaBand.current;
    if (!hero || !cta) return;
    const heroIo = new IntersectionObserver(([e]) => setPastHero(!e.isIntersecting && e.boundingClientRect.top < 0));
    const ctaIo = new IntersectionObserver(([e]) => setAtCta(e.isIntersecting));
    heroIo.observe(hero);
    ctaIo.observe(cta);
    return () => {
      heroIo.disconnect();
      ctaIo.disconnect();
    };
  }, []);


  return (
    <div className={s.page}>
      {/* Hayform chat launcher: visitors reach us on WhatsApp. */}
      <Script
        id="hayform-widget"
        src="https://app.hayform.com/widget/launcher.js"
        strategy="afterInteractive"
        data-form="o5q3m"
        data-message={t.chat}
        data-position="right"
      />
      <style>{CHAT_STYLE}</style>
      <main id="top">
        {/* Hero */}
        <section className={`${s.split} ${s.hero}`}>
          <div className={`${s.half} ${s.halfLeft}`}>
            <div className={s.halfInner}>
              <div className={s.heroTop}>
                <Image src="/superp-logo.svg" alt="Superp" width={141} height={28} priority className={s.heroLogo} />
              </div>
              <h1 className={s.h1}>{t.hero.title}</h1>
              <p className={s.lead}>{t.hero.sub}</p>
              <div ref={heroActions} className={s.heroActions}>
                <a href={SIGNUP_URL} className={`${s.btn} ${s.btnGreen} ${s.btnLg}`}>{t.hero.cta}</a>
                <a href={LOGIN_URL} className={`${s.btn} ${s.btnGhost} ${s.btnLg}`}>{t.signIn}</a>
              </div>
              <Checks items={t.hero.checks} />
            </div>
          </div>
          <div className={`${s.half} ${s.heroArt}`}>
            <Image src="/landing/hero.jpg" alt={t.alt.hero} fill priority sizes="(max-width: 900px) 100vw, 50vw" className={s.heroImg} />
          </div>
        </section>

        {/* Store: same cell format as HR, three rows */}
        <section id="features" className={s.gridWrap}>
          <div className={s.grid}>
            {t.grid.map((g, i) => (
              <article key={g.title} className={s.cell}>
                <h2 className={s.h2}>{g.title}</h2>
                <p className={s.body}>{g.body}</p>
                <ShotBox src={STORE_SHOTS[i].src} alt={t.alt[STORE_SHOTS[i].alt]} />
              </article>
            ))}
          </div>
        </section>

        {/* HR: same 2x2 format as the Store grid */}
        <section id="hr" className={s.gridWrap}>
          <div className={s.grid}>
            <article className={s.cell}>
              <h2 className={s.h2}>{t.hrGrid[0].title}</h2>
              <p className={s.body}>{t.hrGrid[0].body}</p>
              <ShotBox src="/landing/payroll.png" alt={t.alt.payroll} />
            </article>
            <article className={s.cell}>
              <h2 className={s.h2}>{t.hrGrid[1].title}</h2>
              <p className={s.body}>{t.hrGrid[1].body}</p>
              <ShotBox src="/landing/schedule.png" alt={t.alt.schedule} />
            </article>
            <article className={s.cell}>
              <h2 className={s.h2}>{t.hrGrid[2].title}</h2>
              <p className={s.body}>{t.hrGrid[2].body}</p>
              <ShotBox src="/landing/recruitment.png" alt={t.alt.recruitment} />
            </article>
            <article id="crew" className={s.cell}>
              <h2 className={s.h2}>{t.hrGrid[3].title}</h2>
              <p className={s.body}>{t.hrGrid[3].body}</p>
              <div className={`${s.shotBox} ${s.phoneBox}`}>
                <Phone src="/landing/crew-clock.png" alt={t.alt.clock} />
              </div>
            </article>
          </div>
        </section>

        {/* Use cases */}
        <section className={`${s.gridWrap} ${s.bordered}`}>
          <div className={s.grid}>
            {t.uses.map((u, i) => {
              const Icon = USE_ICONS[i];
              return (
                <article key={u.title} className={s.cell}>
                  <div className={s.useIcon}><Icon size={40} strokeWidth={1.6} /></div>
                  <h2 className={s.h2}>{u.title}</h2>
                  <p className={s.body}>{u.body}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* CTA band */}
        <section ref={ctaBand} className={s.ctaBand}>
          <h2 className={s.h2Lg}>{t.cta.title}</h2>
          <p className={s.ctaSub}>{t.cta.sub}</p>
          <a href={SIGNUP_URL} className={`${s.btn} ${s.btnGreen} ${s.btnLg}`}>{t.cta.button}</a>
          <Checks items={t.cta.checks} center />
        </section>
      </main>

      <div className={`${s.floatBar} ${showBar ? s.floatBarOn : ""}`} aria-hidden={!showBar}>
        <a href={SIGNUP_URL} className={`${s.btn} ${s.btnGreen} ${s.floatBtn}`} tabIndex={showBar ? 0 : -1}>{t.getStarted}</a>
        <a href={LOGIN_URL} className={`${s.btn} ${s.floatSecondary} ${s.floatBtn}`} tabIndex={showBar ? 0 : -1}>{t.signIn}</a>
      </div>

    </div>
  );
}
