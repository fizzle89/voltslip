# Voltslip design brief (2026-10-24)

## Audience and job
Shopify store owners and ops leads who suspect refund leakage. The job: drop three CSV
exports (refunds, approvals, conversations), run five deterministic rules, review an
exception register line by line. The register table is the hero of the page.

## Identity: "The audit desk"
Precision-technical register look, distinct from siblings and from Changeslip (industrial
blueprint/orange): 
- Typography: "Inter" for UI and body, "IBM Plex Mono" for column names, refs and
  amounts - CSV heads and money are mono. Google Fonts with system fallbacks.
- Color: cool paper (#f6f7f9) and ink (#181c23), indigo accent (#4f46e5) for actions,
  severity scale: red (#c2272f) high, amber (#a16207) warn, slate (#54627a) info.
  Dark theme: deep slate (#11141b bg, #181c26 card), indigo lightens (#a5b4fc).
- Components: the five rules shown up front as a numbered rule strip (chips), upload
  panel with dashed drop-zone styling per file, results as a dense register table with
  severity chips (dot + label), stat cards (refunds read / approvals / conversations /
  exceptions) above the table. Buttons: indigo solid primary, ghost outline.
- Header: slim topbar with wordmark + theme toggle; footer keeps honest-scope copy verbatim.

## Layout
Max 920px. Hero = wordmark, promise, does/does-not card. Rule strip previews what the
engine checks. Upload card, then the register. Pro upsell = dark indigo band, $49 Polar
link unchanged. Private pro page URL stays unlinked.

## Mobile
390px first: rule strip scrolls horizontally as chips or wraps; register table scrolls
inside its own container (overflow-x:auto); stat cards go 2x2 then 1-col; the page itself
never scrolls horizontally. File inputs full width, >= 40px targets.

## Motion
Only where it clarifies: rule chips and cards fade/rise 10px on scroll entry via
IntersectionObserver, 180ms; when a run completes, the stat cards count up once (400ms,
skipped under reduced motion) so the eye lands on the exception count; severity chips
do not animate. prefers-reduced-motion honored everywhere; content renders without JS.
GSAP/Three.js skipped: no earned choreography on a data-register page.

## Accessibility
Labels bound to inputs, focus-visible indigo ring, severity never carried by color alone
(dot + text label), aria-live polite on the results region, theme toggle button with
aria-pressed, device-preference default, no-flash load, localStorage persistence.

## References
- https://styles.refero.design/ - "design tool aesthetic" / precision dashboard systems
  reviewed; chose cool slate + indigo register language.
- https://component.gallery/ - data-table density and chip patterns.
- https://uiable.com/ - stat-card and register row anatomy.
- https://cta.gallery/ - one primary action per panel.
- https://navbar.gallery/ - slim topbar pattern with theme toggle.
- https://ui.shadcn.com/ - badge/chip and card anatomy adapted to CSS vars.
- https://motion-primitives.com/ - entry/count-up timing reference, CSS/vanilla only.

## Visual acceptance criteria
- Real pixels at 390px and 1280px: topbar, rule strip, upload card, filled register.
- Zero page horizontal overflow at both widths; register scrolls in-container.
- Sample-data flow runs end-to-end; exceptions render with severity chips in new styles.
- Polar checkout href unchanged; dark and light themes both inspected.
