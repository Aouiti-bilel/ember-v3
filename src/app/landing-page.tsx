import Link from "next/link";
import type { LandingCopy } from "@/i18n/messages/landing";
import { LandingLanguageSwitcher } from "./landing-language-switcher";

function Arrow() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
}

function Mark() {
  return <span className="landing-mark" aria-hidden="true"><span /></span>;
}

function Window({ specialty, title, detail, theme }: { specialty: string; title: string; detail: string; theme: string }) {
  return <div className={`template-window ${theme}`}>
    <div className="template-browser"><span /><span /><span /><small>votre-cabinet.fr</small></div>
    <div className="template-nav"><b><i />{specialty}</b><span>Accueil　 Le cabinet　 Contact</span><em>Prendre rendez-vous</em></div>
    <div className="template-cover"><div className="template-cover-copy"><small>BIENVENUE AU CABINET</small><strong>{title}</strong><p>{detail}</p><i>Découvrir le cabinet　→</i></div><div className="template-cover-art"><span /><i /><b /></div></div>
  </div>;
}

function DashboardMockup() {
  return <div className="ecosystem-dashboard" aria-label="Aperçu de l’espace de gestion Ember">
    <div className="dash-sidebar"><Mark /><span className="active">▦　Tableau de bord</span><span>◷　Rendez-vous</span><span>♙　Patients</span><span>▤　Calendrier</span><span>⚙　Paramètres</span></div>
    <div className="dash-content"><div className="dash-header"><span>ESPACE CABINET</span><b>Bonjour, Docteur</b><small>Votre activité, en un coup d’œil</small></div>
      <div className="dash-stats"><div><small>RENDEZ-VOUS</small><b>Aujourd’hui</b><i /></div><div><small>PATIENTS</small><b>Suivi</b><i /></div><div><small>HORAIRES</small><b>Cabinet</b><i /></div></div>
      <div className="dash-agenda"><b>Prochains rendez-vous</b>{["09:00", "09:30", "10:15"].map((time, i) => <div key={time}><i className={`agenda-dot dot-${i}`} /><span>{time}</span><em>{["Consultation", "Suivi", "Consultation"][i]}</em><small>{["Confirmé", "À venir", "À venir"][i]}</small></div>)}</div>
    </div>
  </div>;
}

