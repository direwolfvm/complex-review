import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import PublicHeader from '@/components/layout/PublicHeader';
import LogoTile from '@/components/layout/LogoTile';

export default async function LandingPage() {
  let user = null;

  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch {
    // Supabase not configured, continue as unauthenticated
  }

  return (
    <div className="min-h-screen bg-gray-2">
      <PublicHeader user={user} />

      {/* Hero Section */}
      <section id="main-content" tabIndex={-1} className="bg-primary text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left side - Value proposition */}
            <div>
              <h1 className="text-4xl/tight lg:text-5xl font-bold">
                Streamline environmental reviews
              </h1>
              <p className="mt-6 text-xl text-primary-light">
                Review Works simplifies the environmental review process with guided workflows,
                role-based collaboration, and efficient approval tracking.
              </p>
              <div className="mt-8 space-y-4">
                <div className="flex items-center">
                  <svg aria-hidden="true" className="w-6 h-6 text-primary-light mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-lg">5-step guided workflow</span>
                </div>
                <div className="flex items-center">
                  <svg aria-hidden="true" className="w-6 h-6 text-primary-light mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-lg">Role-based access control</span>
                </div>
                <div className="flex items-center">
                  <svg aria-hidden="true" className="w-6 h-6 text-primary-light mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-lg">Real-time collaboration between roles</span>
                </div>
                <div className="flex items-center">
                  <svg aria-hidden="true" className="w-6 h-6 text-primary-light mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-lg">Complete audit trail</span>
                </div>
              </div>
            </div>

            {/* Right side - Login card */}
            <div className="bg-white rounded-xl shadow-raised p-8 text-ink">
              {user ? (
                <>
                  <h2 className="text-2xl font-bold text-ink">Welcome back!</h2>
                  <p className="mt-2 text-base-dark">
                    You&apos;re signed in as <strong>{user.email}</strong>
                  </p>
                  <Link
                    href="/dashboard"
                    className="mt-6 block w-full text-center px-6 py-3 bg-primary text-white font-semibold rounded-lg hover:bg-primary-dark transition-colors"
                  >
                    Go to Dashboard
                  </Link>
                </>
              ) : (
                <>
                  <h2 className="text-2xl font-bold text-ink">Get started</h2>
                  <p className="mt-2 text-base-dark">
                    Sign in to submit environmental reviews, analyze cases, or approve applications.
                  </p>
                  <Link
                    href="/login"
                    className="mt-6 block w-full text-center px-6 py-3 bg-primary text-white font-semibold rounded-lg hover:bg-primary-dark transition-colors"
                  >
                    Sign In
                  </Link>
                  <p className="mt-4 text-sm text-base-dark text-center">
                    New to Review Works? Contact your administrator for an account.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Info Panels Section */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-8">
            {/* About Panel */}
            <div className="bg-gray-2 rounded-xl p-8 border border-base-lighter">
              <div className="w-12 h-12 bg-primary-lighter rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-ink">About Review Works</h3>
              <p className="mt-2 text-base-dark">
                Learn how Review Works modernizes environmental review management with role-based workflows,
                document collaboration, and transparent approval processes.
              </p>
              <Link
                href="/about"
                className="mt-4 inline-flex items-center text-primary font-medium hover:text-primary-dark"
              >
                Learn More
                <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </div>

            {/* Developer Resources Panel */}
            <div className="bg-gray-2 rounded-xl p-8 border border-base-lighter">
              <div className="w-12 h-12 bg-primary-lighter rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-ink">Developer resources</h3>
              <p className="mt-2 text-base-dark">
                Integrate your systems with Review Works using our REST API.
                Create cases, manage workflows, and track events programmatically.
              </p>
              <Link
                href="/developers"
                className="mt-4 inline-flex items-center text-primary font-medium hover:text-primary-dark"
              >
                View API Docs
                <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-16 bg-gray-2">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-center text-ink mb-12">How it works</h2>
          <div className="grid md:grid-cols-5 gap-6">
            {[
              { step: 1, title: 'Authenticate', desc: 'Sign in to access the system based on your role.' },
              { step: 2, title: 'Project Info', desc: 'Applicant provides project details and requirements.' },
              { step: 3, title: 'Draft Document', desc: 'Applicant prepares the initial analysis document.' },
              { step: 4, title: 'Analyst Review', desc: 'Analyst reviews and creates environmental analysis.' },
              { step: 5, title: 'Approval', desc: 'Approver reviews and makes the final decision.' },
            ].map(({ step, title, desc }) => (
              <div key={step} className="text-center">
                <div className="w-12 h-12 bg-primary text-white rounded-full flex items-center justify-center text-xl font-bold mx-auto">
                  {step}
                </div>
                <h4 className="mt-4 font-semibold text-ink">{title}</h4>
                <p className="mt-2 text-sm text-base-dark">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Roles Section */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-center text-ink mb-4">Role-based workflow</h2>
          <p className="text-center text-base-dark mb-12 max-w-2xl mx-auto">
            Review Works assigns tasks to users based on their role, ensuring the right people
            handle each step of the review process.
          </p>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-primary-lighter rounded-xl p-6 border border-primary-light">
              <div className="w-10 h-10 bg-primary text-white rounded-lg flex items-center justify-center font-bold mb-4">
                A
              </div>
              <h3 className="text-lg font-bold text-ink">Applicant</h3>
              <p className="mt-2 text-base-dark text-sm">
                Creates cases, provides project information, and drafts the initial analysis document.
                Handles Steps 1-3 of the workflow.
              </p>
            </div>
            <div className="bg-primary-lighter rounded-xl p-6 border border-primary-light">
              <div className="w-10 h-10 bg-primary text-white rounded-lg flex items-center justify-center font-bold mb-4">
                R
              </div>
              <h3 className="text-lg font-bold text-ink">Analyst</h3>
              <p className="mt-2 text-base-dark text-sm">
                Reviews the applicant&apos;s submission and produces the environmental analysis document.
                Handles Step 4 of the workflow.
              </p>
            </div>
            <div className="bg-primary-lighter rounded-xl p-6 border border-primary-light">
              <div className="w-10 h-10 bg-primary text-white rounded-lg flex items-center justify-center font-bold mb-4">
                P
              </div>
              <h3 className="text-lg font-bold text-ink">Approver</h3>
              <p className="mt-2 text-base-dark text-sm">
                Reviews the completed analysis and makes the final approval decision.
                Can approve or request revisions. Handles Step 5.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-primary-dark text-white py-8">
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
