import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-white text-[#1E1147]">
      {/* Hero Section */}
      <section className="hero-bg pb-20 pt-6 sm:pb-28 sm:pt-8">
        <div className="hero-dots absolute inset-0 opacity-70" aria-hidden="true" />
        <div className="hero-rays absolute inset-0" aria-hidden="true" />

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
          {/* Floating white rounded navbar */}
          <nav
            aria-label="Primary"
            className="mx-auto flex max-w-4xl items-center justify-between rounded-2xl border border-[#E5DCFA] bg-white/95 px-4 py-2.5 shadow-soft backdrop-blur sm:px-6"
          >
            <Link to="/" className="flex items-center gap-2.5 font-extrabold tracking-tight text-[#1E1147]">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#6D3FE8] text-white">
                <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <path d="M5 10.5l3.2 3.2L15 6.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span className="text-lg">DevProof</span>
            </Link>

            <div className="flex items-center gap-2 sm:gap-3">
              {user ? (
                <Link to="/dashboard" className="btn-primary rounded-xl px-4 py-2 text-sm font-semibold">
                  Open Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="rounded-xl px-3.5 py-2 text-sm font-semibold text-[#1E1147] hover:bg-[#F4F0FF]"
                  >
                    Log in
                  </Link>
                  <Link to="/login" className="btn-primary rounded-xl px-4 py-2 text-sm font-semibold">
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </nav>

          {/* Centered Headline */}
          <div className="mx-auto mt-14 max-w-3xl text-center sm:mt-20">
            <h1 className="text-4xl font-extrabold tracking-[-0.03em] text-[#1E1147] sm:text-6xl sm:leading-[1.08]">
              Don&apos;t just ship AI code. Prove it.
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-base font-medium text-[#1E1147]/75 sm:text-lg">
              Upload AI-generated files for instant syntax and risk checks, review any findings, and confirm before shipping. Tests are optional.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link to={user ? '/dashboard' : '/login'} className="btn-primary rounded-xl px-6 py-3 text-sm font-semibold">
                {user ? 'Go to Dashboard' : 'Start Verifying'}
              </Link>
              <a
                href="#how-it-works"
                className="rounded-xl border border-[#E5DCFA] bg-white px-6 py-3 text-sm font-semibold text-[#1E1147] shadow-sm hover:bg-[#F4F0FF]"
              >
                See How It Works
              </a>
            </div>
          </div>

          {/* Slightly tilted HTML preview */}
          <div className="mx-auto mt-14 max-w-4xl sm:mt-16">
            <div className="mb-2 flex justify-end">
              <span className="rounded-full border border-[#E5DCFA] bg-white/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#6D3FE8]">
                Sample Data Preview
              </span>
            </div>

            <div className="rounded-2xl border border-[#E5DCFA] bg-white p-4 shadow-soft sm:p-6 md:[transform:perspective(1200px)_rotateX(3deg)_rotateY(-1.5deg)]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DCFA] pb-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-base font-extrabold text-[#1E1147]">auth-service</span>
                    <span className="rounded-md bg-[#F4F0FF] px-2 py-0.5 text-xs font-semibold text-[#6D3FE8]">
                      Cursor
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#1E1147]/70">Verify JWT middleware and reject expired tokens</p>
                </div>
                <StatusBadge status="Verified" />
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
                <div className="rounded-xl border border-[#E5DCFA] bg-[#FBF9FF] p-3.5 md:col-span-7">
                  <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-[#1E1147]">
{`function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token' });
  }
  req.user = jwt.verify(header.slice(7), JWT_SECRET);
  next();
}`}
                  </pre>
                </div>

                <div className="space-y-2.5 md:col-span-5">
                  <div className="rounded-xl border border-[#E5DCFA] bg-[#FBF9FF] p-3">
                    <div className="text-xs font-bold text-[#1E1147]">Test Cases (3/3 passing)</div>
                    <ul className="mt-1.5 space-y-1 text-xs text-[#1E1147]/75">
                      <li>• Missing header → 401</li>
                      <li>• Expired token → 401</li>
                      <li>• Valid token → next()</li>
                    </ul>
                  </div>
                  <div className="rounded-xl border border-[#E5DCFA] bg-[#F4F0FF] p-3">
                    <div className="text-xs font-bold text-[#6D3FE8]">Checklist (4/4 complete)</div>
                    <p className="mt-1 text-xs text-[#1E1147]/75">
                      Input validation, auth, no exposed secrets, error handling.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three Cards: Record, Test, Verify */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Upload',
              desc: 'Drop up to 20 AI-generated JS/TS files or paste a snippet to create entries in seconds.'
            },
            {
              step: '02',
              title: 'Automatic Checks',
              desc: 'Every entry is parsed for syntax errors and scanned for secrets, unsafe eval/HTML, and missing error handling.'
            },
            {
              step: '03',
              title: 'Review & Confirm',
              desc: 'Review findings, add notes where needed, optionally attach test results, and confirm to mark Verified.'
            }
          ].map((card) => (
            <div key={card.title} className="rounded-2xl border border-[#E5DCFA] bg-white p-6 shadow-card">
              <span className="inline-flex rounded-lg bg-[#F4F0FF] px-2.5 py-1 font-mono text-xs font-bold text-[#6D3FE8]">
                {card.step}
              </span>
              <h2 className="mt-4 text-xl font-extrabold tracking-tight text-[#1E1147]">{card.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#1E1147]/75">{card.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