export function LandingPage({ copy: c }: { copy: LandingCopy }) {
  return <div className="landing-site">
    <header className="landing-header">
      <Link className="landing-brand" href="/" aria-label="Ember, accueil"><Mark /><span className="landing-brand-word">ember</span></Link>
      <nav className="landing-nav" aria-label={c.navigationLabel}>
        <a className="nav-current" href="#accueil">{c.navHome}</a><a href="#fonctionnalites">{c.navFeatures}</a><a href="#modeles">{c.navTemplates}</a><a href="#tarifs">{c.navPricing}</a><a href="#ressources">{c.navResources}</a>
      </nav>
      <div className="landing-header-actions"><LandingLanguageSwitcher label={c.languageLabel} /><Link className="landing-access" href="/sign-up">{c.accessLabel}</Link><Link className="landing-sign-in" href="/sign-in">{c.signIn}</Link></div>
    </header>

    <main id="main-content" className="landing-main" tabIndex={-1}>
      <section className="landing-hero" id="accueil">
        <div className="landing-hero-copy"><p className="landing-eyebrow"><span />{c.heroEyebrow}</p><h1>{c.heroTitle}</h1><p className="landing-lead">{c.heroBody}</p>
          <div className="landing-hero-actions"><Link className="landing-button" href="/sign-up">{c.heroPrimary}<Arrow /></Link><a className="landing-text-link" href="#ecosystem">{c.heroSecondary}<Arrow /></a></div>
          <p className="landing-hero-footnote"><span>✳</span>{c.heroFootnote}</p>
        </div>
        <div className="landing-hero-visual" aria-label={c.previewLabel}>
          <div className="hero-photo"><div className="photo-window"><i /><i /><i /></div><div className="photo-plant"><i /><b /><em /></div><div className="photo-doctor"><span /><i /><b /><em /></div><div className="photo-caption"><span>LE CABINET, EN TOUTE SÉRÉNITÉ</span><b>Une présence à votre image.</b></div></div>
          <div className="hero-note"><span>✳</span><div><b>{c.previewWebsite}</b><small>{c.previewPatient}</small></div></div>
          <div className="hero-index"><span>EMBER / 01</span><i /></div>
        </div>
      </section>

      <section className="landing-templates" id="modeles">
        <div className="section-heading centered"><p className="landing-eyebrow"><span />{c.templatesEyebrow}<span /></p><h2>{c.templatesTitle}</h2><p>{c.templatesBody}</p></div>
        <div className="template-grid">
          <article className="template-card"><Window specialty="Dentaire" title="Un sourire en toute confiance." detail="Des soins attentifs, à chaque étape." theme="theme-dental"/><div className="template-card-caption"><span><b>01</b><strong>Cabinet dentaire</strong></span><a href="#ecosystem">{c.templateExplore}<Arrow /></a></div></article>
          <article className="template-card template-card-featured"><Window specialty="Cardiologie" title="Votre santé, au cœur de nos soins." detail="Une écoute attentive et un suivi personnalisé." theme="theme-cardio"/><div className="template-card-caption"><span><b>02</b><strong>Cabinet de cardiologie</strong></span><a href="#ecosystem">{c.templateExplore}<Arrow /></a></div></article>
          <article className="template-card"><Window specialty="Dermatologie" title="Prendre soin de votre peau." detail="Un accompagnement expert et bienveillant." theme="theme-derma"/><div className="template-card-caption"><span><b>03</b><strong>Cabinet de dermatologie</strong></span><a href="#ecosystem">{c.templateExplore}<Arrow /></a></div></article>
        </div>
        <p className="template-disclaimer">{c.templateNote}</p>
      </section>

      <section className="landing-ecosystem" id="ecosystem">
        <div className="ecosystem-copy"><p className="landing-eyebrow"><span />{c.ecosystemEyebrow}</p><h2>{c.ecosystemTitle}</h2><p>{c.ecosystemBody}</p>
          <ul className="ecosystem-points"><li><i>01</i>{c.websiteTitle}</li><li><i>02</i>{c.patientTitle}</li><li><i>03</i>{c.workspaceTitle}</li></ul><a className="landing-text-link" href="#fonctionnalites">{c.ecosystemLink}<Arrow /></a>
        </div><div className="ecosystem-visual"><div className="ecosystem-site-card"><Window specialty="Cabinet médical" title="Prenez soin de votre santé." detail="Un accompagnement adapté, à chaque visite." theme="theme-main" /></div><span className="ecosystem-connector"><i>↓</i></span><DashboardMockup /></div>
      </section>

      <section className="landing-benefits" id="fonctionnalites"><div className="benefit-intro"><p className="landing-eyebrow"><span />{c.doctorsEyebrow}</p><h2>{c.doctorsTitle}</h2><p>{c.doctorsBody}</p></div>
        <div className="benefit-grid"><article><span className="benefit-icon">⌘</span><h3>{c.benefitOneTitle}</h3><p>{c.benefitOneBody}</p></article><article><span className="benefit-icon">◷</span><h3>{c.benefitTwoTitle}</h3><p>{c.benefitTwoBody}</p></article><article><span className="benefit-icon">♡</span><h3>{c.benefitThreeTitle}</h3><p>{c.benefitThreeBody}</p></article><article><span className="benefit-icon">▤</span><h3>{c.benefitFourTitle}</h3><p>{c.benefitFourBody}</p></article></div>
      </section>

      <section className="landing-process" id="ressources"><div className="section-heading centered"><p className="landing-eyebrow"><span />{c.processEyebrow}<span /></p><h2>{c.processTitle}</h2><p>{c.processBody}</p></div><ol className="landing-steps">{[[c.stepOneTitle,c.stepOneBody],[c.stepTwoTitle,c.stepTwoBody],[c.stepThreeTitle,c.stepThreeBody],[c.stepFourTitle,c.stepFourBody]].map(([title,body],i)=><li key={title}><span>0{i+1}</span><div><h3>{title}</h3><p>{body}</p></div></li>)}</ol></section>

      <section className="landing-final-cta" id="tarifs"><div><p className="landing-eyebrow"><span />{c.finalEyebrow}</p><h2>{c.finalTitle}</h2><p>{c.finalBody}</p></div><Link className="landing-button landing-button-light" href="/sign-up">{c.finalCta}<Arrow /></Link></section>
    </main>
    <footer className="landing-footer"><Link className="landing-brand" href="/" aria-label="Ember"><Mark /><span className="landing-brand-word">ember</span></Link><p>{c.footerLine}</p><div><Link href="/sign-in">{c.footerSignIn}</Link><Link href="/sign-up">{c.join}</Link></div><span>© EMBER</span></footer>
  </div>;
}
