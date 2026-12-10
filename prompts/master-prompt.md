# Master prompt: Review Works

This document is a prompt for a coding agent. Give it to any capable coding
agent, together with an empty repository, to build Review Works. It does not depend
on any particular agent, model, or vendor, and it refers only to public
resources.

## 1. How to use this prompt

1. Create an empty git repository and open it with your coding agent.
2. Give the agent this whole document as its instructions.
3. Work through the build phases in section 6 in order. Each phase ends with
   acceptance checks; ask the agent to show that they pass before moving on.
4. Decide up front which optional services in section 7 you have. Tell the
   agent to skip the rest.
5. Review the result yourself. Access control, accessibility, and any
   production deployment need human review; an agent's report is not sign-off.

Instructions to the agent:

- Read the public references in section 3 before writing code.
- If a referenced resource or service is unavailable to you, do not stop.
  Follow the fallback written next to it, record the gap in the README, and
  continue. Every optional service must be off by default and the application
  must work without it.
- **Do not create seed data.** Do not write sample records, demonstration
  content, default accounts, or reference lists into migrations, seed files,
  or scripts. The application starts empty; the user populates it. Tests
  create and remove their own synthetic records.
- Never commit credentials. Commit an example environment file with variable
  names and empty values only.
- Record significant decisions as short architecture decision records in
  `docs/decisions/`.

## 2. What you are building

A tenant-aware case and task management application for a five-step
environmental review, built around collaborative documents.

| Step | Activity | Role | Result |
| --- | --- | --- | --- |
| 1 | Authenticate | System, applicant | A session and an authentication record on the case |
| 2 | Enter project information | Applicant | Project fields and a decision payload |
| 3 | Draft the applicant document | Applicant | A submitted draft document |
| 4 | Prepare the environmental analysis | Analyst | A submitted analysis document |
| 5 | Approve or request changes | Approver | A completed case, or a new step 4 revision task |

The application assigns the analyst and approver from role assignments in the
tenant. The applicant cannot review their own work, and the analyst cannot
approve their own analysis. Approval completes the process and the project. A
change request stores the approver's feedback, notifies the analyst, and
returns the case to step 4.

Also: public home, about, and developer pages; a dashboard of active tasks,
recent cases, role badges, and notifications; a case list; a case detail page
with documents and a timeline.

Documents in steps 3 and 4 are word-processing files edited together in the
browser. Every save is kept as an immutable, checksummed revision, and
submission freezes the exact revision that was submitted.

## 3. Public references

| Resource | Where | Used for |
| --- | --- | --- |
| NEPA and Permitting Data and Technology Standard, version 1.2 | <https://github.com/GSA-TTS/pic-standards>, tag `v1.2.0`; `src/database/schema-v1.2.0.sql`, `src/jsonschema/`, `src/openapi/` | Entity names and fields |
| The same standard, version 1.3 (release candidate) | same repository, tag `v1.3.0-rc.1`; `docs/data-standard-v1.3.md`, `src/database/schema-v1.3.0.sql`, annexes under `src/data-standards-annex/` | Entity definitions, implementation guide, annexes |
| U.S. Web Design System (USWDS) | <https://designsystem.digital.gov> | Components, markup, accessibility guidance |
| react-jsonschema-form (RJSF) | <https://rjsf-team.github.io/react-jsonschema-form/> | The step 2 form |
| ONLYOFFICE Docs and its integration API | <https://github.com/ONLYOFFICE/DocumentServer>, <https://api.onlyoffice.com> | Collaborative editing: signed editor configuration, save callbacks, conversion |
| Cloud Foundry documentation | <https://docs.cloudfoundry.org> | Deployment planning (section 9) |
| The Twelve-Factor App | <https://12factor.net> | Configuration and deployment shape |

Fallbacks: if you cannot reach the standards repository, ask the user for the
schema file. If you have no document server, see section 7.

## 4. Architecture and stack

| Layer | Stack | Property to keep |
| --- | --- | --- |
| Web application | Next.js (App Router), React, TypeScript | Server-rendered pages; server route handlers for every write |
| Identity and data | An identity service and PostgreSQL with row-level security (the stack uses Supabase) | |
| Forms | RJSF with a schema validator | The step 2 form is stored configuration |
| Documents | A separate document server; revisions in S3-compatible object storage | The application is the system of record |
| Tests | Unit tests for workflow rules and document logic | |

Design decisions:

1. **One tenant per deployed instance.** Each deployment is configured with a
   tenant. Protected pages require an active membership in it, every runtime
   record carries the tenant identifier, and row-level security enforces the
   same boundary in the database. Filtering in application code is not a
   substitute.
2. **All writes go through server routes.** A route validates the caller's
   session, membership, and role for the step, then writes with a server-only
   credential. The browser holds only a public client key.
3. **Workflow is configuration resolved by reference.** The process model and
   its five steps are rows; each step names its responsible role. Resolve the
   model, steps, and roles by stable reference names, never by fixed numeric
   identifiers. Role lookups are always filtered by tenant.
4. **Separation of duties is enforced on the server.** Assignment excludes the
   applicant from analyst and approver, and the analyst from approver.
5. **The application owns the document.** The document server holds only a
   working copy. The application issues a signed editor configuration that
   fixes what the person may do (edit or view), hands the server signed links
   to fetch a revision and to call back, verifies each callback, and stores
   each save as a new immutable revision with its hash. Two secrets are
   involved and never mixed: one shared with the document server, and one of
   the application's own for the links it issues.
6. **Submission freezes a revision.** Submitting step 3 or 4 forces a save and
   records the exact revision number and hash on the step's payload.

## 5. Data

