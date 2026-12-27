import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { AdminLayout } from '../../components/AdminLayout';

const REPORT_TYPES = [
  { value: 'sales', label: 'Sales (non-cancelled)' },
  { value: 'orders', label: 'All Orders' },
  { value: 'products', label: 'Products & Stock' },
  { value: 'stock_movements', label: 'Stock Movements' },
  { value: 'payments', label: 'Payments' },
  { value: 'deliveries', label: 'Deliveries' },
];

export function AdminReportsPage() {
  const [type, setType] = useState('sales');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [includeSample, setIncludeSample] = useState(false);
  const [columns, setColumns] = useState<string[]>([]);
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const buildQs = useCallback(
    (format: 'json' | 'csv') => {
      const qs = new URLSearchParams({ type, format });
      if (from) qs.set('from', from);
      if (to) qs.set('to', to);
      if (includeSample) qs.set('includeSample', 'true');
      return qs.toString();
    },
    [type, from, to, includeSample],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ columns: string[]; rows: Array<Record<string, unknown>> }>(
        `/api/admin-reports?${buildQs('json')}`,
      );
      setColumns(res.columns ?? []);
      setRows(res.rows ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load report.');
    } finally {
      setLoading(false);
    }
  }, [buildQs]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AdminLayout
      title="Reports & CSV Export"
      subtitle="Date-filtered operational reports. Sample data is excluded by default."
      actions={
        <a
          href={`/api/admin-reports?${buildQs('csv')}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
        >
          <Download className="h-4 w-4" /> Export CSV
        </a>
      }
    >
      <div className="mb-5 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <label className="text-xs font-semibold text-slate-600">Report Type</label>
          <select value={type} onChange={(e) => setType(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            {REPORT_TYPES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600">From Date</label>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600">To Date</label>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <label className="flex items-center gap-2 pb-2 text-xs font-medium text-slate-600">
          <input type="checkbox" checked={includeSample} onChange={(e) => setIncludeSample(e.target.checked)} />
          Include sample data
        </label>
      </div>

      {error && <div className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Generating report...</div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No records found for this filter.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  {columns.map((c) => <th key={c} className="whitespace-nowrap px-3 py-2.5">{c}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    {columns.map((c) => (
                      <td key={c} className="whitespace-nowrap px-3 py-2 text-slate-700">
                        {String(r[c] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
