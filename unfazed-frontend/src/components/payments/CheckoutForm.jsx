import { useState } from 'react';
import api, { errMsg } from '../../api/axiosInstance.js';
import Button from '../common/Button.jsx';
import { Alert } from '../common/Field.jsx';
import { inr } from '../../utils/format.js';

function loadRazorpay() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = resolve;
    s.onerror = () => reject(new Error('Could not load Razorpay checkout'));
    document.body.appendChild(s);
  });
}

// order = response of the backend's "create order" endpoints
export default function CheckoutForm({ order, client, onSuccess }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const payMock = async () => {
    setBusy(true);
    setError('');
    try {
      await api.post('/payments/mock/confirm', { paymentId: order.paymentId });
      onSuccess();
    } catch (e) {
      setError(errMsg(e));
      setBusy(false);
    }
  };

  const payRazorpay = async () => {
    setBusy(true);
    setError('');
    try {
      await loadRazorpay();
      const rzp = new window.Razorpay({
        key: order.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID,
        order_id: order.orderId,
        amount: Math.round(order.amount * 100),
        currency: order.currency,
        name: 'Unfazed',
        description: order.description,
        prefill: { name: client.name, email: client.email, contact: client.phone },
        theme: { color: '#0d9488' },
        // The browser callback is verified server-side; the webhook confirms independently.
        handler: async (resp) => {
          try {
            await api.post('/payments/verify', resp);
            onSuccess();
          } catch (e) {
            setError(errMsg(e));
            setBusy(false);
          }
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      rzp.on('payment.failed', (r) => {
        setError(r.error && r.error.description ? r.error.description : 'Payment failed');
        setBusy(false);
      });
      rzp.open();
    } catch (e) {
      setError(errMsg(e));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <Alert>{error}</Alert>
      {order.mock && <Alert kind="info">Demo mode: no real money moves (Razorpay keys are not configured on the server).</Alert>}
      <Button loading={busy} className="w-full" onClick={order.mock ? payMock : payRazorpay}>
        {order.mock ? `Pay ${inr(order.amount)} (demo)` : `Pay ${inr(order.amount)} securely`}
      </Button>
    </div>
  );
}