Use the standard's `project`, `process_model`, `decision_element`,
`process_instance`, `process_decision_payload`, `case_event`, `document`, and
`user_role`. Add `tenant`, `user_tenant_membership` (user, tenant, active),
`user_assignments` (user, tenant, role), and an immutable document revision
record (document, sequence, hash, size, how it was saved, storage path).

- Tasks and notifications are case events with a status, an assigned user or
  role, and completion or revision metadata.
- Each step submission and each approval decision is a payload that is written
  once and not edited.
- Participant assignments (applicant, analyst, approver) are columns or a
  dedicated table, not values inside a JSON field.
- Revision bytes are written once and never overwritten; updates to revision
  records are refused by the database.

Provide a documented setup action that creates, for a tenant the user names,
the structural records the workflow needs: the process model, five steps, and
three roles. The step 2 form schema is supplied by the user. No cases, users,
or documents are shipped.

## 6. Build phases

### Phase 1: Foundation

Scaffold, quality gates, schema and policies, page shell with the government
banner and a demonstration notice, public pages, health endpoint, runtime
configuration from the server environment.

### Phase 2: Identity, tenancy, and setup

Sign-in (section 8), membership check in protected layouts, the setup action,
role assignment screens for a tenant administrator, and a "not enrolled" page
for signed-in users with no membership.

Acceptance: database tests show a member of one tenant cannot read or write
another tenant's rows.

### Phase 3: Cases and the workflow

Create a case (project, process instance, first task, step 1 payload). Step 2
form. Task creation and handoff for each step, with assignment and separation
of duties. Approval and change-request loop. Dashboard, case list limited to
cases the user participates in, case detail with timeline. Notifications.

Acceptance: unit tests for every transition; an end-to-end test with three
users completes a case including one change request; an applicant cannot open
steps 4 or 5.

### Phase 4: Documents

Revision store and document service; editor configuration route; signed file
and callback routes excluded from session middleware and protected by
signature instead; download of the current revision verified against its
hash; freeze on submit; view-only access after submission and for
non-participants who may read the case.

Without a document server configured, the document steps say the editor is
unavailable and offer the fallback in section 7.

Acceptance: tests cover callback signature failure, a forged link, a save
after submission, and hash mismatch on download.

### Phase 5: Integration interface and hardening

Document how another system creates a case and reads its status and events
using the standard's entities, resolving the process model by name. Add
security headers, input limits, rate limits, dependency audit, license check,
software bill of materials, secret scan, static analysis, and accessibility
checks.

## 7. External services

| Service | Needed for | Status | If you do not have it |
| --- | --- | --- | --- |
| Identity service and PostgreSQL | Everything | Required, self-hostable open-source options exist | None |
| S3-compatible object storage | Document revisions | Required for documents; a local directory is acceptable in development only | Use the local directory in development |
| Document server | In-browser editing | Optional, open-source, you host it | Download the current revision, edit offline, upload a new revision; everything else is unchanged |

## 8. Sign-in

- Use an identity service or a maintained library rather than writing password
  or session handling yourself. Support OpenID Connect with a provider the
  user configures, and local accounts where the application needs them.
- Cookies are `HttpOnly`, `Secure`, `SameSite=Lax`, and host-prefixed. There is
  no default secret; refuse to start if one is missing.
- Link single sign-on identities by the provider's stable subject identifier,
  never automatically by email address.
- Redirects after sign-in go only to same-site paths.
- If the user wants one-click demonstration accounts, put them behind an
  explicit setting that is off by default. The accounts and their credentials
  are the user's to create.
- A single sign-on user with no membership may be enrolled automatically at
  the applicant role only if the tenant has that setting on and the identity
  has a verified email in a configured list of domain suffixes. The check runs
  in the database and never changes an existing membership.

## 9. Deployment planning

Plan for a Cloud Foundry based platform as a service, such as cloud.gov. This
section describes what to prepare. It deliberately contains no organization,
space, application name, route, or credential; supply your own.

- **Process.** One stateless web process on a platform-maintained Node.js
  buildpack.
- **Backing services.** Object storage from the platform's marketplace, bound
  to the application. Identity and database as further applications on the
  platform or an external managed service. The document server is a separate
  application; its shared secret reaches this application through a service
  binding, and it must be configured to allow framing from this application's
  origin and to reach this application's callback address.
- **Configuration.** All settings and credentials are environment variables
  set on the platform, or service bindings. The manifest lists no secret
  values and is written so that a push does not erase variables set on the
  platform. Fail at start-up when a required server credential is missing.
- **Network.** Platforms of this kind often restrict outbound traffic. Plan an
  egress proxy and allow-list for each external service you enabled, and make
  outbound requests honor the proxy variables.
- **Health and rollout.** An HTTP health check on the health endpoint, a
  rolling push, and a documented rollback to the previous build.
- **Deploy script.** Dry run by default, acting only with an explicit flag. It
  confirms the target it is logged in to, builds, pushes, sets configuration,
  binds services, and checks health.
- **Before production.** A risk assessment, the security authorization your
  organization requires, an accessibility review against Section 508, and
  backup and recovery for any stored data. A demonstration deployment should
  say plainly on every page that it is a demonstration.

Write a "Deploy" section in the README that names your own target, the
command, and the health URL.

## 10. Done checklist

- [ ] After setup on an empty database, three users complete a case including
      one change request.
- [ ] No model, step, or role is identified by a fixed number, and every role
      lookup is tenant-filtered.
- [ ] Every document save is an immutable hashed revision, and the submitted
      revision is recorded.
- [ ] The application works, with offline editing, when no document server is
      configured.
- [ ] The repository contains no seed data, default accounts, or credentials.
- [ ] Automated accessibility checks pass and a person has reviewed keyboard
      and screen reader behavior.
