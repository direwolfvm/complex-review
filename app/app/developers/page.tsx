'use client';

import Link from 'next/link';
import { useState } from 'react';
import PublicHeader from '@/components/layout/PublicHeader';
import LogoTile from '@/components/layout/LogoTile';

type TabId = 'overview' | 'auth' | 'project' | 'process' | 'tasks' | 'documents';

export default function DeveloperResourcesPage() {
  const [activeTab, setActiveTab] = useState<TabId>('overview');

  const tabs: { id: TabId; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'auth', label: 'Authentication' },
    { id: 'project', label: 'Projects' },
    { id: 'process', label: 'Process Instance' },
    { id: 'tasks', label: 'Tasks & Events' },
    { id: 'documents', label: 'Documents' },
  ];

  return (
    <div className="min-h-screen bg-gray-2">
      <PublicHeader user={null} />

      <div id="main-content" tabIndex={-1} className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Header */}
        <section className="text-center mb-8">
          <h1 className="text-4xl font-bold text-ink">Developer resources</h1>
          <p className="mt-4 text-xl text-base-dark max-w-2xl mx-auto">
            Integrate your systems with Review Works using our REST API. Create cases,
            manage workflows, and track events programmatically.
          </p>
        </section>

        {/* Tab Navigation */}
        <nav className="flex flex-wrap border-b border-base-lighter mb-8">
          {tabs.map((tab) => (
            <button type="button"
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-3 text-sm font-medium border-b-2 -mb-px transition-colors ${
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-base-dark hover:text-ink hover:border-base-light'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {/* Tab Content */}
        <div className="bg-white rounded-xl border border-base-lighter p-6">
          {activeTab === 'overview' && <OverviewTab />}
          {activeTab === 'auth' && <AuthTab />}
          {activeTab === 'project' && <ProjectTab />}
          {activeTab === 'process' && <ProcessTab />}
          {activeTab === 'tasks' && <TasksTab />}
          {activeTab === 'documents' && <DocumentsTab />}
        </div>

        {/* Footer CTA */}
        <section className="mt-8 text-center text-base-dark">
          <p>
            Need help integrating with Review Works?{' '}
            <Link href="/about" className="text-primary hover:text-primary-dark">
              Learn more about our platform
            </Link>{' '}
            or contact your administrator.
          </p>
        </section>
      </div>

      {/* Footer */}
      <footer className="bg-primary-dark text-white py-8 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="flex items-center space-x-2 mb-4 md:mb-0">
              <LogoTile />
              <span className="font-semibold text-white">Review Works</span>
            </div>
            <div className="flex space-x-6">
              <Link href="/about" className="text-white underline hover:text-primary-light">About</Link>
              <Link href="/developers" className="text-white underline hover:text-primary-light">Developers</Link>
              <Link href="/login" className="text-white underline hover:text-primary-light">Sign In</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

function OverviewTab() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-ink mb-4">API overview</h2>
        <p className="text-base-dark">
          The Review Works API allows external systems to create and manage environmental review
          cases programmatically. This is useful for integrating with existing workflows or
          automating case submissions.
        </p>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Base URL</h3>
        <p className="text-base-dark mb-2">All REST API endpoints follow this pattern:</p>
        <CodeBlock code="{SUPABASE_URL}/rest/v1/{table_name}" />
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Required headers</h3>
        <p className="text-base-dark mb-2">All API requests require these headers:</p>
        <CodeBlock
          code={`apikey: {SUPABASE_ANON_KEY}
Authorization: Bearer {ACCESS_TOKEN}
Content-Type: application/json
Prefer: return=representation`}
        />
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Tenant ID</h3>
        <p className="text-base-dark mb-2">
          Review Works shares its database with other permitting portals, so <strong>every row you
          create must carry a <code className="bg-base-lightest px-1 rounded-sm">tenant_id</code></strong>.
          Writes that omit it are rejected by row-level security. Resolve it once by slug and reuse
          it for the rest of the integration:
        </p>
        <CodeBlock
          language="bash"
          code={`curl -G "{SUPABASE_URL}/rest/v1/tenant" \\
  -H "apikey: {SUPABASE_ANON_KEY}" \\
  -H "Authorization: Bearer {ACCESS_TOKEN}" \\
  --data-urlencode "select=id" \\
  --data-urlencode "slug=eq.reviewworks"`}
        />
        <p className="text-base-dark mt-2">
          For the same reason, filter every read by{' '}
          <code className="bg-base-lightest px-1 rounded-sm">tenant_id</code> as well, and never assume a
          numeric ID from one table belongs to your tenant.
        </p>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Integration flow</h3>
        <p className="text-base-dark mb-2">To create an environmental review case programmatically:</p>
        <ol className="list-decimal list-inside space-y-2 text-base-dark">
          <li><strong>Authenticate</strong> - Sign in to get a user ID and access token</li>
          <li><strong>Resolve Tenant</strong> - Look up the tenant ID that every record must carry</li>
          <li><strong>Create Project</strong> - Create the project record with case data</li>
          <li><strong>Create Process Instance</strong> - Link a workflow to the project</li>
          <li><strong>Create Initial Task</strong> - Create the first task for the applicant</li>
          <li><strong>Create Documents</strong> - Create document records for document steps</li>
          <li><strong>Log Case Events</strong> - Record workflow milestones</li>
        </ol>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Decision elements (workflow steps)</h3>
        <p className="text-base-dark mb-2">
          The Review Works workflow has 5 decision elements. The IDs below identify the step within
          the workflow; they are not <code className="bg-base-lightest px-1 rounded-sm">decision_element</code> primary keys
          and should not be sent as such.
          Resolve rows in that table by <code className="bg-base-lightest px-1 rounded-sm">tenant_id</code>{' '}
          and title.
        </p>
        <div className="overflow-x-auto">
          <table className="usa-table usa-table--borderless min-w-full my-0">
            <thead className="bg-gray-2">
              <tr>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">ID</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Title</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Role</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-base-lighter">
              <tr><td className="px-4 py-3 text-sm">1</td><td className="px-4 py-3 text-sm">User ID</td><td className="px-4 py-3 text-sm">Applicant</td><td className="px-4 py-3 text-sm text-base-dark">Authentication data</td></tr>
              <tr><td className="px-4 py-3 text-sm">2</td><td className="px-4 py-3 text-sm">Project Information</td><td className="px-4 py-3 text-sm">Applicant</td><td className="px-4 py-3 text-sm text-base-dark">Project details form</td></tr>
              <tr><td className="px-4 py-3 text-sm">3</td><td className="px-4 py-3 text-sm">Analysis Document</td><td className="px-4 py-3 text-sm">Applicant</td><td className="px-4 py-3 text-sm text-base-dark">Draft document</td></tr>
              <tr><td className="px-4 py-3 text-sm">4</td><td className="px-4 py-3 text-sm">Environmental Review</td><td className="px-4 py-3 text-sm">Analyst</td><td className="px-4 py-3 text-sm text-base-dark">Analyst review document</td></tr>
              <tr><td className="px-4 py-3 text-sm">5</td><td className="px-4 py-3 text-sm">Approval</td><td className="px-4 py-3 text-sm">Approver</td><td className="px-4 py-3 text-sm text-base-dark">Final approval decision</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function AuthTab() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-ink mb-4">Authentication</h2>
        <p className="text-base-dark">
          Review Works uses Supabase authentication. Sign in to get the user ID and access
          token required for API calls.
        </p>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Sign-in request</h3>
        <CodeBlock
          language="bash"
          code={`curl -X POST "{SUPABASE_URL}/auth/v1/token?grant_type=password" \\
  -H "apikey: {SUPABASE_ANON_KEY}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "email": "applicant@example.com",
    "password": "your-password"
  }'`}
        />
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Response</h3>
        <CodeBlock
          language="json"
          code={`{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "expires_in": 3600,
  "refresh_token": "abc123...",
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "applicant@example.com",
    "role": "authenticated"
  }
}`}
        />
      </div>

      <div className="usa-alert usa-alert--warning usa-alert--slim">
        <div className="usa-alert__body">
          <p className="usa-alert__text">
          <strong>Important:</strong> Save the <code className="bg-warning-lighter px-1 rounded-sm">access_token</code> and{' '}
          <code className="bg-warning-lighter px-1 rounded-sm">user.id</code> for subsequent API requests.
          The user must have the appropriate role assigned in <code className="bg-warning-lighter px-1 rounded-sm">user_assignments</code>.
        </p>
        </div>
      </div>
    </div>
  );
}

function ProjectTab() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-ink mb-4">Create project</h2>
        <p className="text-base-dark">
          Create the project record with case data. The <code className="bg-base-lightest px-1 rounded-sm">other</code> field
          stores workflow metadata including the applicant user ID.
        </p>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Request</h3>
        <CodeBlock
          language="bash"
          code={`curl -X POST "{SUPABASE_URL}/rest/v1/project" \\
  -H "apikey: {SUPABASE_ANON_KEY}" \\
  -H "Authorization: Bearer {ACCESS_TOKEN}" \\
  -H "Content-Type: application/json" \\
  -H "Prefer: return=representation" \\
  -d '{
    "tenant_id": "{TENANT_ID}",
    "title": "Highway 101 Environmental Review",
    "description": "Environmental impact assessment for highway expansion",
    "sector": "transportation",
    "lead_agency": "Department of Transportation",
    "type": "highway_expansion",
    "location_text": "Highway 101, San Francisco, CA",
    "current_status": "draft",
    "other": {
      "applicant_user_id": "{USER_ID}"
    }
  }'`}
        />
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Project fields</h3>
        <div className="overflow-x-auto">
          <table className="usa-table usa-table--borderless min-w-full my-0">
            <thead className="bg-gray-2">
              <tr>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Field</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Type</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Required</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-base-lighter">
              <tr><td className="px-4 py-3 text-sm font-mono">tenant_id</td><td className="px-4 py-3 text-sm">uuid</td><td className="px-4 py-3 text-sm">Yes</td><td className="px-4 py-3 text-sm text-base-dark">Your tenant ID; writes without it are rejected</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">title</td><td className="px-4 py-3 text-sm">text</td><td className="px-4 py-3 text-sm">Yes</td><td className="px-4 py-3 text-sm text-base-dark">Project name</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">description</td><td className="px-4 py-3 text-sm">text</td><td className="px-4 py-3 text-sm">No</td><td className="px-4 py-3 text-sm text-base-dark">Project summary</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">sector</td><td className="px-4 py-3 text-sm">text</td><td className="px-4 py-3 text-sm">No</td><td className="px-4 py-3 text-sm text-base-dark">Category (energy, transportation, etc.)</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">current_status</td><td className="px-4 py-3 text-sm">text</td><td className="px-4 py-3 text-sm">Yes</td><td className="px-4 py-3 text-sm text-base-dark">Must be &quot;draft&quot; for new cases</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">other</td><td className="px-4 py-3 text-sm">jsonb</td><td className="px-4 py-3 text-sm">Yes</td><td className="px-4 py-3 text-sm text-base-dark">Workflow metadata (see below)</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Project metadata schema</h3>
        <CodeBlock
          language="json"
          code={`{
  "applicant_user_id": "uuid (required) - Case creator",
  "analyst_user_id": "uuid (optional) - Assigned when step 4 starts",
  "approver_user_id": "uuid (optional) - Assigned when step 5 starts"
}`}
        />
      </div>
    </div>
  );
}

