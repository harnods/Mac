"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Coffee, Croissant, Users, UtensilsCrossed } from "lucide-react";
import { COPY, HELP_URL, LOGIN_URL, SIGNUP_URL, type Lang } from "./copy";
import s from "./landing.module.css";

/** Real screens from the app (demo tenant), captured by scripts/help-screenshots.mjs into public/landing. */
const SHOT = { w: 1800, h: 1125 };
const PHONE = { w: 647, h: 1400 };

const USE_ICONS = [Coffee, UtensilsCrossed, Croissant, Users];

function Arcs() {
  return (
    <svg className={s.arcs} viewBox="0 0 560 340" fill="none" aria-hidden>
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="#4f5fd1" />
        </marker>
      </defs>
      <path className={s.dash} d="M40 70 C 100 -10, 230 -20, 300 30" stroke="#4f5fd1" strokeWidth="2" strokeDasharray="5 6" markerEnd="url(#arrow)" />
      <path className={s.dash} d="M260 320 C 330 370, 450 360, 510 300" stroke="#4f5fd1" strokeWidth="2" strokeDasharray="5 6" markerEnd="url(#arrow)" />
    </svg>
  );
}

function Browser({ src, alt, priority }: { src: string; alt: string; priority?: boolean }) {
  return (
    <figure className={s.browser}>
      <div className={s.browserBar} aria-hidden><i /><i /><i /></div>
      <Image src={src} alt={alt} width={SHOT.w} height={SHOT.h} sizes="(max-width: 900px) 90vw, 460px" priority={priority} />
    </figure>
  );
}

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


  return (
    <div className={s.page}>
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
              <a href={SIGNUP_URL} className={`${s.btn} ${s.btnGreen} ${s.btnLg}`}>{t.hero.cta}</a>
              <Checks items={t.hero.checks} />
            </div>
          </div>
          <div className={`${s.half} ${s.heroArt}`}>
            <Image src="/landing/hero.jpg" alt={t.alt.hero} fill priority sizes="(max-width: 900px) 100vw, 50vw" className={s.heroImg} />
          </div>
        </section>

        {/* 2x2 feature grid */}
        <section id="features" className={s.gridWrap}>
          <div className={s.grid}>
            <article className={s.cell}>
              <h2 className={s.h2}>{t.grid[0].title}</h2>
              <p className={s.body}>{t.grid[0].body}</p>
              <ShotBox src="/landing/recipe-cost.png" alt={t.alt.recipe} />
            </article>

            <article className={s.cell}>
              <h2 className={s.h2}>{t.grid[1].title}</h2>
              <p className={s.body}>{t.grid[1].body}</p>
              <ShotBox src="/landing/stock-count.png" alt={t.alt.stock} />
            </article>

            <article className={s.cell}>
              <h2 className={s.h2}>{t.grid[2].title}</h2>
              <p className={s.body}>{t.grid[2].body}</p>
              <ShotBox src="/landing/purchase.png" alt={t.alt.purchase} />
            </article>

            <article className={s.cell}>
              <h2 className={s.h2}>{t.grid[3].title}</h2>
              <p className={s.body}>{t.grid[3].body}</p>
              <ShotBox src="/landing/menu-book.png" alt={t.alt.menuBook} />
            </article>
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
                <Phone src="/landing/crew-schedule.png" alt={t.alt.crewSchedule} />
                <Phone src="/landing/crew-clock.png" alt={t.alt.clock} className={s.phoneC} />
                <Phone src="/landing/crew-payslip.png" alt={t.alt.payslip} />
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
        <section className={s.ctaBand}>
          <h2 className={s.h2Lg}>{t.cta.title}</h2>
          <p className={s.ctaSub}>{t.cta.sub}</p>
          <div className={s.ctaArt}>
            <div className={s.stage}>
              <Arcs />
              <Browser src="/landing/menu-engineering.png" alt={t.alt.menu} />
              <Phone src="/landing/crew-payslip.png" alt={t.alt.payslip} />
            </div>
          </div>
          <a href={SIGNUP_URL} className={`${s.btn} ${s.btnGreen} ${s.btnLg}`}>{t.cta.button}</a>
          <Checks items={t.cta.checks} center />
        </section>
      </main>

      {/* Footer */}
      <footer>
        <div className={s.footGrid}>
          {t.footer.cols.map((c) => (
            <div key={c.title} className={s.footCol}>
              <h4>{c.title}</h4>
              {c.links.map(([label, href]) => <a key={label} href={href}>{label}</a>)}
            </div>
          ))}
        </div>
        <div className={s.footBottom}>
          <a href={HELP_URL}>{t.nav.help}</a> · <a href={LOGIN_URL}>{t.nav.signIn}</a> · © {new Date().getFullYear()} {t.footer.rights}
        </div>
      </footer>
    </div>
  );
}
