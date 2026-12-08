
import Link from "next/link";

function Mark() {
  return <span className="landing-mark" aria-hidden="true">✳</span>;
}

function Arrow() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function FeatureIcon({ type }: { type: "website" | "patients" | "workspace" }) {
  if (type === "website") {
    return (
      <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="3.5" y="5" width="25" height="22" rx="3" />
        <path d="M3.5 11h25M9 8h.01M13 8h.01M9 16h8M9 20h13" />
      </svg>
    );
  }

  if (type === "patients") {
    return (
      <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <circle cx="16" cy="10" r="4" />
        <path d="M7 27v-2a9 9 0 0 1 18 0v2M16 17v7M12.5 20.5h7" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="4" y="5" width="24" height="22" rx="3" />
      <path d="M4 12h24M11 12v15M16 18h8M16 22h5" />
    </svg>
  );
}

const features = [
  {
    number: "01",
    type: "website" as const,
    title: "Votre site professionnel",
    description:
      "Une présence en ligne à l'image de votre cabinet, avec les informations essentielles pour présenter votre activité et accueillir vos patients.",
  },
  {
    number: "02",
    type: "patients" as const,
    title: "Une expérience simple pour vos patients",
    description:
      "Vos patients découvrent votre cabinet, consultent les informations utiles et accèdent à votre parcours de prise de rendez-vous.",
  },
  {
    number: "03",
    type: "workspace" as const,
    title: "Votre espace de gestion",
    description:
      "Retrouvez vos rendez-vous, vos patients, votre calendrier et vos horaires de travail dans un seul espace.",
  },
];

const steps = [
  {
    number: "01",
    title: "Nous découvrons votre cabinet",
    description: "Nous échangeons sur votre activité, vos besoins et votre manière de travailler.",
  },
  {
    number: "02",
    title: "Nous préparons votre démonstration",
    description: "Nous adaptons une première expérience à votre spécialité et à votre identité.",
  },
  {
    number: "03",
    title: "Nous construisons votre solution",
    description: "Votre site et votre espace de gestion sont configurés selon vos besoins.",
  },
  {
    number: "04",
    title: "Vous prenez votre place en ligne",
    description: "Nous vous accompagnons dans la mise en place et le lancement de votre environnement Ember.",
  },
];

export function LandingPage(_props: { copy?: unknown }) {
  return (
    <div className="landing-site">
      <header className="landing-header landing-header-rounded">
        <Link className="landing-brand" href="/" aria-label="Ember, accueil">
          <Mark />
          <span className="landing-brand-word">ember</span>
        </Link>

        <nav className="landing-nav" aria-label="Navigation principale">
          <a href="#ecosystem">La solution</a>
          <a href="#doctors">Pour les médecins</a>
          <a href="#approach">Notre approche</a>
        </nav>

        <div className="landing-header-actions">
          <Link className="landing-sign-in" href="/sign-in">Connexion</Link>
          <Link className="landing-button landing-button-small" href="#contact">
            Découvrir Ember <Arrow />
          </Link>
        </div>
      </header>

      <main className="landing-main">
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <p className="landing-eyebrow">
              <span /> LE DIGITAL AU SERVICE DE VOTRE CABINET
            </p>

            <h1>
              Votre cabinet mérite
              <span> bien plus qu’un site web.</span>
            </h1>

            <p className="landing-lead">
              Ember réunit votre site professionnel et la gestion de votre
              cabinet dans un seul environnement numérique, pensé autour de
              votre activité et de vos patients.
            </p>

            <div className="landing-hero-actions">
              <Link className="landing-button" href="#contact">
                Découvrir notre approche <Arrow />
              </Link>
              <a className="landing-text-link" href="#ecosystem">
                Explorer la solution <Arrow />
              </a>
            </div>

            <p className="landing-hero-footnote">
              <Mark />
              Une solution conçue pour accompagner votre pratique.
            </p>
          </div>

          <div className="landing-hero-visual" aria-label="Illustration de l'écosystème Ember">
            <div className="landing-hero-panel">
              <div className="landing-hero-panel-top">
                <span><Mark /> ember</span>
                <span>VOTRE CABINET, CONNECTÉ</span>
              </div>

              <div className="landing-hero-panel-content">
                <p>UN SEUL ENVIRONNEMENT</p>
                <h2>Votre activité.<br />En harmonie.</h2>
                <div className="landing-hero-lines">
                  <span />
                  <span />
                </div>
              </div>

              <div className="landing-hero-panel-bottom">
                <span>01 — SITE PROFESSIONNEL</span>
                <span>02 — ESPACE DE GESTION</span>
              </div>
            </div>

            <div className="landing-floating-card landing-floating-card-one">
              <span className="landing-floating-icon"><FeatureIcon type="website" /></span>
              <span><b>Votre site</b><small>Votre présence en ligne</small></span>
            </div>

            <div className="landing-floating-card landing-floating-card-two">
              <span className="landing-floating-icon"><FeatureIcon type="workspace" /></span>
              <span><b>Votre espace</b><small>Votre cabinet au quotidien</small></span>
            </div>

            <span className="landing-hero-decoration" aria-hidden="true">✳</span>
          </div>
        </section>

        <section className="landing-intro" id="ecosystem">
          <p className="landing-eyebrow">L'ÉCOSYSTÈME EMBER</p>
          <h2>
            Tout ce dont votre cabinet a besoin.
            <span> Réuni au même endroit.</span>
          </h2>
          <p>
            Votre présence professionnelle et votre organisation quotidienne
            ne devraient pas fonctionner séparément. Ember les rassemble dans
            une expérience cohérente, du premier contact avec un patient
            jusqu'à la gestion de vos rendez-vous.
          </p>
        </section>

        <section className="landing-features">
          {features.map((feature) => (
            <article className="landing-feature-card" key={feature.number}>
              <div className="landing-feature-top">
                <span>{feature.number}</span>
                <FeatureIcon type={feature.type} />
              </div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
              <span className="landing-feature-line" />
            </article>
          ))}
        </section>

        <section className="landing-doctors" id="doctors">
          <div className="landing-doctors-heading">
            <p className="landing-eyebrow">PENSÉ POUR LES PROFESSIONNELS DE SANTÉ</p>
            <h2>Vous vous concentrez sur vos patients. Ember accompagne votre organisation.</h2>
          </div>

          <div className="landing-doctors-content">
            <p>
              Chaque cabinet a son identité, ses habitudes et ses besoins.
              C'est pourquoi Ember ne se limite pas à proposer un outil
              standard : nous préparons un environnement adapté à votre
              pratique.
            </p>

            <ul className="landing-check-list">
              <li><span>✳</span> Une identité numérique qui vous ressemble.</li>
              <li><span>✳</span> Une organisation plus claire de vos rendez-vous.</li>
              <li><span>✳</span> Un espace de travail accessible à votre équipe.</li>
              <li><span>✳</span> Un accompagnement pour la mise en place.</li>
            </ul>
          </div>
        </section>

        <section className="landing-approach" id="approach">
          <div className="landing-approach-heading">
            <p className="landing-eyebrow">NOTRE APPROCHE</p>
            <h2>De votre première idée à votre solution.</h2>
            <p>
              Nous avançons avec vous, étape par étape, pour construire un
              environnement numérique qui correspond réellement à votre cabinet.
            </p>
          </div>

          <div className="landing-steps">
            {steps.map((step) => (
              <article className="landing-step" key={step.number}>
                <span className="landing-step-number">{step.number}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-contact" id="contact">
          <div className="landing-contact-decoration" aria-hidden="true">✳</div>
          <p className="landing-eyebrow">FAISONS CONNAISSANCE</p>
          <h2>Et si nous parlions de votre cabinet ?</h2>
          <p>
            Découvrez comment Ember peut réunir votre présence en ligne et
            votre organisation dans une solution pensée pour votre pratique.
          </p>
          <Link className="landing-button landing-button-light" href="/sign-up">
            Demander une démonstration <Arrow />
          </Link>
          <span className="landing-contact-note">
            Un premier échange pour comprendre vos besoins.
          </span>
        </section>
      </main>

      <footer className="landing-footer">
        <Link className="landing-brand" href="/" aria-label="Ember, accueil">
          <Mark />
          <span className="landing-brand-word">ember</span>
        </Link>
        <p>Un écosystème numérique pour votre cabinet.</p>
        <div>
          <Link href="/sign-in">Connexion</Link>
          <a href="#contact">Nous contacter</a>
        </div>
        <span className="landing-footer-mark">© EMBER</span>
      </footer>
    </div>
  );
}
