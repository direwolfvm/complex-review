# Review Works operations and deployment

## Environment preparation

Copy the repository's `.env.example` to `app/.env.local` for local development. Keep the server-only values out of source control.

Minimum local configuration:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-key
NEXT_PUBLIC_TENANT_SLUG=reviewworks
CANONICAL_TENANT_SLUG=reviewworks
NEXT_PUBLIC_APP_BASE_URL=http://localhost:3000
```

The configured tenant must exist, be active, and contain Review Works seed data. Browser and server tenant slugs should match.

## Supabase preparation

The current runtime expects a canonical tenant-aware database. Before starting the app:

1. Provision the canonical schema, including `tenant`, `user_tenant_membership`, and `tenant_id` columns.
2. Create an active tenant using the configured slug.
3. Seed process model `1`, decision elements `1`–`5`, and role IDs `1`–`3` for that tenant.
4. Configure RLS for tenant isolation and authenticated mutations.
5. Configure Supabase Auth email templates and confirmation behavior.
6. Add `http://localhost:3000/auth/callback` and the production equivalent to allowed redirect URLs.
7. Create active memberships and tenant-scoped role assignments for test users.

Self-sign-up creates an Auth user only. Membership and role provisioning are administrative operations outside the current UI.

### Login.gov sign-in

The "Sign in with Login.gov" button uses the project's Keycloak provider with `kc_idp_hint=login-gov`, so Keycloak sends the user straight to Login.gov. It needs, on the Supabase project:

- the Keycloak provider enabled (on the shared PIC project it already is, through the `portal2-supabase` client);
- the exact callback `https://<route>/auth/callback` on the redirect allow-list (no query string: the return path travels in a cookie). The list is shared with other tenants, so **append** to it, never replace it;
- the `login_gov_enroll(p_tenant_slug)` function and `tenant.login_gov_self_enroll = true` for the tenant (helppermitme2 migration `202609060068_login_gov_legacy_enrollment.sql`).

When a Login.gov user has no membership, the app calls `login_gov_enroll` once (in `/auth/callback` and again when a protected page loads). The database enrolls a verified .gov or .mil address as `applicant` with the Applicant role assignment; anyone else stays signed in without a membership and lands on `/not-enrolled`. Email/password sign-in is unchanged for demo accounts. Turning `login_gov_self_enroll` off stops new enrollments without a deploy.

## Local verification

From `app/`:

```bash
npm ci
npm run build
npm run lint
npm run typecheck
npm test
```

