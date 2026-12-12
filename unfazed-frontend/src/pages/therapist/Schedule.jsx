import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api/axiosInstance.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Loader from '../../components/common/Loader.jsx';
import { Alert } from '../../components/common/Field.jsx';
import CalendarView from '../../components/scheduling/CalendarView.jsx';
import AvailabilityEditor from '../../components/scheduling/AvailabilityEditor.jsx';

export default function Schedule() {
  const { user } = useAuth();
  const [tab, setTab] = useState('calendar');
  const [sessions, setSessions] = useState(null);
  const [availability, setAvailability] = useState(null);
  const [error, setError] = useState('');

  const loadSessions = () => api.get('/scheduling/sessions').then((r) => setSessions(r.data.sessions));
  useEffect(() => {
    loadSessions();
    api.get('/scheduling/availability').then((r) => setAvailability(r.data.availability));
  }, []);

  const setStatus = async (id, status) => {
    setError('');
    try {
      await api.patch(`/scheduling/sessions/${id}/status`, { status });
      loadSessions();
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Schedule</h1>
      <div className="flex gap-1 border-b border-slate-200">
        {[['calendar', 'Calendar'], ['availability', 'Availability']].map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className={`px-4 py-2 text-sm ${tab === k ? 'border-b-2 border-teal-600 font-medium text-teal-700' : 'text-slate-500'}`}>{label}</button>
        ))}
      </div>
      <Alert>{error}</Alert>
      {tab === 'calendar' && (sessions ? <CalendarView sessions={sessions} tz={user.timezone} onStatus={setStatus} /> : <Loader />)}
      {tab === 'availability' && (availability ? <AvailabilityEditor initial={availability} onSaved={setAvailability} /> : <Loader />)}
    </div>
  );
}
