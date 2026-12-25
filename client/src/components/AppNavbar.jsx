import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function AppNavbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5DCFA] bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/dashboard" className="flex items-center gap-2.5 font-extrabold tracking-tight text-[#1E1147]">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#6D3FE8] text-white shadow-sm">
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M5 10.5l3.2 3.2L15 6.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="text-lg">DevProof</span>
        </Link>

        <div className="flex items-center gap-3">
          {user?.email && (
            <span className="hidden text-xs font-medium text-[#1E1147]/70 sm:inline">
              {user.email}
            </span>
          )}
          <Link
            to="/dashboard"
            className="rounded-lg px-3 py-1.5 text-sm font-semibold text-[#1E1147] hover:bg-[#F4F0FF]"
          >
            Dashboard
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-[#E5DCFA] bg-white px-3 py-1.5 text-sm font-semibold text-[#1E1147] hover:bg-[#F4F0FF]"
          >
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}
