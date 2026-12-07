"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  ArrowRight, Boxes, CalendarCheck, CalendarDays, Check, Clock, Coffee, CookingPot, Croissant,
  FileBarChart, HandCoins, NotebookText, Package, Plane, ShoppingCart, Store, Timer, Users,
  UtensilsCrossed, Wallet,
} from "lucide-react";
import { COPY, HELP_URL, LOGIN_URL, SIGNUP_URL, type Lang } from "./copy";
import s from "./landing.module.css";

const LANG_KEY = "superp-lang";

/** Real screens from the app (demo tenant), captured by scripts/help-screenshots.mjs into public/landing. */
const SHOT = { w: 1800, h: 1125 };
const PHONE = { w: 647, h: 1400 };

const MODULE_ICONS = [
  { Icon: Package, bg: "#2563eb" },
  { Icon: NotebookText, bg: "#f59e0b" },
  { Icon: Boxes, bg: "#0ea5e9" },
  { Icon: CookingPot, bg: "#ef4444" },
  { Icon: ShoppingCart, bg: "#111827" },
  { Icon: HandCoins, bg: "#ff5c35" },
  { Icon: CalendarCheck, bg: "#8b5cf6" },
  { Icon: FileBarChart, bg: "#111111" },
  { Icon: Store, bg: "#84cc16" },
  { Icon: Users, bg: "#4f46e5" },
  { Icon: Clock, bg: "#1d4ed8" },
  { Icon: CalendarDays, bg: "#3b5bdb" },
  { Icon: Timer, bg: "#000000" },
  { Icon: Plane, bg: "#e11d48" },
  { Icon: Wallet, bg: "#ff4f00" },
];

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

/** Screen in a framed box inside a grid cell, cropped from the top-left like a product card. */
function ShotBox({ src, alt, position = "left top" }: { src: string; alt: string; position?: string }) {
  return (
    <div className={s.shotBox}>
      <Image src={src} alt={alt} width={SHOT.w} height={SHOT.h} sizes="(max-width: 900px) 90vw, 520px" style={{ objectPosition: position }} />
    </div>
  );
}