function ProcessTab() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-ink mb-4">Create process instance</h2>
        <p className="text-base-dark">
          Create the process instance to track workflow state. The <code className="bg-base-lightest px-1 rounded-sm">other</code> field
          stores the current step and workflow status.
        </p>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Resolve the process model first</h3>
        <p className="text-base-dark mb-2">
          Process model IDs come from a sequence shared by every tenant in the project, so an ID on
          its own is not stable. Look yours up by tenant and title rather than hardcoding a number.
        </p>
        <CodeBlock
          language="bash"
          code={`curl -G "{SUPABASE_URL}/rest/v1/process_model" \\
  -H "apikey: {SUPABASE_ANON_KEY}" \\
  -H "Authorization: Bearer {ACCESS_TOKEN}" \\
  --data-urlencode "select=id" \\
  --data-urlencode "tenant_id=eq.{TENANT_ID}" \\
  --data-urlencode "title=eq.Complex Environmental Review"`}
        />
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Request</h3>
        <CodeBlock
          language="bash"
          code={`curl -X POST "{SUPABASE_URL}/rest/v1/process_instance" \\
  -H "apikey: {SUPABASE_ANON_KEY}" \\
  -H "Authorization: Bearer {ACCESS_TOKEN}" \\
  -H "Content-Type: application/json" \\
  -H "Prefer: return=representation" \\
  -d '{
    "tenant_id": "{TENANT_ID}",
    "parent_project_id": {PROJECT_ID},
    "process_model": {PROCESS_MODEL_ID},
    "status": "underway",
    "stage": "Step 2: Project Information",
    "start_date": "2026-01-15",
    "other": {
      "current_step": 2,
      "workflow_status": "draft"
    }
  }'`}
        />
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Process instance fields</h3>
        <div className="overflow-x-auto">
          <table className="usa-table usa-table--borderless min-w-full my-0">
            <thead className="bg-gray-2">
              <tr>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Field</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Type</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Required</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-base-lighter">
              <tr><td className="px-4 py-3 text-sm font-mono">tenant_id</td><td className="px-4 py-3 text-sm">uuid</td><td className="px-4 py-3 text-sm">Yes</td><td className="px-4 py-3 text-sm text-base-dark">Your tenant ID; writes without it are rejected</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">parent_project_id</td><td className="px-4 py-3 text-sm">bigint</td><td className="px-4 py-3 text-sm">Yes</td><td className="px-4 py-3 text-sm text-base-dark">Project ID</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">process_model</td><td className="px-4 py-3 text-sm">bigint</td><td className="px-4 py-3 text-sm">Yes</td><td className="px-4 py-3 text-sm text-base-dark">Resolve by tenant_id + title; do not hardcode</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">status</td><td className="px-4 py-3 text-sm">text</td><td className="px-4 py-3 text-sm">Yes</td><td className="px-4 py-3 text-sm text-base-dark">&quot;underway&quot; for active processes</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">stage</td><td className="px-4 py-3 text-sm">text</td><td className="px-4 py-3 text-sm">No</td><td className="px-4 py-3 text-sm text-base-dark">Human-readable stage</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">other</td><td className="px-4 py-3 text-sm">jsonb</td><td className="px-4 py-3 text-sm">Yes</td><td className="px-4 py-3 text-sm text-base-dark">Workflow state metadata</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Process instance metadata schema</h3>
        <CodeBlock
          language="json"
          code={`{
  "current_step": 2,
  "workflow_status": "draft | in_progress | pending_approval | approved"
}`}
        />
      </div>
    </div>
  );
}

