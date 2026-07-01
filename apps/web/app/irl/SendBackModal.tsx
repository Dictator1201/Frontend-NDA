'use client';

import { useState } from 'react';
import { HiOutlineXMark, HiOutlineArrowUturnLeft } from 'react-icons/hi2';

interface Recipient { email: string; name: string | null; type: string; }

interface Props {
  documentId: string;
  docName: string;
  recipients: Recipient[];
  onClose: () => void;
  onSentBack: (documentId: string) => void;
}

export function SendBackModal({ documentId, docName, recipients, onClose, onSentBack }: Props) {
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toRecipient = recipients.find((r) => r.type === 'to') ?? recipients[0];

  const handleSend = async () => {
    if (!note.trim()) return;
    setSending(true); setError(null);
    try {
      const res = await fetch(`/api/irl/documents/${documentId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status: 'sent_back', remark: note.trim() }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.error ?? `HTTP ${res.status}`);
      }
      onSentBack(documentId);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to send back.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl shadow-xl w-full max-w-[480px] p-6">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-[18px] font-bold text-[#111827]">Send Back to Borrower</h3>
          <button onClick={onClose} className="w-8 h-8 rounded-md flex items-center justify-center text-[#6B7280] hover:bg-[#F9FAFB]">
            <HiOutlineXMark className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-4 inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F9FAFB] rounded-lg text-[12px] font-semibold text-[#374151]">
          <HiOutlineArrowUturnLeft className="w-3.5 h-3.5" />
          {docName}
        </div>

        {toRecipient ? (
          <div className="mb-4 px-3 py-2.5 bg-[#F9FAFB] rounded-lg flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#9CA3AF]">To</span>
            <span className="text-[13px] text-[#111827] truncate">{toRecipient.email}</span>
          </div>
        ) : (
          <div className="mb-4 px-3 py-2.5 bg-[#FFF4E0] rounded-lg text-[12px] text-[#B57415]">
            No recipient found. Create an IRL link first.
          </div>
        )}

        <div className="mb-5">
          <label className="block text-[12px] font-semibold text-[#111827] mb-1.5">
            What needs to be changed? <span className="text-[#C0392B]">*</span>
          </label>
          <textarea
            value={note} onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Please reupload with the latest figures…"
            rows={4}
            className="w-full px-3 py-2.5 text-[13px] border border-[#E5E7EB] rounded-md focus:outline-none focus:border-[#4F46E5] resize-none"
          />
        </div>

        {error && <div className="mb-3 text-[12px] text-[#C0392B]">{error}</div>}

        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 text-[13px] font-semibold text-[#374151] border border-[#E5E7EB] rounded-md hover:bg-[#F9FAFB]">
            Cancel
          </button>
          <button
            disabled={!note.trim() || !toRecipient || sending} onClick={handleSend}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-[13px] font-semibold text-white bg-[#E69A2C] rounded-md hover:bg-[#C77F18] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <HiOutlineArrowUturnLeft className="w-4 h-4" />
            {sending ? 'Sending…' : 'Send Back'}
          </button>
        </div>
      </div>
    </div>
  );
}