CI runs the same steps on every pull request (see the README's Continuous integration section).

Then exercise one complete case using separate Applicant, Analyst, and Approver users:

1. Create a case and submit Step 2.
2. Submit an applicant document.
3. Submit an analyst document.
4. Request changes once and verify the revision task and notification.
5. Resubmit and approve.
6. Confirm the process and project are completed and all records carry the expected `tenant_id`.

## cloud.gov

Review Works runs on cloud.gov as `reviewworks`, staged by the Node.js buildpack (Node 22 from `engines` in `app/package.json`) and started with `npm start`. The platform health check calls `/api/health`, which answers without contacting Supabase.

### Hosted environment file

Create `app/.env.cloudgov` (ignored by git and by `.cfignore`) with the hosted values:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable key)
- `SUPABASE_SECRET_KEY` (server-only `sb_secret_...` key; every write goes through the API routes with it)
- `ONLYOFFICE_LINK_SECRET` (this app's own link-signing secret, at least 32 characters; generate once with `openssl rand -base64 32` and keep it the same between deploys)
- optionally `NEXT_PUBLIC_TENANT_SLUG`, `CANONICAL_TENANT_SLUG` (both default to `reviewworks`), `DEPLOY_APP_BASE_URL`, `ONLYOFFICE_PUBLIC_URL` (defaults to `https://onlyoffice-demo.app.cloud.gov`)

Set `DEPLOY_ENV_FILE` to use a different file.

### Deploying

From `app/`, after `cf login` and `cf target -o <org> -s <space>`:

```bash
npm run deploy:cloud            # dry run
npm run deploy:cloud -- --apply # deploy
```

With `--apply`, `scripts/deploy-cloud.mjs`:

1. checks that the `onlyoffice-demo-secrets` service exists and creates the brokered S3 service `reviewworks-docs-s3` (plan `basic`) if it is missing;
2. builds with the hosted environment, because statically rendered pages embed the public Supabase settings at build time;
3. runs `cf push reviewworks -f manifest.yml --no-start`, which binds both services;
4. sets the runtime environment through `cf curl /v3/apps/<guid>/environment_variables` without printing values; and
5. starts the app.

The dry run reports whether each service exists, so a missing one is visible before anything is changed.

After the first deployment, confirm `NEXT_PUBLIC_APP_BASE_URL` matches the route, update Supabase's redirect allowlist, and redeploy if it differed.

## ONLYOFFICE documents

Case documents are Word files edited in the browser through an ONLYOFFICE Document Server. Review Works does not run that server; it uses the one deployed from [direwolfvm/onlyoffice-cloudgov](https://github.com/direwolfvm/onlyoffice-cloudgov) (`onlyoffice-demo` in the same cloud.gov space). Read that repository's [known limitations](https://github.com/direwolfvm/onlyoffice-cloudgov/blob/main/docs/known-limitations.md) before relying on it: it is a single-instance demonstration deployment.

### What has to be true

| Requirement | Where it is set |
| --- | --- |
| The Document Server allows the Review Works origin to frame the editor | `OO_FRAME_ANCESTORS` in the ONLYOFFICE repository's `manifest.yml`. Changing it restarts the Document Server, which closes every open editor for about two minutes |
| Review Works may embed the Document Server | Automatic: `middleware.ts` sets `frame-src` from `ONLYOFFICE_PUBLIC_URL` on each request |
| Both sides share the JWT secret | Review Works binds the Document Server's own `onlyoffice-demo-secrets` service and reads `jwt_secret` from it |
| The Document Server can reach Review Works | It calls the public route for `/api/onlyoffice/files/...` and `/api/onlyoffice/callback/...`. Anything placed in front of the app, such as the Login.gov gate route service, must let those two paths through |
| Revisions have durable storage | The bound `reviewworks-docs-s3` service. Without an `s3` service the app refuses to store documents on cloud.gov rather than write them to the container disk |
| One app instance | `instances: 1` in `manifest.yml`. Document saves are serialised by a lock in the app process |

The bound secrets service also carries the demonstration app's own `link_secret`. Review Works does not use it; its link secret is `ONLYOFFICE_LINK_SECRET`.

### Local development

Run a Document Server in Docker and point the app at it:

```bash
docker run -d --name oo -p 127.0.0.1:8702:80 -e JWT_SECRET="$ONLYOFFICE_JWT_SECRET" -e ALLOW_PRIVATE_IP_ADDRESS=true onlyoffice/documentserver:10.0.0.1
```

Then set in `app/.env.local`: `ONLYOFFICE_PUBLIC_URL=http://127.0.0.1:8702`, the same `ONLYOFFICE_JWT_SECRET`, an `ONLYOFFICE_LINK_SECRET`, and `ONLYOFFICE_APP_URL=http://host.docker.internal:3000` so the container can reach the app. `ALLOW_PRIVATE_IP_ADDRESS` lets the Document Server fetch from that private address; it is not needed on cloud.gov. Revisions are written under `app/.data/documents`.

Without `ONLYOFFICE_PUBLIC_URL` the app still runs: the document steps show that the editor is unavailable and cannot be submitted.

### What users see when the Document Server restarts

Open editors lose their connection. When someone next opens the document, Review Works asks the Document Server whether it still has the session. If it does not, the app recovers any save the server could not deliver, starts a new session from the last stored revision, and shows a notice: an information alert when edits were recovered, a warning when recent edits may be lost. Each occurrence is written to `documents/<id>/audit/` in the bucket as `session.lost`.

### Checking a document by hand

Every revision is `documents/<id>/revs/<seq>.docx` with a `<seq>.json` beside it holding its SHA-256, kind and source session. The document row's `other.onlyoffice.head_seq` names the current one, and `other.onlyoffice.submitted` the one that was submitted. Revisions marked `"head": false` were delivered late or for a session that had already ended; they are kept for recovery and are never shown as the document.

## OAuth consent endpoint

`/oauth/consent` supports Supabase OAuth authorization details, allow/deny actions, CSRF protection, and PKCE parameters passed through the authorization request. Unauthenticated users are returned to the consent URL after sign-in.

For production:

- configure the Review Works consent URL in Supabase;
- use HTTPS;
- register exact client redirect URIs;
- verify requested scopes shown to the user; and
- test allow, deny, expired authorization ID, and sign-in return paths.

## Legacy-to-canonical data migration

`scripts/migrate-reviewworks-to-canonical.mjs` is a one-time, environment-specific utility used for the existing Review Works migration. It:

- reads a legacy source and canonical target from fixed local environment-file paths;
- requires the target tenant to exist;
- aborts if that tenant already contains a project;
- preserves IDs for seed/configuration tables;
- adds the target `tenant_id`;
- moves legacy `decision_element.responsible_role` into `decision_element.other`;
- recreates runtime rows while remapping foreign keys; and
- intentionally clears unsupported engagement references.

Treat it as an audited migration artifact, not a general setup command. Review its hard-coded paths and source/target key usage before any run. Back up both databases, run against a disposable target first, and validate row counts and relationships. It is only partially idempotent: the project preflight prevents duplicate case migration, but seed and assignment upserts occur before runtime rows are copied.

## Release checklist

- Production build succeeds.
- Documentation links resolve.
- No secrets or populated environment files are staged.
- Browser and server tenant slugs match an active tenant.
- Membership and role assignments exist for each test persona.
- RLS has been tested with users from different tenants.
- Supabase allowed origins and callback URLs are current.
- A document opens for editing, a second person sees the first one's typing, and a read-only role cannot edit.
- Submitting a document step with the editor still open stores what was typed (check `other.onlyoffice.submitted`).
- A full workflow including a revision loop succeeds.
- CI is green on the released commit, and its SBOM artifact is retained.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Redirect loop at sign-in | Supabase URL/key, callback allowlist, cookies, and public base URL |
| `Tenant not found` | Slug values and an active `tenant` row |
| `No active tenant membership` | Auth provider `supabase`, auth user ID, tenant ID, and `is_active` |
| Empty dashboard | Tenant-scoped `user_assignments` and case participant metadata |
| Workflow advances without an assignee | Eligible role assignments; applicant/analyst exclusion rules |
| Step form missing | Decision element `2`, tenant ID, and valid `form_data` JSON Schema |
| "The document editor is unavailable" | `ONLYOFFICE_PUBLIC_URL` and both secrets; the Document Server's `/healthcheck`; the bound services |
| Editor frame is blank or refused | `OO_FRAME_ANCESTORS` on the Document Server must include this app's origin; the page's `Content-Security-Policy: frame-src` must include the Document Server |
| Editor opens but says the file cannot be downloaded | The Document Server cannot reach `/api/onlyoffice/files/...` on the app's public URL: check `NEXT_PUBLIC_APP_BASE_URL` (or `ONLYOFFICE_APP_URL`) and any route service in front of the app |
| Edits never become revisions | The Document Server cannot reach `/api/onlyoffice/callback/...`, or the JWT secrets differ (callbacks answer 401) |
| "The document editor is still saving" on submit | A save was in flight; nothing was changed. Submit again |
| Browser connection warning | Runtime-injected Supabase values; clear cache and sign in again |
