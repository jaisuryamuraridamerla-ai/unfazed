import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { inr } from '../../utils/format.js';

// Shown whenever the backend answers 403 UPGRADE_REQUIRED (or a locked control is clicked).
export default function UpgradeModal() {
  const [info, setInfo] = useState(null);
  const { role } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const on = (e) => setInfo(e.detail);
    window.addEventListener('upgrade-required', on);
    return () => window.removeEventListener('upgrade-required', on);
  }, []);

  if (!info) return null;
  const close = () => setInfo(null);

  // Clients cannot upgrade a therapist's plan - just explain.
  if (role !== 'therapist') {
    return (
      <Modal open onClose={close} title="Not available right now">
        <p className="text-sm text-slate-600">This feature isn't available with your therapist's current setup.</p>
        <Button className="mt-4" onClick={close}>OK</Button>
      </Modal>
    );
  }

  return (
    <Modal open onClose={close} title="Upgrade to unlock this">
      <div className="space-y-3 text-sm text-slate-700">
        <p>{info.message || 'This feature is not included in your current plan.'}</p>
        {info.limit != null && (
          <p className="rounded-lg bg-amber-50 p-3 text-amber-800">
            Your plan allows <b>{info.limit}</b>. You are using <b>{info.current}</b>.
          </p>
        )}
        {info.upgradeTo ? (
          <p>
            <b>{info.upgradeTo.displayName}</b> ({inr(info.upgradeTo.priceMonthly)}/month) includes this.
          </p>
        ) : (
          <p>Check the plans page to see which tier fits.</p>
        )}
      </div>
      <div className="mt-5 flex gap-2">
        <Button onClick={() => { close(); navigate('/dashboard/plan'); }}>View plans</Button>
        <Button variant="secondary" onClick={close}>Maybe later</Button>
      </div>
    </Modal>
  );
}
