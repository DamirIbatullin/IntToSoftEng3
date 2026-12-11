import { API_URL } from '../config';
import { useState, useEffect, useMemo } from 'react';

export default function TranslatorAvailabilityView({ onAssignToTranslator }) {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('availableFirst'); // 'availableFirst' | 'loadDesc' | 'initials'
  const [startDate, setStartDate] = useState(() => {
    const now = new Date();
    const day = now.getDay();
    const diffToMon = (day === 0 ? -6 : 1 - day);
    const mon = new Date(now);
    mon.setDate(now.getDate() + diffToMon);
    return mon.toISOString().split('T')[0];
  });
  const [selectedTranslator, setSelectedTranslator] = useState(null);
  const [selectedCell, setSelectedCell] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const token = localStorage.getItem('easyLangToken');
        const params = new URLSearchParams({
          startDate,
          days: '14',
          dailyCapacityHours: '8'
        });
        if (statusFilter !== 'All') params.append('status', statusFilter);

        const res = await fetch(`${API_URL}/api/management/translator-availability?${params.toString()}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || 'Failed to load translator availability schedule.');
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
  }, [startDate, statusFilter]);

  const shiftWindow = (deltaDays) => {
    const d = new Date(startDate + 'T00:00:00');
    d.setDate(d.getDate() + deltaDays);
    setStartDate(d.toISOString().split('T')[0]);
    setCurrentPage(1);
  };

  const resetToCurrentWeek = () => {
    const now = new Date();
    const day = now.getDay();
    const diffToMon = (day === 0 ? -6 : 1 - day);
    const mon = new Date(now);
    mon.setDate(now.getDate() + diffToMon);
    setStartDate(mon.toISOString().split('T')[0]);
    setCurrentPage(1);
  };

  const sortedTranslators = useMemo(() => {
    const list = [...(data?.translators || [])];
    const q = searchQuery.toLowerCase().trim();
    const filtered = q
      ? list.filter(t => t.initials?.toLowerCase().includes(q))
      : list;

    filtered.sort((a, b) => {
      if (sortBy === 'availableFirst') {
        if (a.utilizationPercentage !== b.utilizationPercentage) {
          return a.utilizationPercentage - b.utilizationPercentage;
        }
        return (a.initials || '').localeCompare(b.initials || '');
      }
      if (sortBy === 'loadDesc') {
        if (b.utilizationPercentage !== a.utilizationPercentage) {
          return b.utilizationPercentage - a.utilizationPercentage;
        }
        return b.totalActiveRemainingHours - a.totalActiveRemainingHours;
      }
      return (a.initials || '').localeCompare(b.initials || '');
    });

    return filtered;
  }, [data, searchQuery, sortBy]);

  const totalItems = sortedTranslators.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const pagedTranslators = sortedTranslators.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const summary = data?.summary || {
    totalTranslators: 0,
    freeCount: 0,
    availableCount: 0,
    nearCapacityCount: 0,
    overloadedCount: 0,
    totalActiveRemainingHours: 0,
    averageUtilizationPercentage: 0
  };

  const getAvailabilityBadge = (status) => {
    switch (status) {
      case 'Free':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Free
          </span>
        );
      case 'Available':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
            Available
          </span>
        );
      case 'Near Capacity':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Near Capacity
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800 border border-red-300 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
            Overloaded
          </span>
        );
    }
  };

  const getCellStyle = (cell) => {
    if (cell.isWeekend) {
      return 'bg-slate-50 text-slate-300 border-slate-100';
    }
    switch (cell.dayState) {
      case 'Free':
        return 'bg-emerald-50/70 text-emerald-700 border-emerald-200 hover:bg-emerald-100';
      case 'Light':
        return 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100';
      case 'Optimal':
        return 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100';
      case 'Overloaded':
        return 'bg-red-100 text-red-800 border-red-300 font-extrabold hover:bg-red-200';
      default:
        return 'bg-slate-50 text-slate-500 border-slate-200';
    }
  };

  const formatShortDate = (dateStr) => {
    if (!dateStr) return 'Fully Booked';
    const d = new Date(dateStr + 'T00:00:00');
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip (Story #12) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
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
            Total Translators
          </span>
          <span className="text-2xl font-black mt-1 block">{summary.totalTranslators}</span>
          <span className={`text-[10px] mt-0.5 block ${
            statusFilter === 'All' ? 'text-indigo-200' : 'text-slate-400'
          }`}>
            Avg util: {summary.averageUtilizationPercentage}%
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setStatusFilter('FreeOrAvailable'); setCurrentPage(1); }}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            statusFilter === 'FreeOrAvailable'
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
          }`}
        >
          <span className={`text-[11px] font-bold block uppercase tracking-wider ${
            statusFilter === 'FreeOrAvailable' ? 'text-emerald-100' : 'text-emerald-600'
          }`}>
            🟢 Ready to Assign
          </span>
          <span className="text-2xl font-black mt-1 block">{summary.freeCount + summary.availableCount}</span>
          <span className={`text-[10px] mt-0.5 block ${
            statusFilter === 'FreeOrAvailable' ? 'text-emerald-100' : 'text-slate-400'
          }`}>
            {summary.freeCount} Free &bull; {summary.availableCount} Available
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setStatusFilter('Near Capacity'); setCurrentPage(1); }}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            statusFilter === 'Near Capacity'
              ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
          }`}
        >
          <span className={`text-[11px] font-bold block uppercase tracking-wider ${
            statusFilter === 'Near Capacity' ? 'text-amber-100' : 'text-amber-600'
          }`}>
            🟡 Near Capacity
          </span>
          <span className="text-2xl font-black mt-1 block">{summary.nearCapacityCount}</span>
          <span className={`text-[10px] mt-0.5 block ${
            statusFilter === 'Near Capacity' ? 'text-amber-100' : 'text-slate-400'
          }`}>
            80%–100% weekly load
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setStatusFilter('Overloaded'); setCurrentPage(1); }}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            statusFilter === 'Overloaded'
              ? 'bg-red-600 text-white border-red-600 shadow-xs'
              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
          }`}
        >
          <span className={`text-[11px] font-bold block uppercase tracking-wider ${
            statusFilter === 'Overloaded' ? 'text-red-100' : 'text-red-600'
          }`}>
            🔴 Overloaded
          </span>
          <span className="text-2xl font-black mt-1 block">{summary.overloadedCount}</span>
          <span className={`text-[10px] mt-0.5 block ${
            statusFilter === 'Overloaded' ? 'text-red-100' : 'text-slate-400'
          }`}>
            &gt;40h/wk scheduled
          </span>
        </button>

        <div className="p-4 rounded-2xl border border-slate-200 bg-white text-slate-800">
          <span className="text-[11px] font-bold block uppercase tracking-wider text-slate-400">
            Active Workload
          </span>
          <span className="text-2xl font-black mt-1 block text-indigo-700">
            {summary.totalActiveRemainingHours}h
          </span>
          <span className="text-[10px] mt-0.5 block text-slate-400">
            Remaining active hours
          </span>
        </div>
      </div>

      {/* Main Calendar Matrix Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Translator Calendar Availability Matrix
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                8h / day capacity
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Aggregated active project hours across a 14-day rolling schedule. Click any translator or day cell to inspect project load or assign work.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Week Navigation */}
            <div className="flex items-center bg-slate-100 rounded-xl p-1 border border-slate-200">
              <button
                type="button"
                onClick={() => shiftWindow(-7)}
                className="px-2.5 py-1 rounded-lg text-xs font-bold text-slate-700 hover:bg-white transition-colors cursor-pointer"
              >
                &larr; Prev
              </button>
              <button
                type="button"
                onClick={resetToCurrentWeek}
                className="px-2.5 py-1 rounded-lg text-xs font-bold text-indigo-700 hover:bg-white transition-colors cursor-pointer"
              >
                This Week
              </button>
              <button
                type="button"
                onClick={() => shiftWindow(7)}
                className="px-2.5 py-1 rounded-lg text-xs font-bold text-slate-700 hover:bg-white transition-colors cursor-pointer"
              >
                Next &rarr;
              </button>
            </div>

            {/* Search */}
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                placeholder="Search initials..."
                className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 w-36 sm:w-44"
              />
              <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>

            {/* Sort */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-600 bg-white outline-none font-semibold"
            >
              <option value="availableFirst">Sort: Most Available First</option>
              <option value="loadDesc">Sort: Highest Load First</option>
              <option value="initials">Sort: Initials (A–Z)</option>
            </select>
          </div>
        </div>

        {/* Legend Strip */}
        <div className="px-4 sm:px-5 py-2.5 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 text-[11px]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Capacity Legend:</span>
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-300" /> Free (0h)
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="w-3 h-3 rounded bg-teal-100 border border-teal-300" /> Light (&le;4h)
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="w-3 h-3 rounded bg-indigo-100 border border-indigo-300" /> Optimal (4–8h)
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="w-3 h-3 rounded bg-red-200 border border-red-400" /> Overloaded (&gt;8h)
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <span className="w-3 h-3 rounded bg-slate-100 border border-slate-200" /> Weekend
            </span>
          </div>
          {data?.windowStart && (
            <span className="font-bold text-slate-600">
              Window: {formatShortDate(data.windowStart)} &ndash; {formatShortDate(data.windowEnd)}
            </span>
          )}
        </div>

        {error && (
          <div className="m-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl font-semibold">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="py-16 text-center">
            <div className="w-7 h-7 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-xs text-slate-500 font-semibold">Aggregating translator active project hours...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider bg-slate-50/50">
                  <th className="py-3 px-3 sticky left-0 bg-slate-50 z-10 min-w-[145px]">Translator</th>
                  <th className="py-3 px-2.5 min-w-[115px]">Status</th>
                  <th className="py-3 px-2.5 min-w-[115px]">Weekly Load</th>
                  <th className="py-3 px-2.5 min-w-[85px]">Next Free</th>
                  {(data?.dates || []).map((d) => (
                    <th
                      key={d.date}
                      className={`py-2 px-1 text-center min-w-[46px] ${
                        d.isToday
                          ? 'bg-indigo-100/80 text-indigo-800 border-x border-indigo-200'
                          : d.isWeekend
                            ? 'bg-slate-100/70 text-slate-400'
                            : ''
                      }`}
                    >
                      <div className="leading-tight">{d.dayShort}</div>
                      <div className={`text-[11px] font-extrabold ${d.isToday ? 'text-indigo-700' : 'text-slate-700'}`}>
                        {d.dayNum}
                      </div>
                      <div className="text-[9px] font-medium text-slate-400">{d.monthShort}</div>
                    </th>
                  ))}
                  <th className="py-3 px-3 text-right min-w-[95px]">Assign</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {pagedTranslators.length === 0 ? (
                  <tr>
                    <td colSpan={4 + (data?.dates?.length || 14) + 1} className="py-12 text-center text-slate-400 text-xs">
                      No translators match the selected filter.
                    </td>
                  </tr>
                ) : (
                  pagedTranslators.map((tr) => (
                    <tr key={tr.translatorId} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-3 sticky left-0 bg-white z-10 border-r border-slate-100">
                        <button
                          type="button"
                          onClick={() => setSelectedTranslator(tr)}
                          className="flex items-center gap-2 text-left group cursor-pointer"
                        >
                          <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 font-extrabold text-[11px] flex items-center justify-center shrink-0 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                            {tr.initials}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 group-hover:text-indigo-700">{tr.initials}</div>
                            <div className="text-[10px] text-slate-400">
                              {tr.activeProjectsCount} proj &bull; {tr.totalActiveRemainingHours}h left
                            </div>
                          </div>
                        </button>
                      </td>

                      <td className="py-2.5 px-2.5">
                        {getAvailabilityBadge(tr.availabilityStatus)}
                      </td>

                      <td className="py-2.5 px-2.5">
                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-700 mb-1">
                          <span>{tr.next5WorkDaysHours}h / {tr.weeklyCapacityHours}h</span>
                          <span className={tr.utilizationPercentage > 100 ? 'text-red-600' : 'text-slate-500'}>
                            {tr.utilizationPercentage}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              tr.utilizationPercentage > 100
                                ? 'bg-red-500'
                                : tr.utilizationPercentage >= 80
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(100, tr.utilizationPercentage)}%` }}
                          />
                        </div>
                      </td>

                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                        {tr.isFreeToday ? (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            Today
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-slate-600">
                            {formatShortDate(tr.nextFreeDate)}
                          </span>
                        )}
                      </td>

                      {tr.calendar.map((cell) => (
                        <td key={cell.date} className={`p-1 text-center ${cell.isToday ? 'bg-indigo-50/40' : ''}`}>
                          <button
                            type="button"
                            disabled={cell.isWeekend}
                            onClick={() => setSelectedCell({ translator: tr, cell })}
                            className={`w-full py-1.5 px-0.5 rounded-lg border text-[10px] font-bold transition-all ${
                              cell.isWeekend ? 'cursor-default' : 'cursor-pointer'
                            } ${getCellStyle(cell)}`}
                          >
                            {cell.isWeekend ? '—' : `${cell.displayHours}h`}
                          </button>
                        </td>
                      ))}

                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onAssignToTranslator && onAssignToTranslator(tr.translatorId)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          + Assign
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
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

      {/* Translator Active Projects Detail Modal */}
      {selectedTranslator && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-100">
            <div className="p-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center">
                    {selectedTranslator.initials}
                  </span>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      Translator {selectedTranslator.initials} &mdash; Active Load
                    </h3>
                    <p className="text-xs text-slate-500">
                      {selectedTranslator.totalActiveRemainingHours}h remaining across {selectedTranslator.activeProjectsCount} active projects
                    </p>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTranslator(null)}
                className="w-8 h-8 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-sm flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 max-h-80 overflow-y-auto space-y-2.5">
              {selectedTranslator.activeProjects.length === 0 ? (
                <div className="py-8 text-center text-slate-500 text-xs">
                  <p className="font-bold text-emerald-700 text-sm mb-1">100% Free Capacity</p>
                  <p>No active incomplete projects assigned right now.</p>
                </div>
              ) : (
                selectedTranslator.activeProjects.map((ap) => (
                  <div key={ap.activityId} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-indigo-600">#{ap.projectNumber}</span>
                        <span className="font-bold text-slate-900 truncate">{ap.projectName}</span>
                        {ap.isOverdue && (
                          <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold">
                            Overdue
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{ap.activityName}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-extrabold text-slate-800">{ap.remainingHours}h left</div>
                      <div className="text-[10px] text-slate-400">
                        Due: {ap.dueDate || 'Unset'} &bull; {ap.effectiveProgress}%
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Next free slot: <strong className="text-slate-800">{selectedTranslator.isFreeToday ? 'Today' : formatShortDate(selectedTranslator.nextFreeDate)}</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedTranslator(null)}
                  className="px-3.5 py-1.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-white cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = selectedTranslator.translatorId;
                    setSelectedTranslator(null);
                    onAssignToTranslator && onAssignToTranslator(id);
                  }}
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  + Assign Activity
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Specific Day Cell Breakdown Modal */}
      {selectedCell && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-100">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900">
                  {selectedCell.translator.initials} &mdash; {selectedCell.cell.date}
                </h4>
                <p className="text-xs text-slate-500">
                  {selectedCell.cell.isPast ? 'Historical Logged Hours' : 'Projected Active Schedule'}:{' '}
                  <strong>{selectedCell.cell.displayHours}h</strong> ({selectedCell.cell.freeHours}h free of 8h)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCell(null)}
                className="w-7 h-7 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-600 text-xs font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-4 space-y-2 max-h-64 overflow-y-auto">
              {selectedCell.cell.projects.length === 0 ? (
                <p className="text-xs text-emerald-700 font-semibold py-4 text-center">
                  No scheduled hours on this date ({selectedCell.cell.freeHours}h available).
                </p>
              ) : (
                selectedCell.cell.projects.map((p, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                    <div className="min-w-0 pr-2">
                      <span className="font-bold text-indigo-600 mr-1.5">#{p.projectNumber}</span>
                      <span className="font-bold text-slate-800">{p.projectName}</span>
                      {p.isOverdue && (
                        <span className="ml-1.5 text-[10px] font-bold text-red-600">(Backlog)</span>
                      )}
                    </div>
                    <span className="font-extrabold text-slate-900 shrink-0">{p.hours}h</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
