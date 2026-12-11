import { API_URL } from '../config';
import { useState, useEffect, useMemo } from 'react';

export default function TranslatorPerformanceView({ onTransferTranslator }) {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All'); // 'All' | 'Flagged' | 'Urgent' | 'WithMistakes'
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Detail modal state
  const [detailModal, setDetailModal] = useState(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const token = localStorage.getItem('easyLangToken');
        const res = await fetch(`${API_URL}/api/management/translator-mistakes`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || 'Failed to load translator mistake metrics.');
        }

        const json = await res.json();
        if (!cancelled) {
          setData(json);
          setError('');
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Could not connect to backend.');
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    load();
    return () => { cancelled = true; };
  }, []);

  const openTranslatorDetails = async (translator) => {
    setDetailModal({ translator, details: null });
    setIsLoadingDetails(true);
    try {
      const token = localStorage.getItem('easyLangToken');
      const res = await fetch(`${API_URL}/api/management/translator-mistakes/${translator.translatorId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const details = await res.json();
        setDetailModal({ translator, details });
      }
    } catch (err) {
      console.error('Failed to fetch translator mistake details', err);
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const summary = data?.summary || {
    totalTranslators: 0,
    flaggedForCoachingCount: 0,
    urgentCoachingCount: 0,
    totalHistoricalDefects: 0,
    totalOpenDefects: 0,
    totalCriticalDefects: 0
  };

  const filteredTranslators = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return (data?.translators || []).filter(t => {
      if (statusFilter === 'Flagged' && !t.needsCoaching) return false;
      if (statusFilter === 'Urgent' && t.coachingPriority !== 'Urgent') return false;
      if (statusFilter === 'WithMistakes' && t.totalDefects === 0) return false;

      if (!q) return true;
      return (
        t.initials?.toLowerCase().includes(q) ||
        t.topErrorCategory?.toLowerCase().includes(q) ||
        t.coachingReason?.toLowerCase().includes(q)
      );
    });
  }, [data, statusFilter, searchQuery]);

  const totalItems = filteredTranslators.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const pagedTranslators = filteredTranslators.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const renderCoachingBadge = (priority) => {
    switch (priority) {
      case 'Urgent':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800 border border-red-300 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
            Urgent Coaching
          </span>
        );
      case 'Recommended':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Coaching Flagged
          </span>
        );
      case 'Monitor':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
            Monitor
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            On Standard
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Compact KPI Strip matching Watchlist & Availability Matrix */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => { setStatusFilter('All'); setCurrentPage(1); }}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            statusFilter === 'All'
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
          }`}
        >
          <span className={`text-[11px] font-bold block uppercase tracking-wider ${
            statusFilter === 'All' ? 'text-indigo-100' : 'text-slate-400'
          }`}>
            All Translators
          </span>
          <span className="text-2xl font-black mt-1 block">{summary.totalTranslators}</span>
          <span className={`text-[10px] mt-0.5 block ${
            statusFilter === 'All' ? 'text-indigo-200' : 'text-slate-400'
          }`}>
            Quality &amp; coaching audit
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setStatusFilter('Flagged'); setCurrentPage(1); }}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            statusFilter === 'Flagged'
              ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
          }`}
        >
          <span className={`text-[11px] font-bold block uppercase tracking-wider ${
            statusFilter === 'Flagged' ? 'text-rose-100' : 'text-rose-600'
          }`}>
            🚨 Flagged for Coaching
          </span>
          <span className="text-2xl font-black mt-1 block">{summary.flaggedForCoachingCount}</span>
          <span className={`text-[10px] mt-0.5 block ${
            statusFilter === 'Flagged' ? 'text-rose-100' : 'text-slate-400'
          }`}>
            {summary.urgentCoachingCount} urgent priority
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setStatusFilter('WithMistakes'); setCurrentPage(1); }}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            statusFilter === 'WithMistakes'
              ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
          }`}
        >
          <span className={`text-[11px] font-bold block uppercase tracking-wider ${
            statusFilter === 'WithMistakes' ? 'text-amber-100' : 'text-amber-600'
          }`}>
            ⚠️ Total Mistakes
          </span>
          <span className="text-2xl font-black mt-1 block">{summary.totalHistoricalDefects}</span>
          <span className={`text-[10px] mt-0.5 block ${
            statusFilter === 'WithMistakes' ? 'text-amber-100' : 'text-slate-400'
          }`}>
            {summary.totalOpenDefects} currently open
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setStatusFilter('Urgent'); setCurrentPage(1); }}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            statusFilter === 'Urgent'
              ? 'bg-red-600 text-white border-red-600 shadow-xs'
              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
          }`}
        >
          <span className={`text-[11px] font-bold block uppercase tracking-wider ${
            statusFilter === 'Urgent' ? 'text-red-100' : 'text-red-600'
          }`}>
            🔴 Critical Defects
          </span>
          <span className="text-2xl font-black mt-1 block">{summary.totalCriticalDefects}</span>
          <span className={`text-[10px] mt-0.5 block ${
            statusFilter === 'Urgent' ? 'text-red-100' : 'text-slate-400'
          }`}>
            High-severity findings
          </span>
        </button>
      </div>

      {/* Compact Translator Mistakes Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Translator Mistakes Overview
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Translators ranked by recurring mistake frequency and severity to identify coaching needs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                placeholder="Search translator or category..."
                className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 w-48"
              />
              <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>

            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
              className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-600 bg-white outline-none font-semibold"
            >
              <option value="All">Filter: All ({summary.totalTranslators})</option>
              <option value="Flagged">Flagged for Coaching ({summary.flaggedForCoachingCount})</option>
              <option value="Urgent">Urgent Coaching ({summary.urgentCoachingCount})</option>
              <option value="WithMistakes">With Mistakes Only</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="m-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl font-semibold">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="py-16 text-center">
            <div className="w-7 h-7 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-xs text-slate-500 font-semibold">Loading translator mistake metrics...</p>
          </div>
        ) : (
          <div className="overflow-x-auto lg:overflow-visible">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                  <th className="py-3 px-4">Translator</th>
                  <th className="py-3 px-4">Coaching Status</th>
                  <th className="py-3 px-4">Mistakes</th>
                  <th className="py-3 px-4">
                    <div className="relative inline-flex items-center gap-1 group cursor-help">
                      <span>Severity</span>
                      <span
                        className="w-4 h-4 rounded-full bg-slate-200 text-slate-600 text-[10px] font-extrabold inline-flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors"
                        aria-label="Severity levels explanation"
                      >
                        ?
                      </span>
                      <div className="hidden group-hover:block absolute left-0 top-full mt-2 w-72 p-3.5 rounded-xl bg-[#111827] text-white shadow-2xl border border-slate-700 z-50 normal-case tracking-normal font-normal text-left">
                        <div className="text-[11px] font-extrabold text-indigo-300 uppercase tracking-wider mb-2">
                          Mistake Severity Guide
                        </div>
                        <div className="space-y-2 text-[11px] leading-relaxed">
                          <div>
                            <span className="inline-block px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 font-bold mr-1.5">
                              Critical
                            </span>
                            <span className="text-slate-200">
                              Severe meaning, factual, or omission error compromising accuracy (+20% setback).
                            </span>
                          </div>
                          <div>
                            <span className="inline-block px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold mr-1.5">
                              Major
                            </span>
                            <span className="text-slate-200">
                              Noticeable terminology, grammar, or tone issue affecting clarity (+10% setback).
                            </span>
                          </div>
                          <div>
                            <span className="inline-block px-1.5 py-0.5 rounded bg-slate-600 text-slate-200 font-bold mr-1.5">
                              Minimal
                            </span>
                            <span className="text-slate-300">
                              Small typo, punctuation, or formatting slip with minimal impact (+5% setback).
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </th>
                  <th className="py-3 px-4">Top Category</th>
                  <th className="py-3 px-4">Last Mistake</th>
                  <th className="py-3 px-4">Coaching Reason</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {pagedTranslators.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-12 text-center text-slate-400 text-xs">
                      No translators match the selected filter.
                    </td>
                  </tr>
                ) : (
                  pagedTranslators.map((tr) => (
                    <tr
                      key={tr.translatorId}
                      className={`transition-colors ${
                        tr.needsCoaching ? 'bg-rose-50/20 hover:bg-rose-50/40' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 font-extrabold text-[11px] flex items-center justify-center shrink-0">
                            {tr.initials}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">{tr.initials}</div>
                            <div className="text-[10px] text-slate-400">
                              {tr.totalProjects} proj &bull; {tr.totalActivities} tasks
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-2.5 px-4 whitespace-nowrap">
                        {renderCoachingBadge(tr.coachingPriority)}
                      </td>

                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span className="font-extrabold text-slate-900">{tr.totalDefects}</span>
                        {tr.openDefects > 0 && (
                          <span className="ml-1.5 text-[10px] font-bold text-red-600">({tr.openDefects} open)</span>
                        )}
                      </td>

                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-[11px]">
                          <span className={tr.criticalDefects > 0 ? 'text-red-600 font-bold' : 'text-slate-400'}>
                            {tr.criticalDefects} Crit
                          </span>
                          <span className="text-slate-300">&bull;</span>
                          <span className={tr.majorDefects > 0 ? 'text-amber-700 font-bold' : 'text-slate-400'}>
                            {tr.majorDefects} Maj
                          </span>
                          <span className="text-slate-300">&bull;</span>
                          <span className="text-slate-500">{tr.minorDefects} Min</span>
                        </div>
                      </td>

                      <td className="py-2.5 px-4 whitespace-nowrap">
                        {tr.topErrorCategory !== 'None' ? (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 font-bold text-[11px]">
                            {tr.topErrorCategory}
                          </span>
                        ) : (
                          <span className="text-slate-400">&mdash;</span>
                        )}
                      </td>

                      <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                        {tr.lastDefectAt || '—'}
                      </td>

                      <td className="py-2.5 px-4 text-[11px] text-slate-600 max-w-[210px] truncate">
                        {tr.coachingReason}
                      </td>

                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {onTransferTranslator && (
                            <button
                              type="button"
                              onClick={() => onTransferTranslator(tr)}
                              className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold transition-colors cursor-pointer"
                            >
                              Transfer Tasks
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openTranslatorDetails(tr)}
                            className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            View Mistakes
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer matching Watchlist & Availability Matrix */}
        <div className="p-4 border-t border-slate-100 bg-white flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-500 font-medium">
            Showing {totalItems === 0 ? 0 : `${(currentPage - 1) * pageSize + 1}-${Math.min(currentPage * pageSize, totalItems)}`} of {totalItems} translators
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 disabled:opacity-30 hover:bg-slate-50 cursor-pointer"
            >
              Prev
            </button>
            <span className="text-xs font-bold text-slate-700 px-2">
              Page {currentPage} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 disabled:opacity-30 hover:bg-slate-50 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Translator Mistake & Coaching Detail Modal */}
      {detailModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden my-auto border border-slate-100">
            <div className="p-5 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center">
                    {detailModal.translator.initials}
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Coaching Report: {detailModal.translator.initials}
                  </h3>
                  {renderCoachingBadge(detailModal.translator.coachingPriority)}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Total Mistakes: <strong>{detailModal.translator.totalDefects}</strong> &bull;{' '}
                  Critical: <strong>{detailModal.translator.criticalDefects}</strong> &bull;{' '}
                  Major: <strong>{detailModal.translator.majorDefects}</strong> &bull;{' '}
                  Minor: <strong>{detailModal.translator.minorDefects}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                className="w-8 h-8 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-sm flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
              {isLoadingDetails ? (
                <div className="py-10 text-center text-xs text-slate-500">Loading historical defect records...</div>
              ) : (
                <>
                  {detailModal.details?.categoryBreakdown?.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {detailModal.details.categoryBreakdown.map((c) => (
                        <span
                          key={c.category}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 text-xs font-bold"
                        >
                          {c.category}: {c.count}
                        </span>
                      ))}
                    </div>
                  )}

                  {(!detailModal.details?.defects || detailModal.details.defects.length === 0) ? (
                    <div className="py-8 text-center text-xs text-emerald-700 font-semibold bg-emerald-50 rounded-xl border border-emerald-200">
                      No historical defects recorded for this translator.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {detailModal.details.defects.map((d) => (
                        <div key={d.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                d.severity === 'Critical'
                                  ? 'bg-red-100 text-red-800 border border-red-200'
                                  : d.severity === 'Major'
                                    ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                    : 'bg-slate-200 text-slate-700'
                              }`}>
                                {d.severity}
                              </span>
                              <span className="font-bold text-slate-900">{d.errorCategory}</span>
                              <span className="text-indigo-600 font-bold">#{d.projectNumber} {d.projectName}</span>
                            </div>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              d.isResolved ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                            }`}>
                              {d.isResolved ? 'Resolved' : 'Open'}
                            </span>
                          </div>
                          <p className="text-slate-700">{d.revisionComment}</p>
                          <div className="text-[10px] text-slate-400 flex flex-wrap gap-3">
                            {d.locationReference && <span>Location: <strong>{d.locationReference}</strong></span>}
                            <span>Reviewed by: <strong>{d.editorInitials}</strong></span>
                            <span>Date: <strong>{d.createdAt}</strong></span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
