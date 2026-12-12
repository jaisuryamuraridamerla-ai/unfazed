import { useState } from 'react';
import api, { errMsg } from '../../api/axiosInstance.js';

// Downloads the GST invoice PDF (needs the auth header, so we fetch it as a blob)
export default function InvoiceView({ payment, label = 'Invoice PDF' }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const download = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.get(`/payments/${payment._id}/invoice`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${payment.invoice_number || 'invoice'}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e.response && e.response.data instanceof Blob ? 'Invoice unavailable' : errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <span>
      <button onClick={download} disabled={busy} className="text-sm text-teal-700 hover:underline disabled:opacity-50">
        {busy ? 'Preparing…' : label}
      </button>
      {error && <span className="ml-2 text-xs text-red-600">{error}</span>}
    </span>
  );
}
