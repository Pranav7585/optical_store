import { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { buildWhatsappUrl, formatDateTimeIN } from '../../../shared/utils';
import { apiFetch } from '../../lib/api';
import { AdminLayout } from '../../components/AdminLayout';
import { SampleBadge } from '../../components/OpticalImage';

interface EnquiryRow {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  topic: string;
  message: string;
  promoOptIn: boolean;
  status: string;
  staffNotes: string | null;
  isSample: boolean;
  createdAt: string;
}

export function AdminEnquiriesPage() {
  const [rows, setRows] = useState<EnquiryRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const res = await apiFetch<{ enquiries: EnquiryRow[] }>('/api/admin-crm/enquiries');
    setRows(res.enquiries ?? []);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const updateStatus = async (id: string, status: string) => {
    await apiFetch(`/api/admin-crm/enquiries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await load();
  };

  return (
    <AdminLayout title="Customer Enquiries" subtitle="Contact form submissions and eye-testing requests">
      {loading ? (
        <div className="p-8 text-center text-sm text-slate-500">Loading enquiries...</div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No customer enquiries yet.
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((e) => (
            <div key={e.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-navy-900">{e.name}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">{e.topic.replace('_', ' ')}</span>
                    {e.isSample && <SampleBadge />}
                  </div>
                  <div className="text-xs text-slate-500">
                    {e.phone} {e.email ? `· ${e.email}` : ''} · {formatDateTimeIN(e.createdAt)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={buildWhatsappUrl(e.phone, `Hello ${e.name}, replying to your enquiry at Khatter Optical.`) || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Reply
                  </a>
                  <select
                    value={e.status}
                    onChange={(ev) => updateStatus(e.id, ev.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                  >
                    <option value="new">New</option>
                    <option value="contacted">Contacted</option>
                    <option value="resolved">Resolved</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>
              <p className="text-sm text-slate-700">{e.message}</p>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
