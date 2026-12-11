import { API_URL } from '../config';
import React, { useState, useEffect } from 'react';

export default function BillingExportView() {
  const [billingData, setBillingData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showJsonPreview, setShowJsonPreview] = useState(false);
  const [error, setError] = useState('');

  const fetchBillingData = async (start = startDate, end = endDate) => {
    setIsLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('easyLangToken');
      const params = new URLSearchParams();
      if (start) params.append('startDate', start);
      if (end) params.append('endDate', end);
      params.append('format', 'json');

      const res = await fetch(`${API_URL}/api/billing/export?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.ok) {
        const data = await res.json();
        setBillingData(data);
      } else {
        setError('Unable to load billing export data. Ensure you have Department or Project Manager permissions.');
      }
    } catch (err) {
      console.error(err);
      setError('Network error connecting to billing export service.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBillingData();
  }, []);

  const handleDownloadJson = () => {
    if (!billingData) return;
    const blob = new Blob([JSON.stringify(billingData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `easylang-billing-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCsv = async () => {
    try {
      const token = localStorage.getItem('easyLangToken');
      const params = new URLSearchParams();
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);
      params.append('format', 'csv');

      const res = await fetch(`${API_URL}/api/billing/export?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `easylang-billing-export-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error('CSV export failed', err);
    }
  };

  const summary = billingData?.summary || {
    totalProjects: 0,
    projectsWithBillableHours: 0,
    totalBillableHours: 0,
    totalPlannedHours: 0,
    totalPagesTranslated: 0,
    totalLogEntries: 0
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total Billable Hours
          </div>
          <div className="text-2xl font-extrabold text-indigo-700 mt-1">
            {summary.totalBillableHours}h
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Across {summary.totalLogEntries} logged work records
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Client Projects
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {summary.projectsWithBillableHours} / {summary.totalProjects}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            With billable hours in period
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Pages Translated
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">
            {summary.totalPagesTranslated}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Verified output volume
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Invoice Batch ID
          </div>
          <div className="text-sm font-extrabold text-slate-800 mt-2 truncate">
            {billingData?.invoiceBatchId || '—'}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            External schema v{billingData?.schemaVersion || '1.0'}
          </div>
        </div>
      </div>

      {/* Filter & Export Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Client Project Billing Export
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Formatted payloads containing total hours logged per client project (preserves historical translator logs).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500"
              aria-label="Billing start date"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500"
              aria-label="Billing end date"
            />
            <button
              type="button"
              onClick={() => fetchBillingData(startDate, endDate)}
              className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              Apply Filter
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={!billingData}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Export CSV
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              disabled={!billingData}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => setShowJsonPreview((p) => !p)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-bold transition-colors cursor-pointer"
            >
              {showJsonPreview ? 'Hide Payload' : 'Preview JSON'}
            </button>
          </div>
        </div>

        {error && (
          <div className="p-4 bg-red-50 border-b border-red-200 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        {showJsonPreview && billingData && (
          <div className="p-4 bg-[#111827] text-emerald-300 text-[11px] font-mono overflow-x-auto max-h-72 border-b border-slate-800">
            <pre>{JSON.stringify(billingData, null, 2)}</pre>
          </div>
        )}

        {isLoading ? (
          <div className="py-12 text-center text-xs text-slate-500 font-semibold">
            Aggregating billable project hours...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                  <th className="py-3 px-4">Client Project</th>
                  <th className="py-3 px-4">Client Ref</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Planned</th>
                  <th className="py-3 px-4">Billable Hours</th>
                  <th className="py-3 px-4">Variance</th>
                  <th className="py-3 px-4">Translator Breakdown</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {(billingData?.projects || []).map((proj) => (
                  <tr key={proj.projectId} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{proj.projectName}</div>
                      <div className="text-[10px] text-slate-400">#{proj.projectNumber}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                      {proj.clientReference}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                        {proj.healthStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{proj.plannedHours}h</td>
                    <td className="py-3 px-4 font-extrabold text-indigo-700">
                      {proj.totalBillableHours}h
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-bold ${
                          proj.billableVarianceHours > 0
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {proj.billableVarianceHours > 0 ? `+${proj.billableVarianceHours}h` : `${proj.billableVarianceHours}h`}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {proj.translatorBreakdown?.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {proj.translatorBreakdown.map((tr) => (
                            <span
                              key={tr.translatorId}
                              className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100 text-[10px] font-bold"
                            >
                              {tr.initials}: {tr.hoursLogged}h
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400">No logs yet</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Secure External Invoice API Endpoint Reference */}
      <div className="bg-slate-900 text-slate-200 rounded-2xl p-5 border border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-400">
            External Invoicing API Integration
          </div>
          <div className="text-xs text-slate-300 mt-1">
            Secure endpoint for external accounting software:{' '}
            <code className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 font-mono">
              GET /api/billing/external-invoice-feed?format=json
            </code>
          </div>
        </div>
        <div className="text-[11px] text-slate-400 font-mono bg-slate-800/80 px-3 py-2 rounded-xl border border-slate-700">
          Header: X-Billing-Api-Key: easylang-invoice-sync-2026
        </div>
      </div>
    </div>
  );
}
