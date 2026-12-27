# USACO Certificate Center — Redesign Spec

## Goal

Replace the monolithic legacy page with a formal, modern Astryx UI and extend the
certificate model with division-promotion semantics and a perfect-score champion
edition for Gold and Platinum.

## Requirements

### Certificates

1. The existing achievement certificate becomes an advancement certificate.
   - Silver means Bronze -> Silver.
   - Gold means Silver -> Gold.
   - Platinum means Gold -> Platinum.
   - The promotion path appears in the headline copy and metadata.
2. Gold and Platinum with score `1000` receive one additional champion
   certificate.
   - Champion certificates have their own verification code.
   - Champion certificates use a distinct, more ornate layout.
   - Silver perfect scores do not receive a champion certificate.
3. Both certificate kinds download as A4 PNG at a fixed 794 x 1123 CSS size.
4. Existing verification codes and records remain valid.

### Frontend

- React 19 + Vite + Astryx UI (`@astryxdesign/core`, Stone theme).
- Route-level lazy loading keeps the initial home bundle small. Three.js,
  jsPDF, html2canvas, JSZip, PapaParse, and the admin console are route chunks.
- Desktop navigation is a fixed left `AppShell` + `SideNav`; windows below the
  `lg` breakpoint use the Astryx mobile drawer.
- Standard controls, navigation, tables, dialogs, and uploads all use Astryx
  primitives. The upload area is Astryx `FileInput`.
- Pages: overview, application, status lookup, certificate verification/download,
  3D gallery, admin.
- The interface is Chinese; certificate content is English.
- Astryx runs with the bundled `zh-CN` locale so form hints are localised.
- Formal visual system: warm neutral background, navy primary, gold accent,
  compact data typography, restrained borders and shadows.
- Desktop and mobile layouts must both be usable.
- The main region is the scroll container; short pages keep the footer pinned to
  the viewport bottom, long pages scroll it with the content.

### Backend

- Approval and admin issuance return the advancement code plus an optional
  champion code.
- `GET /api/verify/:code` returns the certificate kind, promotion path, and any
  linked champion code, plus the revoked state and reason. `?count=0` skips
  incrementing the verification counter for linked-sibling lookups.
- `events` stores reusable contest, season, and date metadata. Event deletion is
  blocked while applications or certificates reference it.
- `POST /api/bulk-issue` accepts up to 200 rows, validates each row, skips
  database duplicates and duplicates inside the same batch, and issues a
  champion certificate for eligible perfect scores.
- `POST /api/certificates/:code/revoke` and `/restore` manage certificate
  validity. Revoking an advancement certificate also revokes its champion.
- Express serves only the built frontend and public assets.
- Admin sessions are random, server-validated, and expire after 12 hours.
- Applicant uploads are only available to authenticated admins.

## Data Additions

- `kind`: `advancement` (default when absent) or `champion`.
- `champion_verify_code`: on an advancement record when a champion was issued.
- `parent_verify_code`: on a champion record, pointing to the advancement record.
- `style`: `classic`, `modern`, or `heritage`.
- `event_id`: optional reference to an event record.
- `revoked`, `revoked_at`, `revoke_reason`: certificate validity state.

## Admin Console

- Tabs: overview, application review, direct issue, bulk CSV import,
  certificate archive, event archive.
- Table filters and sort order sync to URL query parameters.
- Bulk PNG/PDF export selects up to 20 certificates and produces a ZIP.
- CSV preview reports valid, duplicate, error, and expected champion counts
  before issuing.
- Overview and archive lists use Astryx table, selection, dialog, and
  `ClickableCard` primitives.

## Public Pages

- The left `SideNav` is the only primary navigation. Public routes are home,
  apply, status, verify, gallery, disclaimer, and admin.
- The disclaimer states that the site is unofficial, every certificate is
  reviewed before issue, certificates are commemorative and physical-record
  keepsakes, and they are not valid for admissions, applications, awards, or
  resume claims.
- Verification exposes download, share, copy-code, and copy-link actions, and
  disables export for revoked certificates.

## Acceptance Criteria

- Gold/Platinum at `1000` creates two certificate records and two codes.
- Silver at `1000`, Gold/Platinum below `1000` creates one certificate.
- The advancement certificate clearly shows the division promotion.
- The champion certificate is visually distinct, polished, and downloadable.
- The gallery renders the correct certificate and medal for both kinds.
- Mobile certificate previews scale to the viewport without horizontal
  overflow and keep all actions reachable.
- Event creation, CSV preview, bulk issue, revoke/restore, and filtered admin
  links work after `npm run build`.
- The disclaimer is reachable from the sidebar, footer, application success,
  status, and verification pages.
- `index.html` is served no-cache; hashed `/assets/*` files are cached for one
  year with immutable headers. Production is `https://cert.imnzak.cn`.
- All main flows work after `npm run build` and `npm start`.
- The public server returns 404 for `/api/certs.json`, `/server.js`, and raw
  uploads.
- Admin API rejects a forged token.

## Verification

- Build with `npm run build`.
- Exercise apply -> approve -> status -> verify -> download for:
  - Gold 1000 (two certificates),
  - Platinum 1000 (two certificates),
  - Silver 1000 (one certificate),
  - Gold below 1000 (one certificate).
- Capture desktop and mobile screenshots of the overview, application, download,
  gallery, and both certificate kinds.
