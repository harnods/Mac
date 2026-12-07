"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight, Boxes, CalendarCheck, CalendarDays, Check, ChefHat, ClipboardList, Clock,
  Coffee, CookingPot, Croissant, FileBarChart, HandCoins, NotebookText, Package,
  Plane, ShoppingCart, Store, Timer, Users, UtensilsCrossed, Wallet,
} from "lucide-react";
import { COPY, HELP_URL, LOGIN_URL, SIGNUP_URL, type Lang } from "./copy";
import s from "./landing.module.css";

const LANG_KEY = "superp-lang";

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
    <svg className={s.arcs} viewBox="0 0 560 300" fill="none" aria-hidden>
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="#4f5fd1" />
        </marker>
      </defs>
      <path className={s.dash} d="M90 60 C 150 -10, 270 -10, 330 70" stroke="#4f5fd1" strokeWidth="2" strokeDasharray="5 6" markerEnd="url(#arrow)" />
      <path className={s.dash} d="M300 225 C 340 300, 460 310, 520 250" stroke="#4f5fd1" strokeWidth="2" strokeDasharray="5 6" markerEnd="url(#arrow)" />
    </svg>
  );
}

/** The hero/CTA illustration: a checklist that ticks itself between an order and a payslip. */
function FlowIllustration({ items, order, payslip, period }: { items: string[]; order: string; payslip: string; period: string }) {
  return (
    <div className={s.flow}>
      <Arcs />
      <div className={s.receipt}>
        <div className={s.receiptHead}>{order}</div>
        <div className={s.receiptRow}><span>Iced Latte</span><span>32.000</span></div>
        <div className={s.receiptRow}><span>Croissant</span><span>25.000</span></div>
        <div className={s.receiptRow}><span>Matcha</span><span>35.000</span></div>
        <div className={`${s.receiptRow} ${s.receiptTotal}`}><span>Total</span><span>92.000</span></div>
      </div>
      <div className={s.checklist}>
        {items.map((it, i) => (
          <div key={it} className={s.checkItem} style={{ ["--i" as string]: i }}>
            <span className={s.tick}><Check size={11} strokeWidth={3.5} /></span>
            {it}
          </div>
        ))}
      </div>
      <div className={s.mark}>
        <svg viewBox="0 0 37 36" aria-hidden>
          <path d="M37 0C37 9.94 28.72 18 18.5 18S0 9.94 0 0Z" fill="#3D533C" />
          <path d="M0 36C0 26.06 8.28 18 18.5 18S37 26.06 37 36Z" fill="#69CE95" />
        </svg>
      </div>
      <div className={s.phone}>
        <div className={s.phoneNotch} />
        <div className={s.phoneTitle}>{payslip}</div>
        <div className={s.phoneAmount}>Rp 4.850.000</div>
        <div className={s.phoneBar} style={{ width: "80%" }} />
        <div className={s.phoneBar} style={{ width: "62%" }} />
        <div className={s.phoneBar} style={{ width: "70%" }} />
        <div className={s.phoneChip}>{period}</div>
      </div>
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
          <img src="/superp-logo.svg" alt="Superp" height={22} />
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
            <FlowIllustration items={t.hero.flow} order={t.hero.order} payslip={t.hero.payslip} period={t.hero.period} />
          </div>
        </section>

        {/* 2x2 feature grid */}
        <section id="features" className={s.gridWrap}>
          <div className={s.grid}>
            <article className={s.cell}>
              <h2 className={s.h2}>{t.grid[0].title}</h2>
              <p className={s.body}>{t.grid[0].body}</p>
              <div className={s.cards3}>
                {t.products.map((p, i) => (
                  <div key={p.name} className={s.productCard} data-tone={i}>
                    <div className={s.productArt}>{i === 0 ? <Coffee size={34} /> : i === 1 ? <ChefHat size={34} /> : <Croissant size={34} />}</div>
                    <div className={s.productName}>{p.name}</div>
                    <div className={s.productPrice}>{p.price}</div>
                    <div className={s.productMeta}><span>{p.cost}</span><b>{p.margin}</b></div>
                  </div>
                ))}
              </div>
              <div className={s.cellFoot}><a href={SIGNUP_URL} className={`${s.btn} ${s.btnOutline}`}>{t.grid[0].cta} <ArrowRight size={14} /></a></div>
            </article>

            <article className={s.cell}>
              <h2 className={s.h2}>{t.grid[1].title}</h2>
              <p className={s.body}>{t.grid[1].body}</p>
              <div className={s.panel}>
                {t.stock.map((r) => (
                  <div key={r.name} className={s.stockRow}>
                    <div className={s.stockTop}><span>{r.name}</span><b>{r.qty}</b></div>
                    <div className={s.stockTrack}>
                      <div className={s.stockFill} data-low={r.pct < 20 || undefined} style={{ width: `${r.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className={s.cellFoot}><a href={SIGNUP_URL} className={`${s.btn} ${s.btnOutline}`}>{t.grid[1].cta} <ArrowRight size={14} /></a></div>
            </article>

            <article className={s.cell}>
              <h2 className={s.h2}>{t.grid[2].title}</h2>
              <p className={s.body}>{t.grid[2].body}</p>
              <div className={`${s.panel} ${s.panelCenter}`}>
                <div className={s.po}>
                  <div className={s.poHead}>
                    <div>
                      <div className={s.poLabel}>{t.po.title}</div>
                      <div className={s.poNum}>{t.po.number}</div>
                    </div>
                    <span className={s.poStatus}>{t.po.status}</span>
                  </div>
                  <div className={s.poSupplier}><ClipboardList size={14} /> {t.po.supplier}</div>
                  {t.po.lines.map(([n, q]) => (
                    <div key={n} className={s.poLine}><span>{n}</span><span>{q}</span></div>
                  ))}
                  <div className={s.poTotal}><span>{t.po.total}</span><b>{t.po.amount}</b></div>
                </div>
              </div>
              <div className={s.cellFoot}><a href={SIGNUP_URL} className={`${s.btn} ${s.btnOutline}`}>{t.grid[2].cta} <ArrowRight size={14} /></a></div>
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

        {/* HR: illustration left, text right */}
        <section id="hr" className={`${s.split} ${s.bordered}`}>
          <div className={`${s.half} ${s.gray} ${s.halfArt} ${s.hrArt}`}>
            <div className={s.flow}>
              <Arcs />
              <div className={s.avatarCard}>
                <Users size={30} />
              </div>
              <div className={`${s.checklist} ${s.checklistHr}`}>
                {t.hr.flow.map((it, i) => (
                  <div key={it} className={s.checkItem} style={{ ["--i" as string]: i }}>
                    <span className={s.tick}><Check size={11} strokeWidth={3.5} /></span>
                    {it}
                  </div>
                ))}
              </div>
              <div className={s.phone}>
                <div className={s.phoneNotch} />
                <div className={s.phoneTitle}>Clock in</div>
                <div className={s.phoneClock}>07:58</div>
                <div className={s.phoneChip}>{t.hr.onTime}</div>
              </div>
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

        {/* Crew app: text left, dark card right */}
        <section id="crew" className={`${s.split} ${s.bordered}`}>
          <div className={`${s.half} ${s.halfLeft}`}>
            <div className={s.halfInner}>
              <h2 className={s.h2Lg}>{t.crewApp.title}</h2>
              <p className={s.body}>{t.crewApp.body}</p>
              <a href={`${HELP_URL}/crew-app`} className={`${s.btn} ${s.btnGreen} ${s.btnMd}`}>{t.crewApp.cta}</a>
            </div>
          </div>
          <div className={`${s.half} ${s.gray} ${s.halfArt}`}>
            <div className={s.codeWrap}>
              <svg className={s.arcs} viewBox="0 0 560 300" fill="none" aria-hidden>
                <path className={s.dash} d="M70 40 C 120 -20, 220 -20, 270 30" stroke="#4f5fd1" strokeWidth="2" strokeDasharray="5 6" markerEnd="url(#arrow)" />
                <path className={s.dash} d="M300 270 C 340 320, 450 320, 500 270" stroke="#4f5fd1" strokeWidth="2" strokeDasharray="5 6" markerEnd="url(#arrow)" />
              </svg>
              <div className={s.thumb}><Clock size={26} /></div>
              <pre className={s.code}>
                {t.crewApp.card.map(([k, v], i) => (
                  <div key={i}>
                    <span className={s.codeKey}>{k}</span>
                    <span className={s.codePunc}>: </span>
                    <span className={s.codeStr}>&apos;{v}&apos;</span>
                    {i < t.crewApp.card.length - 1 ? <span className={s.codePunc}>,</span> : null}
                  </div>
                ))}
              </pre>
              <div className={s.thumbRight}><Wallet size={26} /></div>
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
            <FlowIllustration items={t.hero.flow} order={t.hero.order} payslip={t.hero.payslip} period={t.hero.period} />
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
