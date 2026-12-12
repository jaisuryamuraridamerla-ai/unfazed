import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

// Public-page navbar. `brand` lets a therapist's branded pages show their name.
export default function Navbar({ brand = 'Unfazed', brandTo = '/', slug }) {
  const { role, user, logout } = useAuth();
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link to={brandTo} className="text-lg font-bold text-teal-700">{brand}</Link>
        <nav className="flex items-center gap-4 text-sm">
          {role === 'therapist' && <Link className="text-slate-600 hover:text-teal-700" to="/dashboard">Dashboard</Link>}
          {role === 'client' && slug && <Link className="text-slate-600 hover:text-teal-700" to={`/${slug}/portal`}>My portal</Link>}
          {user ? (
            <button onClick={logout} className="text-slate-500 hover:text-red-600">Log out</button>
          ) : slug ? (
            <Link className="text-slate-600 hover:text-teal-700" to={`/${slug}/login`}>Client login</Link>
          ) : (
            <>
              <Link className="text-slate-600 hover:text-teal-700" to="/login">Log in</Link>
              <Link className="rounded-lg bg-teal-600 px-3 py-1.5 text-white hover:bg-teal-700" to="/register">Get started</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
