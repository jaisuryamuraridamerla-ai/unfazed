import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../../api/axiosInstance.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Navbar from '../../components/common/Navbar.jsx';
import Loader from '../../components/common/Loader.jsx';
import { Alert, Card } from '../../components/common/Field.jsx';
import CheckoutForm from '../../components/payments/CheckoutForm.jsx';
import { inr } from '../../utils/format.js';

// /:slug/pay/session/:sessionId   or   /:slug/pay/package/:packageId
export default function Payment() {
  const { slug, kind, id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const req = kind === 'package' ? api.post('/payments/package/order', { packageId: id }) : api.post(`/payments/session/${id}/order`);
    req.then((r) => setOrder(r.data)).catch((e) => setError(errMsg(e)));
  }, [kind, id]);

  return (
    <div>
      <Navbar brandTo={`/${slug}`} brand="← Back" slug={slug} />
      <div className="mx-auto mt-10 max-w-md px-4">
        <Card title="Complete your payment">
          {error && <Alert>{error}</Alert>}
          {!order && !error && <Loader label="Preparing checkout…" />}
          {order && (
            <div className="space-y-4">
              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-sm text-slate-600">{order.description}</p>
                <p className="mt-1 text-2xl font-bold">{inr(order.amount)}</p>
              </div>
              {kind === 'session' && <p className="text-xs text-slate-500">Your slot is held for a few minutes. Pay now to confirm it.</p>}
              <CheckoutForm order={order} client={user} onSuccess={() => navigate(`/${slug}/portal`, { state: { paid: true } })} />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
