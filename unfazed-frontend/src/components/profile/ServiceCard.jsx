import { inr } from '../../utils/format.js';

export default function ServiceCard({ service, onBook }) {
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h3 className="font-semibold">{service.title}</h3>
        <p className="mt-1 text-sm text-slate-600">{service.description}</p>
        <p className="mt-3 text-sm text-slate-500">{service.durationMin} min · {service.mode === 'in_person' ? 'In person' : 'Online'}</p>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <span className="text-lg font-bold">{service.price ? inr(service.price) : 'Free'}</span>
        <button onClick={() => onBook(service)} className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700">Book</button>
      </div>
    </div>
  );
}
