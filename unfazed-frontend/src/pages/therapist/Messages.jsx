import { useEffect, useState } from 'react';
import api from '../../api/axiosInstance.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useEntitlement } from '../../hooks/useEntitlement.js';
import Loader from '../../components/common/Loader.jsx';
import Button from '../../components/common/Button.jsx';
import { Badge, Card } from '../../components/common/Field.jsx';
import ChatWindow from '../../components/chat/ChatWindow.jsx';

export default function Messages() {
  const { user } = useAuth();
  const { can, summary, promptUpgrade } = useEntitlement();
  const [threads, setThreads] = useState(null);
  const [active, setActive] = useState('');

  useEffect(() => {
    if (summary && can('chat')) api.get('/chat/threads').then((r) => setThreads(r.data.threads));
  }, [summary]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!summary) return <Loader />;
  if (!can('chat')) {
    return (
      <Card title="Chat is a Pro feature">
        <p className="text-sm text-slate-600">Message your clients in real time right from the dashboard.</p>
        <Button className="mt-3" onClick={() => promptUpgrade('chat', 'In-app chat is not included in your plan.')}>See what unlocks it</Button>
      </Card>
    );
  }
  if (!threads) return <Loader />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Messages</h1>
      <div className="grid gap-5 md:grid-cols-[18rem_1fr]">
        <Card className="h-fit">
          <ul className="space-y-1">
            {threads.map((t) => (
              <li key={t.client._id}>
                <button onClick={() => setActive(t.client._id)} className={`w-full rounded-lg px-3 py-2 text-left text-sm ${active === t.client._id ? 'bg-teal-50' : 'hover:bg-slate-100'}`}>
                  <span className="flex items-center justify-between"><b>{t.client.name}</b>{t.unread > 0 && <Badge tone="teal">{t.unread}</Badge>}</span>
                  <span className="block truncate text-xs text-slate-500">{t.last ? t.last.text : 'No messages yet'}</span>
                </button>
              </li>
            ))}
            {!threads.length && <li className="text-sm text-slate-500">No clients yet.</li>}
          </ul>
        </Card>
        {active ? <ChatWindow key={active} clientId={active} tz={user.timezone} /> : <p className="text-sm text-slate-500">Pick a client to start chatting.</p>}
      </div>
    </div>
  );
}
