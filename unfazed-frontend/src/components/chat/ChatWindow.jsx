import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import api, { SERVER_ROOT, errMsg } from '../../api/axiosInstance.js';
import { useAuth } from '../../context/AuthContext.jsx';
import MessageBubble from './MessageBubble.jsx';
import Button from '../common/Button.jsx';
import { Alert } from '../common/Field.jsx';

/**
 * Real-time chat over Socket.io. `clientId` is required for therapists (which client
 * thread to open) and ignored for clients (they only ever see their own thread).
 */
export default function ChatWindow({ clientId, tz }) {
  const { auth, role } = useAuth();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [typing, setTyping] = useState(false);
  const socketRef = useRef(null);
  const bottomRef = useRef(null);
  const typingTimer = useRef(null);

  useEffect(() => {
    setMessages([]);
    setError('');
    const historyUrl = role === 'therapist' ? `/chat/client/${clientId}` : '/chat/portal/messages';
    if (role === 'therapist' && !clientId) return undefined;

    api.get(historyUrl).then((r) => setMessages(r.data.messages)).catch((e) => setError(errMsg(e)));

    const socket = io(SERVER_ROOT, { auth: { token: auth.token } });
    socketRef.current = socket;
    socket.on('connect', () => {
      socket.emit('chat:join', { clientId }, (ack) => {
        if (ack && !ack.ok) setError(ack.message || 'Could not join chat');
        else socket.emit('chat:read', { clientId });
      });
    });
    socket.on('chat:message', (m) => {
      setMessages((prev) => (prev.some((x) => x._id === m._id) ? prev : [...prev, m]));
      if (m.senderRole !== role) socket.emit('chat:read', { clientId });
    });
    socket.on('chat:typing', (p) => {
      if (p.role !== role) setTyping(p.typing);
    });
    socket.on('chat:read', (p) => {
      if (p.role !== role) setMessages((prev) => prev.map((m) => (m.senderRole === role && !m.readAt ? { ...m, readAt: p.at } : m)));
    });
    return () => socket.disconnect();
  }, [clientId, role, auth.token]);

  useEffect(() => {
    if (bottomRef.current) bottomRef.current.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typing]);

  const send = (e) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || !socketRef.current) return;
    socketRef.current.emit('chat:send', { clientId, text: body }, (ack) => {
      if (ack && !ack.ok) setError(ack.message || 'Message not sent');
    });
    socketRef.current.emit('chat:typing', { clientId, typing: false });
    setText('');
  };

  const onType = (v) => {
    setText(v);
    if (!socketRef.current) return;
    socketRef.current.emit('chat:typing', { clientId, typing: true });
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => socketRef.current && socketRef.current.emit('chat:typing', { clientId, typing: false }), 1500);
  };

  return (
    <div className="flex h-[480px] flex-col rounded-2xl border border-slate-200 bg-white">
      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {error && <Alert>{error}</Alert>}
        {!messages.length && !error && <p className="text-center text-sm text-slate-400">No messages yet. Say hello 👋</p>}
        {messages.map((m) => <MessageBubble key={m._id} message={m} mine={m.senderRole === role} tz={tz} />)}
        {typing && <p className="text-xs italic text-slate-400">typing…</p>}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={send} className="flex gap-2 border-t border-slate-200 p-3">
        <input
          value={text}
          onChange={(e) => onType(e.target.value)}
          placeholder="Type a message"
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500"
        />
        <Button type="submit">Send</Button>
      </form>
    </div>
  );
}
