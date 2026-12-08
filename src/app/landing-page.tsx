import Link from "next/link";
import type { LandingCopy } from "@/i18n/messages/landing";
import { LandingLanguageSwitcher } from "./landing-language-switcher";

function Mark({ className = "" }: { className?: string }) {
  return <span className={`landing-mark ${className}`} aria-hidden="true">+</span>;
}

function Arrow() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
}

function EcosystemIcon({ type }: { type: "website" | "patient" | "workspace" }) {
  if (type === "website") return <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="5" width="24" height="22" rx="3" /><path d="M4 11h24M9 8h.01M13 8h.01M10 17h7M10 21h12" /></svg>;
  if (type === "patient") return <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="16" cy="10" r="4" /><path d="M7 27v-2a9 9 0 0 1 18 0v2M16 17v7M12.5 20.5h7" /></svg>;
  return <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="5" width="24" height="22" rx="3" /><path d="M4 12h24M11 5v22M16 17h8M16 21h5" /></svg>;
}

export function LandingPage({ copy }: { copy: LandingCopy }) {
  return (
    <div className="landing-site">
      <header className="landing-header">
        <Link className="landing-brand" href="/" aria-label="Ember">
          <Mark />
          <span className="landing-brand-word">ember</span>
          <span className="landing-brand-line">{copy.brandLine}</span>
        </Link>
        <nav className="landing-nav" aria-label={copy.navigationLabel}>
          <a href="#ecosystem">{copy.navEcosystem}</a>
          <a href="#for-doctors">{copy.navForPractices}</a>
          <a href="#how-it-works">{copy.navHowItWorks}</a>
        </nav>
        <div className="landing-header-actions">
          <LandingLanguageSwitcher label={copy.languageLabel} />
          <Link className="landing-sign-in" href="/sign-in">{copy.signIn}</Link>
          <Link className="landing-button landing-button-small" href="/sign-up">{copy.join}<Arrow /></Link>
        </div>
      </header>

      <main id="main-content" className="landing-main" tabIndex={-1}>
        <section className="landing-hero" aria-labelledby="landing-hero-title">
          <div className="landing-hero-copy">
            <p className="landing-eyebrow"><span />{copy.heroEyebrow}</p>
            <h1 id="landing-hero-title">{copy.heroTitle}</h1>
            <p className="landing-lead">{copy.heroBody}</p>
            <div className="landing-hero-actions">
              <Link className="landing-button" href="/sign-up">{copy.heroPrimary}<Arrow /></Link>
              <Link className="landing-text-link" href="/sign-up">{copy.heroSecondary}<Arrow /></Link>
            </div>
            <p className="landing-hero-footnote"><span aria-hidden="true">✳</span>{copy.heroFootnote}</p>
          </div>

          <div className="landing-hero-visual" aria-hidden="true">
            <div className="landing-orbit landing-orbit-one" />
            <div className="landing-orbit landing-orbit-two" />
            <div className="landing-sun" />
            <div className="landing-art-caption"><span>{copy.previewLabel}</span><i /></div>
            <div className="landing-website-preview">
              <div className="landing-preview-top"><span className="landing-preview-symbol">✳</span><span>{copy.previewWebsite}</span><span className="landing-preview-menu">···</span></div>
              <div className="landing-preview-rule" />
              <div className="landing-preview-content">
                <div className="landing-preview-copy">
                  <span className="landing-preview-kicker">{copy.previewWelcome}</span>
                  <strong>{copy.previewCare}</strong>
                  <span className="landing-preview-action">{copy.heroPrimary}<Arrow /></span>
                </div>
                <div className="landing-portrait" aria-hidden="true"><span /><i /><b /></div>
              </div>
              <div className="landing-preview-foot"><span>{copy.previewPatient}</span><span>{copy.previewAppointment}</span></div>
            </div>
            <div className="landing-dashboard-preview">
              <div className="landing-dash-top"><Mark /><span>{copy.previewDashboard}</span><i /></div>
              <div className="landing-dash-body">
                <aside><b /><b /><b /><b /></aside>
                <div className="landing-dash-main">
                  <span className="landing-dash-label">{copy.previewSchedule}</span>
                  <strong>{copy.previewReady}</strong>
                  <div className="landing-dash-line landing-dash-line-wide" />
                  <div className="landing-dash-row"><span className="landing-dash-dot" /><i /><small>{copy.previewConfirmed}</small></div>
                  <div className="landing-dash-row"><span className="landing-dash-dot landing-dash-dot-bronze" /><i /><small>{copy.previewPending}</small></div>
                  <div className="landing-dash-bottom"><span>{copy.previewNext}</span><b>09:30</b></div>
                </div>
              </div>
            </div>
            <div className="landing-art-stamp"><Mark /><span>EMBER<br />CARE, CONNECTED</span></div>
          </div>
        </section>

        <div className="landing-ribbon" aria-hidden="true"><span>EMBER</span><i /><span>CARE</span><i /><span>CONNECTION</span><i /><span>EMBER</span><i /><span>CARE</span><i /><span>CONNECTION</span></div>

        <section className="landing-section landing-ecosystem" id="ecosystem" aria-labelledby="ecosystem-title">
          <div className="landing-section-intro">
            <p className="landing-eyebrow">{copy.ecosystemEyebrow}</p>
            <h2 id="ecosystem-title">{copy.ecosystemTitle}</h2>
            <p>{copy.ecosystemBody}</p>
          </div>
          <div className="landing-ecosystem-list">
            {([
              ["01", "website", copy.websiteTitle, copy.websiteBody],
              ["02", "patient", copy.patientTitle, copy.patientBody],
              ["03", "workspace", copy.workspaceTitle, copy.workspaceBody],
            ] as const).map(([number, type, title, body]) => (
              <article className="landing-ecosystem-item" key={number}>
                <div className="landing-ecosystem-item-top"><span>{number}</span><EcosystemIcon type={type} /></div>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-audience landing-audience-doctors" id="for-doctors" aria-labelledby="doctors-title">
          <div className="landing-audience-copy">
            <p className="landing-eyebrow">{copy.doctorsEyebrow}</p>
            <h2 id="doctors-title">{copy.doctorsTitle}</h2>
            <p className="landing-audience-body">{copy.doctorsBody}</p>
            <ul className="landing-check-list">
              <li><span>01</span>{copy.doctorsPointOne}</li>
              <li><span>02</span>{copy.doctorsPointTwo}</li>
              <li><span>03</span>{copy.doctorsPointThree}</li>
            </ul>
          </div>
          <div className="landing-practice-visual" aria-hidden="true">
            <div className="landing-practice-note"><span>EMBER / PRACTICE</span><Mark /></div>
            <div className="landing-practice-arch"><div className="landing-arch-sun" /><div className="landing-arch-cross">+</div><div className="landing-arch-line" /></div>
            <div className="landing-practice-foot"><span>THE PRACTICE, IN ITS ELEMENT</span><b>01—03</b></div>
          </div>
        </section>

        <section className="landing-audience landing-audience-patients" id="for-patients" aria-labelledby="patients-title">
          <div className="landing-patient-visual" aria-hidden="true">
            <div className="landing-patient-paper">
              <span className="landing-paper-kicker">EMBER / YOUR CLINIC</span>
              <div className="landing-paper-emblem"><Mark /></div>
              <span className="landing-paper-line" /><span className="landing-paper-line landing-paper-line-short" />
              <span className="landing-paper-button" />
              <div className="landing-paper-orbit" />
            </div>
            <span className="landing-patient-caption">A CLEARER WAY IN</span>
          </div>
          <div className="landing-audience-copy">
            <p className="landing-eyebrow">{copy.patientsEyebrow}</p>
            <h2 id="patients-title">{copy.patientsTitle}</h2>
            <p className="landing-audience-body">{copy.patientsBody}</p>
            <p className="landing-patient-note"><span>✳</span>{copy.patientNote}</p>
          </div>
        </section>

        <section className="landing-process" id="how-it-works" aria-labelledby="process-title">
          <div className="landing-process-heading">
            <p className="landing-eyebrow">{copy.processEyebrow}</p>
            <h2 id="process-title">{copy.processTitle}</h2>
            <p>{copy.processBody}</p>
          </div>
          <ol className="landing-steps">
            {[
              [copy.stepOneTitle, copy.stepOneBody],
              [copy.stepTwoTitle, copy.stepTwoBody],
              [copy.stepThreeTitle, copy.stepThreeBody],
              [copy.stepFourTitle, copy.stepFourBody],
            ].map(([title, body], index) => (
              <li className="landing-step" key={title}>
                <span className="landing-step-number">0{index + 1}</span>
                <div><h3>{title}</h3><p>{body}</p></div>
                {index < 3 && <span className="landing-step-connector" aria-hidden="true" />}
              </li>
            ))}
          </ol>
          <Link className="landing-process-cta" href="/sign-up">{copy.heroSecondary}<Arrow /></Link>
        </section>

        <section className="landing-demo" aria-labelledby="demo-title">
          <div className="landing-demo-copy">
            <p className="landing-eyebrow">{copy.demoEyebrow}</p>
            <h2 id="demo-title">{copy.demoTitle}</h2>
            <p>{copy.demoBody}</p>
            <div className="landing-demo-signoff"><span /><span>{copy.demoNote}</span></div>
          </div>
          <div className="landing-demo-composition" aria-hidden="true">
            <div className="landing-demo-ring landing-demo-ring-one" /><div className="landing-demo-ring landing-demo-ring-two" />
            <div className="landing-demo-card landing-demo-card-back"><span>EMBER / WEBSITE</span><b>01</b><i /><i /><i /></div>
            <div className="landing-demo-card landing-demo-card-front"><span>EMBER / WORKSPACE</span><div><Mark /><b>02</b></div><i /><i /><i /><i /></div>
            <span className="landing-demo-seal">MADE<br />FOR YOU</span>
          </div>
        </section>

        <section className="landing-final-cta" aria-labelledby="final-title">
          <div className="landing-final-orb" aria-hidden="true" />
          <p className="landing-eyebrow">{copy.finalEyebrow}</p>
          <h2 id="final-title">{copy.finalTitle}</h2>
          <p>{copy.finalBody}</p>
          <Link className="landing-button landing-button-light" href="/sign-up">{copy.finalCta}<Arrow /></Link>
        </section>
      </main>

      <footer className="landing-footer">
        <Link className="landing-brand" href="/" aria-label="Ember"><Mark /><span className="landing-brand-word">ember</span></Link>
        <p>{copy.footerLine}</p>
        <div><Link href="/sign-in">{copy.footerSignIn}</Link><Link href="/sign-up">{copy.join}</Link></div>
        <span className="landing-footer-mark">© EMBER</span>
      </footer>
    </div>
  );
}
