'use client';

import { useState } from 'react';
import { HiOutlineXMark, HiOutlineCalendarDays } from 'react-icons/hi2';

interface LinkItem { id: string; expiry: string; }

interface Props {
  link: LinkItem;
  onClose: () => void;
  onExtended: (newExpiry: string) => void;
}

function minDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function ExtendExpiryModal({ link, onClose, onExtended }: Props) {
  const [expiryDate, setExpiryDate] = useState(link.expiry.slice(0, 10));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setLoading(true); setError(null);
    try {
      const res = await fetch(`/api/irl/links/${link.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ expiry_date: expiryDate }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.error ?? `HTTP ${res.status}`);
      }
      const data = await res.json();
      onExtended(data.response?.expiry ?? expiryDate);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#EEF2FF] flex items-center justify-center">
              <HiOutlineCalendarDays className="w-4 h-4 text-[#4F46E5]" />
            </div>
            <div>
              <div className="text-[15px] font-bold text-[#111827]">Extend Expiry</div>
              <div className="text-[12px] text-[#9CA3AF]">
                Current: {new Date(link.expiry).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </div>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-[#F9FAFB] text-[#9CA3AF]">
            <HiOutlineXMark className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 flex flex-col gap-3">
          <label className="text-[13px] font-semibold text-[#111827]">New expiry date</label>
          <input
            type="date" min={minDate()} value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#E5E7EB] rounded-md text-[#111827] focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
          />
          {error && <p className="text-[12px] text-red-500">{error}</p>}
        </div>

        <div className="px-6 py-4 border-t border-[#E5E7EB] flex justify-end gap-2">
          <button onClick={onClose}
            className="px-4 py-2 text-[13px] font-semibold text-[#374151] border border-[#E5E7EB] rounded-md hover:bg-[#F9FAFB]">
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={loading || !expiryDate}
            className="px-4 py-2 text-[13px] font-semibold text-white bg-[#4F46E5] rounded-md hover:bg-[#4338CA] disabled:opacity-50">
            {loading ? 'Saving…' : 'Extend Expiry'}
          </button>
        </div>
      </div>
    </div>
  );
}