function Checklist({ items, className }: { items: string[]; className?: string }) {
  return (
    <div className={`${s.checklist} ${className ?? ""}`}>
      {items.map((it, i) => (
        <div key={it} className={s.checkItem} style={{ ["--i" as string]: i }}>
          <span className={s.tick}><Check size={11} strokeWidth={3.5} /></span>
          {it}
        </div>
      ))}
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

function Laurel({ top, bottom }: { top: string; bottom: string }) {
  const leaf = (flip: boolean) => (
    <svg viewBox="0 0 24 56" className={s.leaf} style={flip ? { transform: "scaleX(-1)" } : undefined} aria-hidden>
      <path d="M20 54 C 6 44, 2 26, 8 4" stroke="currentColor" strokeWidth="1.6" fill="none" />
      {[8, 16, 24, 32, 40].map((y, i) => (
        <ellipse key={y} cx={i < 2 ? 7 : 6 + i * 0.6} cy={y} rx="5" ry="2.4" transform={`rotate(-40 ${6 + i} ${y})`} fill="currentColor" />
      ))}
    </svg>
  );
  return (
    <div className={s.laurel}>
      {leaf(false)}
      <div className={s.laurelText}>
        <span>{top}</span>
        <strong>{bottom}</strong>
      </div>
      {leaf(true)}
    </div>
  );
}

export function SuperpLanding() {
  const [lang, setLang] = useState<Lang>("en");
  const t = COPY[lang];

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("lang");
    const saved = window.localStorage.getItem(LANG_KEY);
    const pick = q === "id" || q === "en" ? q : saved === "id" ? "id" : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the URL/localStorage after hydration
    if (pick) setLang(pick);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const choose = (l: Lang) => {
    setLang(l);
    window.localStorage.setItem(LANG_KEY, l);
  };

  return (
    <div className={s.page}>
      {/* Nav */}
      <header className={s.nav}>
        <a href="#top" className={s.logo} aria-label="Superp">
          <Image src="/superp-logo.svg" alt="Superp" width={101} height={20} priority />
        </a>
        <nav className={s.navLinks}>
          <a href="#features">{t.nav.features}</a>
          <a href="#hr">{t.nav.hr}</a>
          <a href="#crew">{t.nav.crew}</a>
          <a href={HELP_URL}>{t.nav.help}</a>
        </nav>
        <div className={s.navRight}>
          <div className={s.langSwitch} role="group" aria-label="Language">
            <button type="button" aria-pressed={lang === "en"} onClick={() => choose("en")}>EN</button>
            <button type="button" aria-pressed={lang === "id"} onClick={() => choose("id")}>ID</button>
          </div>
          <a href={SIGNUP_URL} className={`${s.btn} ${s.btnGreen} ${s.btnXs}`}>{t.nav.trial}</a>
          <a href={LOGIN_URL} className={`${s.btn} ${s.btnOutline} ${s.btnXs}`}>{t.nav.signIn}</a>
        </div>
      </header>

      <main id="top">
        {/* Hero */}
        <section className={s.split}>
          <div className={`${s.half} ${s.halfLeft}`}>
            <div className={s.halfInner}>
              <div className={s.laurels}>
                {t.laurels.map(([a, b]) => <Laurel key={b} top={a} bottom={b} />)}
              </div>
              <h1 className={s.h1}>{t.hero.title}</h1>
              <p className={s.lead}>{t.hero.sub}</p>
              <a href={SIGNUP_URL} className={`${s.btn} ${s.btnGreen} ${s.btnLg}`}>{t.hero.cta}</a>
              <Checks items={t.hero.checks} />
            </div>
          </div>
          <div className={`${s.half} ${s.gray} ${s.halfArt}`}>
            <div className={s.stage}>
              <Arcs />
              <Browser src="/landing/sales-report.png" alt={t.alt.sales} priority />
              <Phone src="/landing/crew-clock.png" alt={t.alt.clock} />
            </div>
          </div>
        </section>

        {/* 2x2 feature grid */}
        <section id="features" className={s.gridWrap}>
          <div className={s.grid}>
            <article className={s.cell}>
              <h2 className={s.h2}>{t.grid[0].title}</h2>
              <p className={s.body}>{t.grid[0].body}</p>
              <ShotBox src="/landing/recipe-cost.png" alt={t.alt.recipe} />
              <div className={s.cellFoot}><a href={`${HELP_URL}/recipes`} className={`${s.btn} ${s.btnOutline}`}>{t.grid[0].cta} <ArrowRight size={14} /></a></div>
            </article>

            <article className={s.cell}>
              <h2 className={s.h2}>{t.grid[1].title}</h2>
              <p className={s.body}>{t.grid[1].body}</p>
              <ShotBox src="/landing/stock-count.png" alt={t.alt.stock} />
              <div className={s.cellFoot}><a href={`${HELP_URL}/stock-count`} className={`${s.btn} ${s.btnOutline}`}>{t.grid[1].cta} <ArrowRight size={14} /></a></div>
            </article>

            <article className={s.cell}>
              <h2 className={s.h2}>{t.grid[2].title}</h2>
              <p className={s.body}>{t.grid[2].body}</p>
              <ShotBox src="/landing/purchase.png" alt={t.alt.purchase} />
              <div className={s.cellFoot}><a href={`${HELP_URL}/purchases`} className={`${s.btn} ${s.btnOutline}`}>{t.grid[2].cta} <ArrowRight size={14} /></a></div>
            </article>

            <article className={s.cell}>
              <h2 className={s.h2}>{t.grid[3].title}</h2>
              <p className={s.body}>{t.grid[3].body}</p>
              <div className={s.iconGrid}>
                {MODULE_ICONS.map(({ Icon, bg }, i) => (
                  <div key={i} className={s.iconTile} title={t.modules[i]}>
                    <span className={s.iconBadge} style={{ background: bg }}><Icon size={20} color="#fff" /></span>
                  </div>
                ))}
              </div>
              <div className={s.cellFoot}><a href={HELP_URL} className={`${s.btn} ${s.btnOutline}`}>{t.grid[3].cta} <ArrowRight size={14} /></a></div>
            </article>
          </div>
        </section>

        {/* HR: screens left, text right */}
        <section id="hr" className={`${s.split} ${s.bordered}`}>
          <div className={`${s.half} ${s.gray} ${s.halfArt} ${s.hrArt}`}>
            <div className={s.stage}>
              <Arcs />
              <Browser src="/landing/schedule.png" alt={t.alt.schedule} />
              <Checklist items={t.hr.flow} className={s.checklistOver} />
            </div>
          </div>
          <div className={`${s.half} ${s.halfRight}`}>
            <div className={s.halfInnerR}>
              <h2 className={s.h2Lg}>{t.hr.title}</h2>
              <p className={s.body}>{t.hr.body}</p>
              <a href={SIGNUP_URL} className={`${s.btn} ${s.btnGreen} ${s.btnMd}`}>{t.hr.cta}</a>
            </div>
          </div>
        </section>

        {/* Crew app: text left, phones right */}
        <section id="crew" className={`${s.split} ${s.bordered}`}>
          <div className={`${s.half} ${s.halfLeft}`}>
            <div className={s.halfInner}>
              <h2 className={s.h2Lg}>{t.crewApp.title}</h2>
              <p className={s.body}>{t.crewApp.body}</p>
              <a href={`${HELP_URL}/crew-app`} className={`${s.btn} ${s.btnGreen} ${s.btnMd}`}>{t.crewApp.cta}</a>
            </div>
          </div>
          <div className={`${s.half} ${s.gray} ${s.halfArt}`}>
            <div className={s.stage}>
              <Arcs />
              <div className={s.phones}>
                <Phone src="/landing/crew-schedule.png" alt={t.alt.crewSchedule} className={s.phoneL} />
                <Phone src="/landing/crew-clock.png" alt={t.alt.clock} className={s.phoneC} />
                <Phone src="/landing/crew-payslip.png" alt={t.alt.payslip} className={s.phoneR} />
              </div>
            </div>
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
                  <div className={s.cellFoot}><a href={SIGNUP_URL} className={`${s.btn} ${s.btnOutline}`}>{t.learnMore} <ArrowRight size={14} /></a></div>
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
