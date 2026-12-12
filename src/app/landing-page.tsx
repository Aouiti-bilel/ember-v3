import Link from "next/link";
import type { LandingCopy } from "@/i18n/messages/landing";
import { LandingLanguageSwitcher } from "./landing-language-switcher";
import { EmberMark, EmberWordmark } from "./ember-mark";

function Arrow() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
}

function Mark() {
  return <span className="landing-mark"><EmberMark size={32} /></span>;
}

function Window({ specialty, title, detail, theme }: { specialty: string; title: string; detail: string; theme: string }) {
  return <div className={`template-window ${theme}`}>
    <div className="template-browser"><div><span /><span /><span /></div><small><i /> cabinet-medical.fr</small><b>↗</b></div>
    <div className="template-nav"><b><i>+</i><span>{specialty}<small>Votre cabinet</small></span></b><span>Accueil　 Le cabinet　 Les soins　 Contact</span><em>Rendez-vous</em></div>
    <div className="template-cover"><div className="template-cover-copy"><small>UN ACCOMPAGNEMENT ATTENTIF</small><strong>{title}</strong><p>{detail}</p><i>Prendre rendez-vous　→</i><span>Une équipe à votre écoute</span></div><div className="template-cover-art" role="img" aria-label={`Photographie d’illustration : ${specialty}`} /><div className="template-phone"><div className="template-phone-speaker" /><div className="template-phone-screen"><span>{specialty}</span><b>{title}</b><i>Prendre rendez-vous</i></div></div></div>
    <div className="template-services"><span>CONSULTATIONS</span><i /><span>SUIVI PERSONNALISÉ</span><i /><span>PRENDRE CONTACT</span></div>
  </div>;
}

function DashboardMockup({ label }: { label: string }) {
  return <div className="ecosystem-dashboard">
    <div className="dashboard-window-bar"><span><Mark /><b><EmberWordmark /></b><i>·</i> Espace cabinet</span><small>DONNÉES D’EXEMPLE</small></div>
    <div className="ecosystem-dashboard-shot" role="img" aria-label={label}>
      <div className="workspace-preview-toolbar" aria-hidden="true"><i /><i /><i /><span /></div>
      <div className="workspace-preview-metrics" aria-hidden="true"><i /><i /><i /><i /></div>
      <div className="workspace-preview-content" aria-hidden="true"><i /><i /></div>
    </div>
    <div className="ecosystem-mobile-shot" role="img" aria-label={label}><span /><i /><i /><i /></div>
    <div className="dashboard-window-caption"><span>Votre espace de gestion</span><b>Rendez-vous · Patients · Calendrier</b></div>
  </div>;
}

