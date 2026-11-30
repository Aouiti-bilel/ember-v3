import { Icon } from "./dashboard-icon";

export function DashboardHero() {
  const today = new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());

  return (
    <section className="medical-hero" aria-labelledby="dashboard-title">
      <div className="hero-copy">
        <p className="eyebrow"><span className="eyebrow-dot" /> YOUR CLINIC AT A GLANCE</p>
        <h1 id="dashboard-title">Good morning, Doctor<span>.</span></h1>
        <p className="hero-description">A clear view of today, so you can focus on the people who matter.</p>
        <div className="hero-date"><span className="date-mark" aria-hidden="true">{today.slice(0, 1)}</span><span>{today}</span></div>
      </div>
      <div className="hero-art" aria-hidden="true">
        <div className="hero-orbit orbit-one" />
        <div className="hero-orbit orbit-two" />
        <div className="hero-cross"><Icon name="stethoscope" /></div>
        <div className="hero-stamp"><Icon name="heart" /><span>Care<br />comes first</span></div>
        <span className="hero-sparkle sparkle-one">✳</span>
        <span className="hero-sparkle sparkle-two">✳</span>
      </div>
    </section>
  );
}
