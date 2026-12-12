import { NavLink, Outlet, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { EntitlementProvider, useEntitlement } from '../../hooks/useEntitlement.js';

const links = [
  ['/dashboard', 'Overview', true],
  ['/dashboard/clients', 'Clients'],
  ['/dashboard/schedule', 'Schedule'],
  ['/dashboard/notes', 'Notes'],
  ['/dashboard/messages', 'Messages'],
  ['/dashboard/payments', 'Payments'],
  ['/dashboard/analytics', 'Analytics'],
  ['/dashboard/leads', 'Leads'],
  ['/dashboard/plan', 'Plan'],
  ['/dashboard/profile', 'My profile'],
];

function Shell() {
  const { user, logout } = useAuth();
  const { summary } = useEntitlement();
  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b border-slate-200 bg-white md:min-h-screen md:w-60 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between p-4 md:block">
          <Link to="/dashboard" className="text-xl font-bold text-teal-700">Unfazed</Link>
          {summary && <p className="mt-1 text-xs text-slate-500">{summary.tier.displayName} plan</p>}
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2 md:block md:space-y-1 md:overflow-visible">
          {links.map(([to, label, end]) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `block whitespace-nowrap rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-teal-50 font-medium text-teal-700' : 'text-slate-600 hover:bg-slate-100'}`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden p-4 text-xs text-slate-500 md:block">
          <p className="truncate font-medium text-slate-700">{user && user.name}</p>
          {user && <Link className="text-teal-700 hover:underline" to={`/${user.slug}`} target="_blank">View my public page ↗</Link>}
          <button onClick={logout} className="mt-2 block text-slate-500 hover:text-red-600">Log out</button>
        </div>
      </aside>
      <main className="flex-1 p-4 md:p-8">
        <div className="mx-auto max-w-6xl"><Outlet /></div>
      </main>
    </div>
  );
}

export default function DashboardLayout() {
  return (
    <EntitlementProvider>
      <Shell />
    </EntitlementProvider>
  );
}
