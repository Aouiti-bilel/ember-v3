import type { Metadata } from "next";
import Link from "next/link";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { requireAuthenticatedSession } from "@/lib/auth-server";
import { documentationContent } from "./content";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  return { title: `${translate(locale, "Documentation")} | Ember` };
}

export default async function DocumentationPage() {
  await requireAuthenticatedSession();
  const locale = await getRequestLocale();
  const content = documentationContent[locale];
  const t = (key: string) => translate(locale, key);

  return <main className="patient-page documentation-page">
    <header className="patient-page-header">
      <span className="patient-eyebrow">{t("CLINIC WORKSPACE")}</span>
      <h1>{t("Documentation")}</h1>
      <p>{content.intro}</p>
    </header>
    <div className="documentation-layout">
      <nav className="documentation-toc" aria-label={content.navigationLabel}>
        <span className="documentation-toc-title">{content.navigationLabel}</span>
        <ul>{content.sections.map((section) => <li key={section.id}><a href={`#${section.id}`}>{section.title}</a></li>)}</ul>
      </nav>
      <div className="documentation-content">
        <aside className="documentation-availability" aria-label={t("Feature availability")}>
          <div><span className="documentation-status documentation-status-available">{content.availableLabel}</span><p>{content.availableNote}</p></div>
          <div><span className="documentation-status documentation-status-planned">{content.plannedLabel}</span><p>{content.plannedNote}</p></div>
        </aside>
        {content.sections.map((section) => {
          const List = section.ordered ? "ol" : "ul";
          return <section className="documentation-section" id={section.id} key={section.id}>
            <div className="documentation-section-heading"><span className="documentation-section-status">{content.availableLabel}</span><h2>{section.title}</h2></div>
            <p>{section.body}</p>
            <List>{section.points.map((point) => <li key={point}>{point}</li>)}</List>
            {section.href && section.linkLabel && <Link className="documentation-action" href={section.href}>{section.linkLabel}<span className="directional-arrow" aria-hidden="true">→</span></Link>}
          </section>;
        })}
      </div>
    </div>
  </main>;
}