export function LandingPage({ copy: c }: { copy: LandingCopy }) {
  return <div className="landing-site">
    <header className="landing-header">
      <Link className="landing-brand" href="/" aria-label="Ember, accueil"><Mark /><span className="landing-brand-lockup"><EmberWordmark className="landing-brand-word" /><small dir="ltr">Healthcare, simplified.</small></span></Link>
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
          <div className="hero-photo"><div className="photo-caption"><span>EMBER · POUR LES PROFESSIONNELS DE SANTÉ</span><b>Votre cabinet, accueilli avec soin.</b></div></div>
          <div className="hero-note"><span>✳</span><div><b>{c.previewWebsite}</b><small>{c.previewPatient}</small></div></div>
          <div className="hero-site-preview"><div><Mark /><span><b>Cabinet médical</b><small>Médecine & accompagnement</small></span><i>Accueil　 Cabinet　 Contact</i></div><section><small>BIENVENUE AU CABINET</small><b>Une attention à chaque étape.</b><span>Découvrir les consultations　→</span></section></div>
          <div className="hero-index"><span>EMBER / 01</span><i /></div>
        </div>
      </section>

      <section className="landing-templates" id="modeles">
        <div className="section-heading centered"><p className="landing-eyebrow"><span />{c.templatesEyebrow}<span /></p><h2>{c.templatesTitle}</h2><p>{c.templatesBody}</p></div>
        <div className="template-grid">
          <article className="template-card"><Window specialty="Dentaire" title="Un sourire en toute confiance." detail="Prévention et soins dentaires, à chaque âge." theme="theme-dental"/><div className="template-card-caption"><span><b>01</b><strong>Cabinet dentaire</strong></span><a href="#ecosystem">{c.templateExplore}<Arrow /></a></div></article>
          <article className="template-card template-card-featured"><Window specialty="Cardiologie" title="Prendre soin de votre cœur." detail="Consultation, prévention et suivi cardiologique." theme="theme-cardio"/><div className="template-card-caption"><span><b>02</b><strong>Cabinet de cardiologie</strong></span><a href="#ecosystem">{c.templateExplore}<Arrow /></a></div></article>
          <article className="template-card"><Window specialty="Dermatologie" title="Une peau saine, en confiance." detail="Dermatologie clinique et soins personnalisés." theme="theme-derma"/><div className="template-card-caption"><span><b>03</b><strong>Cabinet de dermatologie</strong></span><a href="#ecosystem">{c.templateExplore}<Arrow /></a></div></article>
        </div>
        <p className="template-disclaimer">{c.templateNote}</p>
      </section>

      <section className="landing-ecosystem" id="ecosystem">
        <div className="ecosystem-copy"><p className="landing-eyebrow"><span />{c.ecosystemEyebrow}</p><h2>{c.ecosystemTitle}</h2><p>{c.ecosystemBody}</p>
          <ul className="ecosystem-points"><li><i>01</i>{c.websiteTitle}</li><li><i>02</i>{c.patientTitle}</li><li><i>03</i>{c.workspaceTitle}</li></ul><a className="landing-text-link" href="#fonctionnalites">{c.ecosystemLink}<Arrow /></a>
        </div><div className="ecosystem-visual"><div className="ecosystem-site-card"><Window specialty="Cabinet médical" title="Votre santé, au cœur de nos attentions." detail="Un accompagnement adapté à chaque consultation." theme="theme-main" /></div><span className="ecosystem-connector"><i>↓</i></span><DashboardMockup label={c.previewLabel} /></div>
      </section>

      <section className="landing-benefits" id="fonctionnalites"><div className="benefit-intro"><p className="landing-eyebrow"><span />{c.doctorsEyebrow}</p><h2>{c.doctorsTitle}</h2><p>{c.doctorsBody}</p></div>
        <div className="benefit-grid"><article><span className="benefit-icon">⌘</span><h3>{c.benefitOneTitle}</h3><p>{c.benefitOneBody}</p></article><article><span className="benefit-icon">◷</span><h3>{c.benefitTwoTitle}</h3><p>{c.benefitTwoBody}</p></article><article><span className="benefit-icon">♡</span><h3>{c.benefitThreeTitle}</h3><p>{c.benefitThreeBody}</p></article><article><span className="benefit-icon">▤</span><h3>{c.benefitFourTitle}</h3><p>{c.benefitFourBody}</p></article></div>
      </section>

      <section className="landing-process" id="ressources"><div className="section-heading centered"><p className="landing-eyebrow"><span />{c.processEyebrow}<span /></p><h2>{c.processTitle}</h2><p>{c.processBody}</p></div><ol className="landing-steps">{[[c.stepOneTitle,c.stepOneBody],[c.stepTwoTitle,c.stepTwoBody],[c.stepThreeTitle,c.stepThreeBody],[c.stepFourTitle,c.stepFourBody]].map(([title,body],i)=><li key={title}><span>0{i+1}</span><div><h3>{title}</h3><p>{body}</p></div></li>)}</ol></section>

      <section className="landing-final-cta" id="tarifs"><div><p className="landing-eyebrow"><span />{c.finalEyebrow}</p><h2>{c.finalTitle}</h2><p>{c.finalBody}</p></div><Link className="landing-button landing-button-light" href="/sign-up">{c.finalCta}<Arrow /></Link></section>
    </main>
    <footer className="landing-footer"><Link className="landing-brand" href="/" aria-label="Ember"><Mark /><span className="landing-brand-lockup"><EmberWordmark className="landing-brand-word" /><small dir="ltr">Healthcare, simplified.</small></span></Link><p>{c.footerLine}</p><div><Link href="/sign-in">{c.footerSignIn}</Link><Link href="/sign-up">{c.join}</Link></div><span>© EMBER</span></footer>
  </div>;
}
