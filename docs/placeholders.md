# Placeholders

Every fact, asset or figure that JMS has not supplied yet. Nothing here may be presented as real (CLAUDE.md §A5 rule 12). Remove an entry when the real value is in.

| # | What | Where it lives | Needed from JMS (PART C) | Added |
|---|---|---|---|---|
| 1 | Logo SVGs (colour and white) | `public/brand/jms-logo.svg`, `public/brand/jms-logo-white.svg` (plain-text stand-ins) | C2 | Phase 0 |
| 2 | App icon mark | `public/brand/jms-mark.svg`; regenerate icons and splash screens with `pnpm pwa:assets` | C2 | Phase 0 |
| 3 | Phone, WhatsApp, support email | `NEXT_PUBLIC_CONTACT_*` env vars → `src/lib/config/brand.ts` (moves to the CMS in Phase 5) | C3 | Phase 0 |
| 4 | Office hours | `src/lib/config/brand.ts` (`contact.hours`) | C3 | Phase 0 |
| 5 | Exact geo-coordinates of 5 Akim Road, Calabar | `src/lib/maps/types.ts` (`CALABAR_CENTER` is the city centre, used only as a default map centre) | C6 | Phase 0 |
| 6 | Brand colour sign-off (flyer blue and gold used) | `src/app/globals.css` | C1 | Phase 0 |
