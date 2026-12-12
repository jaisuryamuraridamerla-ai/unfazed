import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../api/axiosInstance.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Loader from '../../components/common/Loader.jsx';
import Modal from '../../components/common/Modal.jsx';
import Button from '../../components/common/Button.jsx';
import { Badge, Card } from '../../components/common/Field.jsx';
import NoteEditor from '../../components/notes/NoteEditor.jsx';
import { fmtDateTime } from '../../utils/format.js';
import { sanitizeHtml } from '../../utils/sanitize.js';

export default function Notes() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const clientId = params.get('client') || '';
  const [clients, setClients] = useState(null);
  const [notes, setNotes] = useState(null);
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new, object = edit

  useEffect(() => { api.get('/clients').then((r) => setClients(r.data.clients)); }, []);
  const loadNotes = () => api.get(`/notes/client/${clientId}`).then((r) => setNotes(r.data.notes));
  useEffect(() => {
    setNotes(null);
    if (clientId) loadNotes();
  }, [clientId]); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = async (id) => {
    if (!window.confirm('Delete this note?')) return;
    await api.delete(`/notes/${id}`);
    loadNotes();
  };

  if (!clients) return <Loader />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Session notes</h1>
      <div className="grid gap-5 md:grid-cols-[16rem_1fr]">
        <Card title="Clients" className="h-fit">
          <ul className="space-y-1">
            {clients.map((c) => (
              <li key={c._id}>
                <button onClick={() => setParams({ client: c._id })} className={`w-full rounded-lg px-3 py-2 text-left text-sm ${clientId === c._id ? 'bg-teal-50 font-medium text-teal-700' : 'hover:bg-slate-100'}`}>{c.name}</button>
              </li>
            ))}
            {!clients.length && <li className="text-sm text-slate-500">No clients yet.</li>}
          </ul>
        </Card>

        <div className="space-y-4">
          {!clientId && <p className="text-sm text-slate-500">Select a client to see or write notes.</p>}
          {clientId && (
            <>
              <Button onClick={() => setEditing(null)}>+ New note</Button>
              {!notes ? <Loader /> : (
                <div className="space-y-3">
                  {!notes.length && <p className="text-sm text-slate-500">No notes for this client yet.</p>}
                  {notes.map((n) => (
                    <Card key={n._id}>
                      <div className="mb-2 flex items-center justify-between">
                        <div>
                          <b>{n.title || 'Untitled note'}</b>
                          <p className="text-xs text-slate-400">{fmtDateTime(n.createdAt, user.timezone)} · {n.format}</p>
                        </div>
                        <Badge tone={n.type === 'private' ? 'red' : 'green'}>{n.type === 'private' ? '🔒 private' : '👁 shared'}</Badge>
                      </div>
                      {n.content && <div className="text-sm text-slate-700" dangerouslySetInnerHTML={{ __html: sanitizeHtml(n.content) }} />}
                      {n.fields && Object.entries(n.fields).filter(([, v]) => v).map(([k, v]) => <p key={k} className="mt-1 text-sm"><b className="capitalize">{k}: </b>{v}</p>)}
                      <div className="mt-3 flex gap-3 text-sm">
                        <button className="text-teal-700" onClick={() => setEditing(n)}>Edit</button>
                        <button className="text-red-600" onClick={() => remove(n._id)}>Delete</button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <Modal open={editing !== undefined} onClose={() => setEditing(undefined)} title={editing ? 'Edit note' : 'New note'} wide>
        {editing !== undefined && (
          <NoteEditor clientId={clientId} note={editing} onCancel={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); loadNotes(); }} />
        )}
      </Modal>
    </div>
  );
}
