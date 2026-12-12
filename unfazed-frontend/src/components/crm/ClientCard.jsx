import { Badge } from '../common/Field.jsx';

// Compact summary used at the top of the client profile page
export default function ClientCard({ client }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold">{client.name}</h1>
        <p className="text-sm text-slate-600">{client.email}{client.phone ? ` · ${client.phone}` : ''} · {client.timezone}</p>
      </div>
      <div className="flex gap-2">
        <Badge tone={client.status === 'active' ? 'green' : 'amber'}>{client.status}</Badge>
        <Badge tone={client.intakeComplete ? 'green' : 'amber'}>{client.intakeComplete ? 'Intake done' : 'Intake pending'}</Badge>
        <Badge tone={client.hasConsented ? 'green' : 'amber'}>{client.hasConsented ? 'Consent signed' : 'Consent pending'}</Badge>
      </div>
    </div>
  );
}
