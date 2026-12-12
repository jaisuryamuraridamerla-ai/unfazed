import { forwardRef } from 'react';

export const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100';

export const Field = forwardRef(function Field({ label, error, hint, as = 'input', className = '', children, ...props }, ref) {
  const Tag = as;
  return (
    <label className={`block ${className}`}>
      {label && <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>}
      <Tag ref={ref} className={inputClass} {...props}>
        {children}
      </Tag>
      {hint && !error && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  );
});

export function Alert({ kind = 'error', children }) {
  if (!children) return null;
  const map = { error: 'bg-red-50 text-red-700 border-red-200', success: 'bg-emerald-50 text-emerald-700 border-emerald-200', info: 'bg-sky-50 text-sky-700 border-sky-200' };
  return <div className={`rounded-lg border px-3 py-2 text-sm ${map[kind]}`}>{children}</div>;
}

export function Card({ title, action, children, className = '' }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between">
          {title && <h3 className="font-semibold text-slate-800">{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Badge({ children, tone = 'slate' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    green: 'bg-emerald-100 text-emerald-700',
    amber: 'bg-amber-100 text-amber-700',
    red: 'bg-red-100 text-red-700',
    teal: 'bg-teal-100 text-teal-700',
  };
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}
