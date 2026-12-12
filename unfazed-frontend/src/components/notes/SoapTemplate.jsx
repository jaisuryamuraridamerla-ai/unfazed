import { Field } from '../common/Field.jsx';

const TEMPLATES = {
  SOAP: [['subjective', 'Subjective - what the client reports'], ['objective', 'Objective - what you observe'], ['assessment', 'Assessment'], ['plan', 'Plan']],
  DAP: [['data', 'Data'], ['assessment', 'Assessment'], ['plan', 'Plan']],
};

// Structured note fields for the SOAP / DAP formats
export default function SoapTemplate({ format, fields, onChange }) {
  return (
    <div className="space-y-3">
      {TEMPLATES[format].map(([key, label]) => (
        <Field key={key} label={label} as="textarea" rows={3} value={fields[key] || ''} onChange={(e) => onChange({ ...fields, [key]: e.target.value })} />
      ))}
    </div>
  );
}
