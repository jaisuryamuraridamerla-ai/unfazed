import { formatInTimeZone } from 'date-fns-tz';
import { browserTz } from '../../utils/format.js';

export default function MessageBubble({ message, mine, tz }) {
  return (
    <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${mine ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-800'}`}>
        <p className="whitespace-pre-wrap break-words">{message.text}</p>
        <p className={`mt-1 text-[10px] ${mine ? 'text-teal-100' : 'text-slate-400'}`}>
          {formatInTimeZone(new Date(message.createdAt), tz || browserTz(), 'h:mm a')}
          {mine && message.readAt ? ' · Seen' : ''}
        </p>
      </div>
    </div>
  );
}