function TasksTab() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-ink mb-4">Tasks and case events</h2>
        <p className="text-base-dark">
          Tasks and events are stored in the <code className="bg-base-lightest px-1 rounded-sm">case_event</code> table.
          Tasks are assigned to users and drive the workflow. Events log milestones.
        </p>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Create task</h3>
        <CodeBlock
          language="bash"
          code={`curl -X POST "{SUPABASE_URL}/rest/v1/case_event" \\
  -H "apikey: {SUPABASE_ANON_KEY}" \\
  -H "Authorization: Bearer {ACCESS_TOKEN}" \\
  -H "Content-Type: application/json" \\
  -H "Prefer: return=representation" \\
  -d '{
    "tenant_id": "{TENANT_ID}",
    "parent_process_id": {PROCESS_INSTANCE_ID},
    "name": "Complete Project Information",
    "description": "Fill out the project information form",
    "type": "task",
    "tier": 2,
    "status": "pending",
    "assigned_entity": "{USER_ID}",
    "other": {
      "step_number": 2,
      "decision_element_id": 2,
      "assigned_user_id": "{USER_ID}",
      "assigned_role_id": 1,
      "task_type": "form"
    }
  }'`}
        />
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Task fields</h3>
        <div className="overflow-x-auto">
          <table className="usa-table usa-table--borderless min-w-full my-0">
            <thead className="bg-gray-2">
              <tr>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Field</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Type</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-base-lighter">
              <tr><td className="px-4 py-3 text-sm font-mono">tenant_id</td><td className="px-4 py-3 text-sm">uuid</td><td className="px-4 py-3 text-sm text-base-dark">Your tenant ID; writes without it are rejected</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">parent_process_id</td><td className="px-4 py-3 text-sm">bigint</td><td className="px-4 py-3 text-sm text-base-dark">Process instance ID</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">type</td><td className="px-4 py-3 text-sm">text</td><td className="px-4 py-3 text-sm text-base-dark">&quot;task&quot; or &quot;notification&quot;</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">tier</td><td className="px-4 py-3 text-sm">integer</td><td className="px-4 py-3 text-sm text-base-dark">Step number (2-5)</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">status</td><td className="px-4 py-3 text-sm">text</td><td className="px-4 py-3 text-sm text-base-dark">&quot;pending&quot;, &quot;in progress&quot;, &quot;completed&quot;</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">assigned_entity</td><td className="px-4 py-3 text-sm">text</td><td className="px-4 py-3 text-sm text-base-dark">User ID for task assignment</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Task metadata schema</h3>
        <CodeBlock
          language="json"
          code={`{
  "step_number": 2,
  "decision_element_id": 2,
  "assigned_user_id": "user-uuid",
  "assigned_role_id": 1,
  "task_type": "form | document | approval",
  "completed_by": "user-uuid (when completed)",
  "completed_at": "ISO timestamp (when completed)"
}`}
        />
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Task types by step</h3>
        <div className="overflow-x-auto">
          <table className="usa-table usa-table--borderless min-w-full my-0">
            <thead className="bg-gray-2">
              <tr>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Step</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Task Type</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-base-lighter">
              <tr><td className="px-4 py-3 text-sm">2</td><td className="px-4 py-3 text-sm font-mono">form</td><td className="px-4 py-3 text-sm">Applicant (1)</td></tr>
              <tr><td className="px-4 py-3 text-sm">3</td><td className="px-4 py-3 text-sm font-mono">document</td><td className="px-4 py-3 text-sm">Applicant (1)</td></tr>
              <tr><td className="px-4 py-3 text-sm">4</td><td className="px-4 py-3 text-sm font-mono">document</td><td className="px-4 py-3 text-sm">Analyst (2)</td></tr>
              <tr><td className="px-4 py-3 text-sm">5</td><td className="px-4 py-3 text-sm font-mono">approval</td><td className="px-4 py-3 text-sm">Approver (3)</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function DocumentsTab() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-ink mb-4">Documents</h2>
        <p className="text-base-dark">
          Documents are created for Steps 3 and 4. They are Word files that users edit together
          in the browser through ONLYOFFICE. The <code>markdown_content</code> shown below is starting
          content only: it becomes the first revision of the file and is then removed from the row.
        </p>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Create draft document (step 3)</h3>
        <CodeBlock
          language="bash"
          code={`curl -X POST "{SUPABASE_URL}/rest/v1/document" \\
  -H "apikey: {SUPABASE_ANON_KEY}" \\
  -H "Authorization: Bearer {ACCESS_TOKEN}" \\
  -H "Content-Type: application/json" \\
  -H "Prefer: return=representation" \\
  -d '{
    "tenant_id": "{TENANT_ID}",
    "parent_process_id": {PROCESS_INSTANCE_ID},
    "title": "Applicant Draft Document",
    "document_type": "draft",
    "status": "draft",
    "prepared_by": "{USER_ID}",
    "other": {
      "document_role": "draft",
      "created_by_user_id": "{USER_ID}",
      "markdown_content": "# Project Analysis\\n\\n## Summary\\n..."
    }
  }'`}
        />
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Create analysis document (step 4)</h3>
        <CodeBlock
          language="bash"
          code={`curl -X POST "{SUPABASE_URL}/rest/v1/document" \\
  -H "apikey: {SUPABASE_ANON_KEY}" \\
  -H "Authorization: Bearer {ACCESS_TOKEN}" \\
  -H "Content-Type: application/json" \\
  -H "Prefer: return=representation" \\
  -d '{
    "tenant_id": "{TENANT_ID}",
    "parent_process_id": {PROCESS_INSTANCE_ID},
    "title": "Environmental Analysis",
    "document_type": "analysis",
    "status": "draft",
    "prepared_by": "{ANALYST_USER_ID}",
    "related_document_id": {DRAFT_DOCUMENT_ID},
    "other": {
      "document_role": "analysis",
      "created_by_user_id": "{ANALYST_USER_ID}",
      "markdown_content": "# Environmental Review\\n\\n## Findings\\n..."
    }
  }'`}
        />
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Document fields</h3>
        <div className="overflow-x-auto">
          <table className="usa-table usa-table--borderless min-w-full my-0">
            <thead className="bg-gray-2">
              <tr>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Field</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Type</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-base-dark uppercase">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-base-lighter">
              <tr><td className="px-4 py-3 text-sm font-mono">tenant_id</td><td className="px-4 py-3 text-sm">uuid</td><td className="px-4 py-3 text-sm text-base-dark">Your tenant ID; writes without it are rejected</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">parent_process_id</td><td className="px-4 py-3 text-sm">bigint</td><td className="px-4 py-3 text-sm text-base-dark">Process instance ID</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">document_type</td><td className="px-4 py-3 text-sm">text</td><td className="px-4 py-3 text-sm text-base-dark">&quot;draft&quot; or &quot;analysis&quot;</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">status</td><td className="px-4 py-3 text-sm">text</td><td className="px-4 py-3 text-sm text-base-dark">&quot;draft&quot; or &quot;submitted&quot;</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">prepared_by</td><td className="px-4 py-3 text-sm">text</td><td className="px-4 py-3 text-sm text-base-dark">User ID who created it</td></tr>
              <tr><td className="px-4 py-3 text-sm font-mono">related_document_id</td><td className="px-4 py-3 text-sm">bigint</td><td className="px-4 py-3 text-sm text-base-dark">Link to draft (for analysis)</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink mb-2">Document metadata schema</h3>
        <CodeBlock
          language="json"
          code={`{
  "document_role": "draft | analysis",
  "created_by_user_id": "user-uuid",
  "markdown_content": "# Starting content; converted to revision 1, then removed",
  "onlyoffice": {
    "head_seq": 2,
    "head_sha256": "sha-256 of the current revision",
    "submitted": { "seq": 2, "sha256": "sha-256", "at": "ISO timestamp", "by": "user-uuid" }
  }
}`}
        />
      </div>
    </div>
  );
}

// Reusable code block component with copy functionality
function CodeBlock({ code, language = 'text' }: { code: string; language?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative bg-ink rounded-lg overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 bg-ink border-b border-base-dark">
        <span className="text-xs text-base">{language}</span>
        <button type="button"
          onClick={handleCopy}
          className="text-xs text-base hover:text-white transition-colors"
        >
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-sm text-white">
        <code>{code}</code>
      </pre>
    </div>
  );
}
