"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/i18n/locale-provider";
import { translate } from "@/i18n/messages";
import { patientDirectoryHref, type PatientPageSize, type PatientStatusFilter } from "@/lib/patient-directory";

export function PatientDirectoryControls({ query, status, pageSize }: { query: string; status: PatientStatusFilter; pageSize: PatientPageSize }) {
  const [search, setSearch] = useState(query);
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const router = useRouter();
  const { locale } = useLocale();
  const t = (text: string) => translate(locale, text);

  const navigate = useCallback((nextQuery: string, nextStatus: PatientStatusFilter, nextPageSize: PatientPageSize) => {
    if (timer.current) clearTimeout(timer.current);
    startTransition(() => router.replace(patientDirectoryHref({ query: nextQuery, status: nextStatus, pageSize: nextPageSize }), { scroll: false }));
  }, [router]);

  useEffect(() => {
    const normalized = search.trim().slice(0, 120);
    if (normalized === query) return;
    timer.current = setTimeout(() => navigate(normalized, status, pageSize), 350);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [navigate, pageSize, query, search, status]);

  return <div className="patient-directory-controls" aria-busy={pending}>
    <form className="patient-search-form" role="search" onSubmit={(event) => { event.preventDefault(); navigate(search.trim().slice(0, 120), status, pageSize); }}>
      <label htmlFor="patient-search">{t("Search patients")}</label>
      <div className="patient-search-field"><span className="patient-search-icon" aria-hidden="true">⌕</span><input id="patient-search" type="search" value={search} maxLength={120} autoComplete="off" placeholder={t("Search name, phone or email")} onChange={(event) => setSearch(event.target.value)} />
        {search && <button className="patient-search-clear" type="button" aria-label={t("Clear search")} onClick={() => { setSearch(""); navigate("", status, pageSize); }}>×</button>}
      </div>
    </form>
    <label className="patient-directory-filter">{t("Status")}<select value={status} onChange={(event) => navigate(search.trim().slice(0, 120), event.target.value as PatientStatusFilter, pageSize)}>
      <option value="all">{t("All patients")}</option><option value="active">{t("Active patients")}</option><option value="archived">{t("Archived patients")}</option>
    </select></label>
    <label className="patient-directory-filter">{t("Rows per page")}<select value={pageSize} onChange={(event) => navigate(search.trim().slice(0, 120), status, Number(event.target.value) as PatientPageSize)}>
      <option value={10}>10</option><option value={20}>20</option><option value={50}>50</option>
    </select></label>
    {pending && <span className="patient-search-pending" role="status">{t("Searching…")}</span>}
    <span className="sr-only" aria-live="polite">{t("Search updates as you type.")}</span>
  </div>;
}
