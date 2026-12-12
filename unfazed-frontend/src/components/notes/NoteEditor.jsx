import { useEffect, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import api, { errMsg } from '../../api/axiosInstance.js';
import Button from '../common/Button.jsx';
import { Alert, Field } from '../common/Field.jsx';
import SoapTemplate from './SoapTemplate.jsx';
import { useEntitlement } from '../../hooks/useEntitlement.js';

const FORMATS = [['freeform', 'Freeform'], ['SOAP', 'SOAP'], ['DAP', 'DAP']];

function Toolbar({ editor }) {
  if (!editor) return null;
  const btn = (label, action, active) => (
    <button type="button" onClick={action} className={`rounded px-2 py-1 text-sm ${active ? 'bg-teal-100 text-teal-800' : 'hover:bg-slate-100'}`}>{label}</button>
  );
  return (
    <div className="flex flex-wrap gap-1 border-b border-slate-200 p-2">
      {btn('B', () => editor.chain().focus().toggleBold().run(), editor.isActive('bold'))}
      {btn('I', () => editor.chain().focus().toggleItalic().run(), editor.isActive('italic'))}
      {btn('H', () => editor.chain().focus().toggleHeading({ level: 2 }).run(), editor.isActive('heading'))}
      {btn('• List', () => editor.chain().focus().toggleBulletList().run(), editor.isActive('bulletList'))}
      {btn('1. List', () => editor.chain().focus().toggleOrderedList().run(), editor.isActive('orderedList'))}
    </div>
  );
}

// Create or edit a note. `note` = existing note (edit) or null (create).
export default function NoteEditor({ clientId, note, onSaved, onCancel }) {
  const { can, promptUpgrade } = useEntitlement();
  const [type, setType] = useState(note ? note.type : 'private');
  const [format, setFormat] = useState(note ? note.format : 'freeform');
  const [title, setTitle] = useState(note ? note.title : '');
  const [fields, setFields] = useState(note ? note.fields || {} : {});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const editor = useEditor({ extensions: [StarterKit], content: note ? note.content : '' });
  useEffect(() => () => editor && editor.destroy(), [editor]);

  const pickFormat = (f) => {
    // The server decides what the plan allows; locked templates open the upgrade prompt
    if (!can(`noteTemplate:${f}`)) return promptUpgrade(`noteTemplate:${f}`, `${f} notes are not included in your plan.`);
    setFormat(f);
    return undefined;
  };

  const save = async () => {
    setSaving(true);
    setError('');
    const body = { type, format, title, ...(format === 'freeform' ? { content: editor.getHTML() } : { fields }) };
    try {
      const { data } = note ? await api.put(`/notes/${note._id}`, body) : await api.post('/notes', { ...body, clientId });
      onSaved(data.note);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Alert>{error}</Alert>
      <Field label="Title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Session 4 summary" />

      <div>
        <p className="mb-1 text-sm font-medium">Who can see this?</p>
        <div className="flex gap-3">
          {[['private', '🔒 Private (only you)'], ['shared', '👁 Shared with client']].map(([v, l]) => (
            <label key={v} className={`cursor-pointer rounded-lg border px-3 py-2 text-sm ${type === v ? 'border-teal-600 bg-teal-50' : 'border-slate-300'}`}>
              <input type="radio" className="mr-2" checked={type === v} onChange={() => setType(v)} />{l}
            </label>
          ))}
        </div>
        {type === 'private' && <p className="mt-1 text-xs text-slate-500">Private notes are never sent to the client portal, by the API itself.</p>}
      </div>

      <div>
        <p className="mb-1 text-sm font-medium">Format</p>
        <div className="flex gap-2">
          {FORMATS.map(([f, l]) => (
            <button key={f} type="button" onClick={() => pickFormat(f)} className={`rounded-lg border px-3 py-1.5 text-sm ${format === f ? 'border-teal-600 bg-teal-50' : 'border-slate-300'} ${!can(`noteTemplate:${f}`) ? 'text-slate-400' : ''}`}>
              {l} {!can(`noteTemplate:${f}`) && '🔒'}
            </button>
          ))}
        </div>
      </div>

      {format === 'freeform' ? (
        <div className="rounded-lg border border-slate-300">
          <Toolbar editor={editor} />
          <EditorContent editor={editor} />
        </div>
      ) : (
        <SoapTemplate format={format} fields={fields} onChange={setFields} />
      )}

      <div className="flex gap-2">
        <Button onClick={save} loading={saving}>Save note</Button>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}
