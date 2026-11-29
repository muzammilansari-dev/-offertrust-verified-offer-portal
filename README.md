# OfferTrust — Transparent & Verified Recruitment Offer Portal

OfferTrust solves fake job offers, unverified offer letters, hidden post-issuance term changes, and recruitment transparency gaps using structured offers, employer domain verification, and SHA-256 + HMAC-SHA256 tamper-evident sealing.

## Key Capabilities

- **Public Offer Verification Lookup**: Anyone can verify an offer by Verification ID (e.g., `OT-2026-NS8412`) or token, inspect masked recipient identity, check corporate domain verification status, and run a field-level **Document Tamper Check** to detect silent edits to PDF/email offer terms.
- **Role-Based Workspaces**:
  - **Candidate**: View received offers, compare compensation breakdowns side-by-side (`Base`, `Bonus`, `Equity`, `Sign-On`, `First-Year Total`), accept or decline with server timestamps, and submit fraud reports.
  - **Recruiter**: Draft structured offers, edit drafts freely, cryptographically seal & issue offers (locking core terms from silent post-issuance edits), and formally revoke offers with auditable reasons.
  - **Verifier Admin**: Adjudicate candidate fraud reports, revoke compromised offers, approve or suspend corporate domain verification status, and audit cryptographic seals across the registry.
- **Security & Architecture**:
  - `bcryptjs` password hashing, JWT sessions in `HttpOnly` cookies (`SameSite=None; Secure; Partitioned` over HTTPS, `SameSite=Lax` locally), CSRF origin/`X-Requested-With` validation, and strict server-side RBAC + ownership checks.
  - Shared Zod validation schemas across frontend and backend (`src/shared/schemas.ts`).
  - Atomic file-backed persistence (`data/offertrust-db.json`) with serialized write queue and rich seeded demo data.

## Local Development

```bash
npm install
npm run dev
```

The Express API and Vite frontend run together on `http://localhost:3000`.

### Quality Checks

```bash
npm run lint
npm run build
```

## Google Cloud Run Deployment

1. Build and deploy from source using the included `Dockerfile`:

```bash
gcloud run deploy offertrust \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars "NODE_ENV=production,ENABLE_DEMO_MODE=true"
```

2. For strict production deployments, set `JWT_SECRET`, `OFFER_HASH_SECRET`, and `ENABLE_DEMO_MODE=false` via Cloud Run environment variables or Secret Manager.
