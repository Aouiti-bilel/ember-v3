# Ember Product TODO & Roadmap

Internal product planning document. Keep customer-facing documentation in the application limited to verified, currently available behavior.

**Reviewed:** 2026-12-11
**Status policy:** Items describe observed implementation or product proposals. A roadmap status is not a release date or delivery commitment. Update this document when work changes, is implemented, postponed, or added.

## Completed

These capabilities are present in the current codebase. This records implementation, not production release readiness.

- **Clinic workspace and dashboard:** Dashboard presents today's appointments and clinic activity, next consultation, waiting patients, weekly appointment chart, and monthly completed-visit overview.
- **Patient records:** Create, search/filter, view, edit, archive, and review appointment history; patient entry includes duplicate-candidate checks.
- **Appointment workflow:** Create scheduled appointments, view and edit eligible appointments, and progress appointment status. Appointment creation uses clinic availability rules.
- **Calendar:** Month, seven-day, and day views with date navigation and availability visualization. Calendar links to appointments for a selected date and retains appointment creation and available-slot booking.
- **Appointments management:** `/appointments` defaults to today's chronological appointments and supports date/range navigation, status and patient search filters, compact status KPIs, and links to existing appointment detail/edit workflows.
- **Clinic availability:** Weekly hours, a break per weekday, date-specific hours/closures, blocked periods, and a default duration for new appointments.
- **Waiting room:** Scheduled arrivals and walk-ins, queue ordering, emergency priority, and links to appointment records.
- **Public landing page:** A multilingual public home page exists at `/`, with product/clinic site examples and links to sign-up and sign-in. This is current implementation; further marketing or onboarding work remains separate below.
- **Brand identity consistency:** The approved geometric Ember mark, serif wordmark, and tagline are now used across the authenticated sidebar, public landing page, and authentication screens.
- **Localization:** English, French, and Arabic are present, including right-to-left layout support.
- **Customer-facing documentation:** An authenticated in-app guide describes current workspace functionality in all three locales. Keep speculative roadmap items out of it.
- **Local quality and operational tooling:** PostgreSQL-backed test and isolated E2E runners, demo-data tooling, migrations, and operational runbooks are present. See the readiness report for the scope and date of recorded validation.

## In progress

- **Priority 4 design system application:** Shared Ember color, typography, spacing, surface, and semantic status tokens are implemented in the application theme; shared treatments have been applied to dashboard, calendar, appointments, patients, waiting room, and clinic hours while retaining existing workflows. Desktop English and desktop/mobile Arabic screenshots have been reviewed for these routes. TypeScript, lint, production build, and all 105 unit/integration tests pass. The isolated browser runner did not return a clean final status during localization/workflow verification, so browser regression verification remains open. See [the design system](EMBER_DESIGN_SYSTEM.md).
- **Release readiness, testing, and security:** The latest recorded readiness report says M5 is not ready for production sign-off. Local checks and a serial E2E run are recorded as passing there, but the report also records a calendar hydration mismatch warning, a failed parallel E2E attempt under load, and Preview authentication/workflow validation that was not completed. Review current evidence before treating the historical results as current.
- **Scheduling reliability:** Core availability checks, overlap handling, schedule exceptions, and database constraints exist. Further reliability work is a product priority, but no specific implementation task or delivery commitment is recorded yet.

## Planned

These are proposed product priorities for review. “Planned” here records the requested roadmap direction; it does not promise scope or timing.

- **Dashboard enhancement:** Review the dashboard layout, useful daily actions, and information hierarchy; decide the specific improvements before implementation.
- **Scheduling reliability improvements:** Identify and prioritize concrete edge cases and operational needs beyond the availability and overlap protections already implemented.
- **Notifications and patient communication preferences:** Define patient consent/preferences and notification behavior before selecting channels or implementing outbound messages. No notification delivery or preference controls were found in the reviewed application code.
- **Clinic onboarding and personalized demos:** Define an onboarding flow and clinic-specific demo experience. Current demo tooling seeds fictional local data; personalized customer onboarding is not evidenced as implemented.
- **Testing, security, and performance:** Continue coverage and release validation, investigate repeatable UI/test issues, and review security and performance as the product evolves. Do not treat local checks as production validation.

## Under consideration

- **Public landing page improvements:** The public landing page is implemented. Further content, conversion, clinic-specific presentation, or sign-up changes need product review before work begins.
- **Calendar hydration warning follow-up:** The readiness report records one non-failing hydration mismatch warning on the calendar route. Reproduce and assess before classifying it as an active defect or scheduling a fix.
- **Longer-term clinic configuration and onboarding scope:** Decide how much configuration and personalization belongs in product onboarding versus the existing clinic settings and demo tooling.

## Blocked

- **Production release sign-off:** The latest readiness report is explicitly NO-GO. It records missing verified Preview connectivity/migration state and application workflow checks, and no authorized production deployment. Resolve and re-review those release blockers before representing the product as production-ready.
- **Independent off-host backup and recovery:** Destination, cost, retention, key custodians, recovery contacts, and owner-approved recovery objectives remain unresolved in the readiness report; the documented strategy is proposed and has not been provisioned or tested off-host.

## Review notes

- Appointment creation, detail, and edit routes remain the workflows used by the appointments management page.
- Core scheduling protections exist, but their presence alone does not prove end-to-end production reliability.
- The latest detailed validation and release limitations are in [the M5 readiness report](operations/m5-readiness-report.md). It is dated 2026-12-03 and contains historical observations; revalidate before relying on it for present-day release decisions.
- This internal roadmap is not customer-facing documentation. Update the authenticated guide only when current verified functionality changes.
