import { useEffect, useState } from 'react';
import type { AuditEventDTO } from '../../../shared/types';
import { formatDateTimeIN } from '../../../shared/utils';
import { apiFetch } from '../../lib/api';
import { AdminLayout } from '../../components/AdminLayout';

export function AdminAuditPage() {
  const [events, setEvents] = useState<AuditEventDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ events: AuditEventDTO[] }>('/api/admin-reports/audit?limit=200')
      .then((res) => setEvents(res.events ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AdminLayout
      title="Audit History"
      subtitle="Permanent immutable log of order edits, invoice revisions, inventory changes, settings, and staff actions"
    >
      <div className="space-y-3">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading audit events...</div>
        ) : events.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No audit events recorded yet.
          </div>
        ) : (
          events.map((e) => (
            <div key={e.id} className="rounded-xl border border-slate-200 bg-white p-4 text-xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-navy-900 px-2 py-0.5 text-[10px] font-semibold uppercase text-white">
                    {e.entityType}
                  </span>
                  <span className="font-semibold text-navy-900">{e.summary}</span>
                </div>
                <span className="tabular-nums text-slate-500">{formatDateTimeIN(e.createdAt)}</span>
              </div>
              <div className="text-slate-600">
                Actor: <strong>{e.actorName || e.actorType}</strong> · Action: <code className="font-mono">{e.action}</code>
              </div>
              {Boolean(e.previousValues || e.newValues) && (
                <details>
                  <summary className="cursor-pointer font-medium text-accent-600">Inspect snapshot diff</summary>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <pre className="overflow-x-auto rounded bg-slate-50 p-2 text-[10px] border border-slate-200">{JSON.stringify(e.previousValues, null, 2)}</pre>
                    <pre className="overflow-x-auto rounded bg-slate-50 p-2 text-[10px] border border-slate-200">{JSON.stringify(e.newValues, null, 2)}</pre>
                  </div>
                </details>
              )}
            </div>
          ))
        )}
      </div>
    </AdminLayout>
  );
}
