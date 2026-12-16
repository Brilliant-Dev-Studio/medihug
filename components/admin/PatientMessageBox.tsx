'use client';

import { useState } from 'react';
import { Send, Loader2, MessageSquareText, CheckCircle2, AlertTriangle } from 'lucide-react';

const PRIMARY = '#2ab5ad';
const MAX_LEN = 500;

type Status = { kind: 'ok' | 'warn' | 'error'; text: string } | null;

/** Admin → patient free-text message, sent as an in-app notification and optionally an SMS.
 * Used on the appointment and custom time request detail pages. */
export default function PatientMessageBox({
  kind, id, patientName, mm,
}: {
  kind: 'appointment' | 'customTimeRequest';
  id: string;
  patientName: string;
  mm: boolean;
}) {
  const [message, setMessage] = useState('');
  const [sms, setSms] = useState(true);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  async function send() {
    const text = message.trim();
    if (!text || sending) return;
    setSending(true);
    setStatus(null);
    try {
      const res = await fetch('/api/admin/patient-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, id, message: text, sms }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus({ kind: 'error', text: data.error ?? (mm ? 'ပို့မရပါ။ ထပ်စမ်းပါ။' : 'Could not send. Please try again.') });
        return;
      }
      setMessage('');
      if (data.sms === 'failed') {
        setStatus({ kind: 'warn', text: mm ? 'App ထဲ ပို့ပြီးပါပြီ။ SMS ပို့မရပါ။' : 'Sent in the app, but the SMS failed.' });
      } else {
        setStatus({ kind: 'ok', text: mm ? 'ပို့ပြီးပါပြီ။' : 'Message sent.' });
      }
    } catch {
      setStatus({ kind: 'error', text: mm ? 'ပို့မရပါ။ ထပ်စမ်းပါ။' : 'Could not send. Please try again.' });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 flex flex-col gap-3">
      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
        {mm ? 'လူနာထံ စာပို့ရန်' : 'Message patient'}
      </p>
      <div className="flex items-center gap-2 text-sm text-gray-700">
        <MessageSquareText className="w-4 h-4 shrink-0" style={{ color: PRIMARY }} />
        <span className="truncate">{mm ? `${patientName} ထံ` : `To ${patientName}`}</span>
      </div>
      <textarea
        value={message}
        onChange={e => setMessage(e.target.value.slice(0, MAX_LEN))}
        rows={4}
        placeholder={mm ? 'ပို့မည့် စာကို ရိုက်ပါ...' : 'Type your message...'}
        className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-teal-400 resize-none"
      />
      <div className="flex items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-xs text-gray-600 select-none">
          <input type="checkbox" checked={sms} onChange={e => setSms(e.target.checked)} className="w-4 h-4 accent-teal-500" />
          {mm ? 'SMS ပါ ပို့မည်' : 'Also send SMS'}
        </label>
        <span className="text-[11px] text-gray-400">{message.length}/{MAX_LEN}</span>
      </div>
      {status && (
        <div className={`flex items-center gap-2 text-xs font-medium ${status.kind === 'ok' ? 'text-emerald-600' : status.kind === 'warn' ? 'text-amber-600' : 'text-red-500'}`}>
          {status.kind === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          {status.text}
        </div>
      )}
      <button
        onClick={send}
        disabled={!message.trim() || sending}
        className="flex items-center justify-center gap-2 w-full py-3 rounded-xl text-sm font-bold text-white disabled:opacity-50 transition-opacity"
        style={{ backgroundColor: PRIMARY }}
      >
        {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        {mm ? 'စာပို့ရန်' : 'Send message'}
      </button>
    </div>
  );
}
