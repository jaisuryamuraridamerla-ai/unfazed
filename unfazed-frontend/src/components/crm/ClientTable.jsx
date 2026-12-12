import { Link } from 'react-router-dom';
import { Badge } from '../common/Field.jsx';

const tone = { active: 'green', lead: 'teal', paused: 'amber', discharged: 'slate' };

function Th({ id, label, sort, order, onSort }) {
  const active = sort === id;
  return (
    <th className="cursor-pointer px-4 py-2 text-left font-medium" onClick={() => onSort(id)}>
      {label} {active ? (order === 'asc' ? '▲' : '▼') : ''}
    </th>
  );
}

export default function ClientTable({ clients, sort, order, onSort }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-slate-600">
          <tr>
            <Th id="name" label="Name" {...{ sort, order, onSort }} />
            <Th id="lastSession" label="Last session" {...{ sort, order, onSort }} />
            <Th id="status" label="Status" {...{ sort, order, onSort }} />
            <th className="px-4 py-2 text-left font-medium">Tags</th>
            <th className="px-4 py-2 text-left font-medium">Onboarding</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {clients.map((c) => (
            <tr key={c._id} className="hover:bg-slate-50">
              <td className="px-4 py-3">
                <Link to={`/dashboard/clients/${c._id}`} className="font-medium text-teal-700 hover:underline">{c.name}</Link>
                <div className="text-xs text-slate-500">{c.email}</div>
              </td>
              <td className="px-4 py-3">{c.lastSessionAt ? new Date(c.lastSessionAt).toLocaleDateString() : '—'}</td>
              <td className="px-4 py-3"><Badge tone={tone[c.status]}>{c.status}</Badge></td>
              <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{c.tags.map((t) => <Badge key={t}>{t}</Badge>)}</div></td>
              <td className="px-4 py-3 text-xs">
                <span className={c.intakeComplete ? 'text-emerald-600' : 'text-amber-600'}>{c.intakeComplete ? '✓ Intake' : '○ Intake'}</span>{' '}
                <span className={c.hasConsented ? 'text-emerald-600' : 'text-amber-600'}>{c.hasConsented ? '✓ Consent' : '○ Consent'}</span>
              </td>
            </tr>
          ))}
          {!clients.length && <tr><td colSpan="5" className="px-4 py-8 text-center text-slate-500">No clients found.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
