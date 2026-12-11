import { API_URL } from '../config';
import React, { useState, useEffect, useRef } from 'react';
import DailyLogModal from './DailyLogModal';
import TranslatorProjectDetail from './TranslatorProjectDetail';
import NotificationBell from './NotificationBell';
import Sidebar from './Sidebar';

export default function TranslatorDashboard({ userProfile, onLogout }) {
  const [activities, setActivities] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedActivityForLog, setSelectedActivityForLog] = useState(null);
  const [selectedProjectDetail, setSelectedProjectDetail] = useState(null);
  const [quickWorkInput, setQuickWorkInput] = useState('');
  const [quickWorkSuccess, setQuickWorkSuccess] = useState('');
  const [quickWorkError, setQuickWorkError] = useState('');
  const [overheadCategory, setOverheadCategory] = useState('Lunch');
  const [overheadHours, setOverheadHours] = useState('0.0');
  const [overheadSuccess, setOverheadSuccess] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;
  const searchTimeoutRef = useRef(null);

  // Ref to track currently selected activity ID synchronously (avoids stale closure bug when closing)
  const selectedActivityIdRef = useRef(
    localStorage.getItem('easyLangSelectedActivityId')
      ? parseInt(localStorage.getItem('easyLangSelectedActivityId'), 10)
      : null
  );

  useEffect(() => {
    fetchActivities('');
  }, []);

  const fetchActivities = async (query = '') => {
    const token = localStorage.getItem('easyLangToken');
    if (!token) return;

    try {
      setIsLoading(true);
      const url = query 
        ? `${API_URL}/api/projects/my-activities?search=${encodeURIComponent(query)}`
        : `${API_URL}/api/projects/my-activities`;

      const res = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (res.ok) {
        const data = await res.json();
        setActivities(data);

        // Restore or update selectedProjectDetail ONLY if an activity is currently active in localStorage / ref
        const savedId = localStorage.getItem('easyLangSelectedActivityId');
        const activeId = savedId ? parseInt(savedId, 10) : selectedActivityIdRef.current;

        if (activeId !== null && !isNaN(activeId)) {
          const matched = data.find(a => a.activityId === activeId);
          if (matched) {
            setSelectedProjectDetail(matched);
          }
        }
      }
    } catch (err) {
      console.error('Could not fetch activities', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearchQuery(val);

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      fetchActivities(val);
    }, 250);
  };

  const matchesActivitySearch = (act, rawQuery) => {
    if (!rawQuery || !rawQuery.trim()) return true;
    let q = rawQuery.trim().toLowerCase();
    if (q.startsWith('id ')) q = q.slice(3).trim();
    q = q.replace(/^#/, '');
    if (!q) return true;

    const pNum = String(act.projectNumber ?? '').toLowerCase();
    const aNum = String(act.activityNumber ?? '1').toLowerCase();
    const aNumPadded = aNum.length === 1 ? `0${aNum}` : aNum;
    const actId = String(act.activityId ?? '').toLowerCase();
    const combinedId = `${pNum}-${aNum}`;
    const combinedIdPadded = `${pNum}-${aNumPadded}`;
    const pName = String(act.projectName ?? '').toLowerCase();
    const aName = String(act.activityName ?? '').toLowerCase();

    // If query is numeric or ID format (e.g., "101", "101-1", "101-01")
    if (/^[\d-]+$/.test(q)) {
      return (
        pNum === q ||
        actId === q ||
        combinedId === q ||
        combinedIdPadded === q ||
        pNum.includes(q) ||
        combinedId.startsWith(q) ||
        combinedIdPadded.startsWith(q)
      );
    }

    // Direct substring match on Project Name, Activity Name, or ID
    if (pName.includes(q) || aName.includes(q) || combinedId.includes(q) || pNum.includes(q)) {
      return true;
    }

    // Multi-word token check: every word in the search query must appear in projectName, activityName, or ID
    const tokens = q.split(/[\s\-_]+/).filter(Boolean);
    const searchableText = `${pNum} ${combinedId} ${combinedIdPadded} ${pName} ${aName}`;
    return tokens.length > 0 && tokens.every(token => searchableText.includes(token));
  };

  const filteredActivities = activities.filter(act => matchesActivitySearch(act, searchQuery));

  // Featured activity prioritizes Revision Requested or In-Progress activities
  const featuredActivity =
    filteredActivities.find(a => a.status === 'Revision Requested') ||
    filteredActivities.find(a => parseFloat(a.cumulativeProgress || 0) < 100 && a.status !== 'In Review') ||
    filteredActivities[0] ||
    activities[0];

  const handleQuickAddWork = async (e) => {
    e.preventDefault();
    setQuickWorkError('');
    setQuickWorkSuccess('');

    if (!featuredActivity) {
      setQuickWorkError('No active project selected.');
      return;
    }

    const val = parseFloat(quickWorkInput);
    if (isNaN(val) || val <= 0) {
      setQuickWorkError('Please enter a valid percentage > 0.00%');
      return;
    }

    const currentCumulative = parseFloat(featuredActivity.cumulativeProgress || 0);
    if (currentCumulative + val > 100.001) {
      setQuickWorkError(`Exceeds 100%. Remaining allowed: ${(100 - currentCumulative).toFixed(2)}%`);
      return;
    }

    try {
      const token = localStorage.getItem('easyLangToken');
      const res = await fetch(`${API_URL}/api/activities/${featuredActivity.activityId}/daily-logs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          progressPercentage: parseFloat(val.toFixed(2)),
          notes: 'Daily quota record'
        })
      });

      const data = await res.json();
      if (res.ok) {
        setQuickWorkSuccess(`Recorded +${val.toFixed(2)}% successfully!`);
        setQuickWorkInput('');
        fetchActivities(searchQuery);
        setTimeout(() => setQuickWorkSuccess(''), 3000);
      } else {
        setQuickWorkError(data.error || 'Failed to log work.');
      }
    } catch (err) {
      setQuickWorkError('Failed to connect to backend.');
    }
  };

  const handleLogOverhead = (e) => {
    e.preventDefault();
    setOverheadSuccess(`Logged ${overheadHours}h to ${overheadCategory}`);
    setTimeout(() => setOverheadSuccess(''), 3000);
  };

  const handleOpenProjectDetail = (act) => {
    if (!act) return;
    if (act.activityId) {
      localStorage.setItem('easyLangSelectedActivityId', act.activityId.toString());
      selectedActivityIdRef.current = act.activityId;
    }
    setSelectedProjectDetail(act);
  };

  const handleCloseProjectDetail = () => {
    // Synchronously clear both localStorage and the ref BEFORE fetching so it never re-opens the activity
    localStorage.removeItem('easyLangSelectedActivityId');
    selectedActivityIdRef.current = null;
    setSelectedProjectDetail(null);
    fetchActivities(searchQuery);
  };

  const handleRefreshFromDetail = (newTotal, newRemainingHours) => {
    if (selectedActivityIdRef.current !== null && newTotal !== undefined && newTotal !== null) {
      setSelectedProjectDetail(prev => prev ? {
        ...prev,
        cumulativeProgress: parseFloat(newTotal),
        ...(newRemainingHours !== undefined && newRemainingHours !== null ? { remainingHoursEstimate: parseFloat(newRemainingHours) } : {})
      } : null);
    }
    fetchActivities(searchQuery);
  };

  const getActivityStatusPresentation = (act) => {
    const progress = parseFloat(act.cumulativeProgress || 0);
    const isCompleted = progress >= 100;
    const hasWork = act.logsCount > 0;

    if (act.status === 'Revision Requested') {
      return {
        label: 'Revision Requested',
        color: 'bg-red-50 text-red-700 border-red-200'
      };
    }
    if (act.status === 'In Review') {
      return {
        label: 'In Review',
        color: 'bg-purple-50 text-purple-700 border-purple-200'
      };
    }
    if (act.status === 'Approved') {
      return {
        label: 'Approved',
        color: 'bg-emerald-50 text-emerald-700 border-emerald-200'
      };
    }
    if (isCompleted || act.status === 'Completed') {
      return {
        label: 'Completed',
        color: 'bg-emerald-50 text-emerald-700 border-emerald-200'
      };
    }
    if (hasWork || act.status === 'In Progress') {
      return {
        label: 'In Progress',
        color: 'bg-indigo-50 text-indigo-700 border-indigo-200'
      };
    }
    return {
      label: 'Work entry missing',
      color: 'bg-amber-50 text-amber-700 border-amber-200'
    };
  };

  return (
    <div className="flex min-h-screen bg-[#f8fafc] font-sans text-slate-800">
      
      <Sidebar
        userProfile={userProfile}
        onLogout={onLogout}
        accentColor="indigo"
        activeId="workspace"
        onSelectNav={handleCloseProjectDetail}
        navItems={[
          {
            id: 'workspace',
            label: 'Translator Workspace',
            onClick: handleCloseProjectDetail,
            icon: (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
            )
          }
        ]}
      />

      {/* Main Workspace Body */}
      <div className="flex-1 w-full overflow-x-hidden p-4 sm:p-6 md:p-8 max-w-7xl">
        {selectedProjectDetail ? (
          <TranslatorProjectDetail 
            activity={selectedProjectDetail} 
            onBack={handleCloseProjectDetail}
            onRefreshActivities={handleRefreshFromDetail}
          />
        ) : (
          <>
            {/* Header matching Figma + Sprint 4 Automated Notifications */}
            <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
              <div>
                <h1 className="text-2xl sm:text-[28px] font-extrabold text-[#111827] tracking-tight">
                  Translator Workspace
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  Manage daily quotas, update workload, and submit Friday files for review
                </p>
              </div>

              <div className="flex items-center gap-3 self-start sm:self-auto">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-indigo-50/80 text-indigo-700 border border-indigo-200/80 shadow-2xs">
                  <svg className="w-4 h-4 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                  <span>Weekly status report due by Friday, 18:00</span>
                </div>

                {/* Story #10 Automated Notification Bell */}
                <NotificationBell
                  allowedProjectIds={Array.from(new Set(activities.map(a => a.projectId).filter(Boolean)))}
                  onOpenDailyLog={(actId) => {
                    const matched = activities.find(a => a.activityId === actId || a.activityId === parseInt(actId, 10));
                    if (matched) handleOpenProjectDetail(matched);
                  }}
                  onOpenProjectDetail={(actId) => {
                    const matched = activities.find(a => a.activityId === actId || a.activityId === parseInt(actId, 10));
                    if (matched) handleOpenProjectDetail(matched);
                  }}
                  onRefreshData={() => fetchActivities(searchQuery)}
                />
              </div>
            </header>

            {/* Story #10: Automated Missing Daily Progress Alert Banner */}
            {activities.filter(a => a.isMissingTodayLog && a.status !== 'Completed' && a.status !== 'Approved').length > 0 && (
              <div className="mb-6 p-4 rounded-2xl bg-amber-50/90 border-2 border-amber-300 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-xl bg-amber-200 text-amber-900 flex items-center justify-center font-bold text-base shrink-0 shadow-2xs">
                    ⚠️
                  </span>
                  <div>
                    <h3 className="text-xs sm:text-sm font-extrabold text-amber-900">
                      Automated Alert: Daily Progress Entry Missing ({activities.filter(a => a.isMissingTodayLog && a.status !== 'Completed' && a.status !== 'Approved').length} active {activities.filter(a => a.isMissingTodayLog && a.status !== 'Completed' && a.status !== 'Approved').length === 1 ? 'task' : 'tasks'})
                    </h3>
                    <p className="text-[11px] text-amber-800">
                      You haven't recorded today's work yet. Logging progress daily keeps automated project health and delivery forecasts accurate.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const firstMissing = activities.find(a => a.isMissingTodayLog && a.status !== 'Completed' && a.status !== 'Approved');
                    if (firstMissing) handleOpenProjectDetail(firstMissing);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs transition-colors shrink-0 cursor-pointer self-start sm:self-auto"
                >
                  View &amp; Log Daily Progress &rarr;
                </button>
              </div>
            )}

            {/* Live Search Bar (Story #4) */}
            <div className="mb-6">
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <input 
                  type="text" 
                  value={searchQuery}
                  onChange={handleSearchChange}
                  placeholder="Search projects by ID or name"
                  className="w-full pl-10 pr-10 py-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-2xs transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      fetchActivities('');
                    }}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* Top 2 Cards: Today Action Card & Overhead Activities Card */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
              
              {/* Card 1: Today / Action Needed (Featured Activity) */}
              <div className="lg:col-span-2 bg-white rounded-2xl border-2 border-indigo-500/80 p-5 sm:p-6 shadow-xs flex flex-col justify-between">
                {featuredActivity ? (
                  <>
                    <div>
                      <div className="flex items-center justify-between text-xs font-bold mb-1">
                        <span className="text-indigo-600 truncate">{featuredActivity.projectName}</span>
                        <span className="text-slate-500">ID {featuredActivity.projectNumber}-{featuredActivity.activityNumber}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                          Today / Action Needed
                        </h2>
                        {featuredActivity.status === 'Revision Requested' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-red-700 border border-red-200">
                            Revision Requested ({featuredActivity.openDefectsCount || 1} defect)
                          </span>
                        )}
                      </div>

                      {featuredActivity.latestDefectComment && featuredActivity.status === 'Revision Requested' && (
                        <div className="mb-3 p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                          <strong>Editor Feedback:</strong> "{featuredActivity.latestDefectComment}"
                        </div>
                      )}

                      {/* Dynamic Progress & Setback Bar (Story #9) */}
                      <div className="mb-4">
                        <div className="flex justify-between items-center text-xs font-semibold text-slate-600 mb-1.5">
                          <div className="flex items-center gap-1.5">
                            <span>Progress</span>
                            {parseFloat(featuredActivity.correctionSetbackPercentage || 0) > 0 && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                +{parseFloat(featuredActivity.correctionSetbackPercentage).toFixed(1)}% Correction Setback
                              </span>
                            )}
                          </div>
                          <span className="font-bold text-slate-900">
                            {parseFloat(featuredActivity.effectiveProgress || featuredActivity.cumulativeProgress || 0).toFixed(2)}%
                            {parseFloat(featuredActivity.correctionSetbackPercentage || 0) > 0 && (
                              <span className="text-slate-400 font-normal text-[11px] ml-1">
                                (Base: {parseFloat(featuredActivity.cumulativeProgress || 0).toFixed(1)}%)
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden flex">
                          <div 
                            className="bg-indigo-600 h-full transition-all duration-300"
                            style={{ width: `${Math.min(100, parseFloat(featuredActivity.effectiveProgress || featuredActivity.cumulativeProgress || 0))}%` }}
                          />
                          {parseFloat(featuredActivity.correctionSetbackPercentage || 0) > 0 && (
                            <div
                              className="bg-amber-400 h-full opacity-80"
                              style={{
                                width: `${Math.min(100 - (featuredActivity.effectiveProgress || 0), parseFloat(featuredActivity.correctionSetbackPercentage))}%`,
                                backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 5px, rgba(0,0,0,0.15) 5px, rgba(0,0,0,0.15) 10px)'
                              }}
                            />
                          )}
                        </div>
                        {parseFloat(featuredActivity.correctionSetbackPercentage || 0) > 0 && (
                          <div className="flex justify-between items-center text-[10px] text-amber-700 font-medium mt-1">
                            <span>⚠️ Rework required: Remaining hours increased to {featuredActivity.remainingHoursEstimate}h</span>
                            <span>Remaining: {parseFloat(featuredActivity.remainingPercentage || (100 - (featuredActivity.effectiveProgress || 0))).toFixed(1)}%</span>
                          </div>
                        )}
                      </div>

                      {/* Quick Inline Log: Today's Work */}
                      <form onSubmit={handleQuickAddWork} noValidate className="space-y-2 mb-4">
                        <label className="block text-xs font-bold text-slate-700">
                          Today's work
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <div className="relative flex-1">
                            <input 
                              type="text"
                              inputMode="decimal"
                              value={quickWorkInput}
                              onChange={(e) => {
                                const val = e.target.value.replace(',', '.');
                                if (val === '' || /^\d*(\.\d{0,2})?$/.test(val)) {
                                  setQuickWorkInput(val);
                                  setQuickWorkError('');
                                }
                              }}
                              className={`w-full px-4 py-2 text-sm border rounded-xl focus:ring-2 outline-none text-slate-900 ${
                                quickWorkError ? 'border-red-500 focus:ring-red-400 bg-red-50/50' : 'border-slate-200 focus:ring-indigo-500'
                              }`}
                            />
                            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs pointer-events-none">
                              %
                            </span>
                          </div>
                          <button 
                            type="submit"
                            className="px-4 py-2 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-bold rounded-xl shadow-xs transition-colors whitespace-nowrap"
                          >
                            + Add today's work
                          </button>
                        </div>

                        {quickWorkSuccess && (
                          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-xl font-semibold">
                            {quickWorkSuccess}
                          </div>
                        )}
                        {quickWorkError && (
                          <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl font-medium">
                            {quickWorkError}
                          </div>
                        )}
                      </form>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-slate-400 font-medium block">Weekly estimate reminder</span>
                        <span className="text-slate-800 font-semibold">
                          {(() => {
                            const fPlanned = parseFloat(featuredActivity.plannedHours) > 0 ? parseFloat(featuredActivity.plannedHours) : 28;
                            const fProgress = parseFloat(featuredActivity.cumulativeProgress || 0);
                            const fRawRem = fPlanned * Math.max(0, (100 - fProgress) / 100);
                            const fRoundedRem = Math.round(fRawRem * 2) / 2;
                            const fRemStr = Number.isInteger(fRoundedRem) ? fRoundedRem.toString() : fRoundedRem.toFixed(1);
                            return `Estimated remaining: ${fRemStr}h of ${fPlanned}h`;
                          })()}
                        </span>
                      </div>
                      <button 
                        type="button"
                        onClick={() => handleOpenProjectDetail(featuredActivity)}
                        className="text-indigo-600 hover:text-indigo-800 font-bold hover:underline"
                      >
                        Open activity &amp; Friday submission &rarr;
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="py-12 text-center text-slate-400 text-sm">
                    No active translation project assigned yet.
                  </div>
                )}
              </div>

              {/* Card 2: Overhead Tasks */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900 mb-1">Overhead Tasks</h2>
                  <p className="text-xs text-slate-500 mb-4">
                    Log non-billable time without leaving the workspace.
                  </p>

                  <form onSubmit={handleLogOverhead} noValidate className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                        <select 
                          value={overheadCategory}
                          onChange={(e) => setOverheadCategory(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none bg-white text-slate-800"
                        >
                          <option value="Lunch">Lunch</option>
                          <option value="Vacation">Vacation</option>
                          <option value="Illness">Illness</option>
                          <option value="Courses">Courses</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Hours</label>
                        <input 
                          type="text"
                          inputMode="decimal"
                          value={overheadHours}
                          onChange={(e) => setOverheadHours(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-slate-800"
                        />
                      </div>
                    </div>

                    {overheadSuccess && (
                      <p className="text-xs text-emerald-600 font-semibold">{overheadSuccess}</p>
                    )}

                    <button 
                      type="submit"
                      className="w-full py-2 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
                    >
                      + Log Overhead
                    </button>
                  </form>
                </div>

                <p className="text-[11px] text-slate-400 mt-4 italic">
                  Overhead tasks are tracked for internal payroll &amp; availability planning.
                </p>
              </div>
            </div>

            {/* My Projects Table (Matching Figma Image 1) */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">My Projects</h2>
                <span className="text-xs font-semibold text-slate-400">
                  {filteredActivities.length} total projects
                </span>
              </div>

              {isLoading ? (
                <div className="py-12 text-center text-slate-400 text-sm">
                  <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  Loading assigned projects...
                </div>
              ) : filteredActivities.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-sm">
                  {searchQuery ? `No projects found matching "${searchQuery}"` : 'No translation projects currently assigned to your account.'}
                </div>
              ) : (
                <>
                  <table className="w-full table-fixed text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                        <th className="py-3 px-4 w-[38%]">Project</th>
                        <th className="py-3 px-3 w-[14%]">Hours</th>
                        <th className="py-3 px-3 w-[18%]">Progress</th>
                        <th className="py-3 px-3 w-[16%]">Status</th>
                        <th className="py-3 px-4 w-[14%] text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredActivities
                        .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                        .map((act) => {
                        const baseProgress = parseFloat(act.cumulativeProgress || 0);
                        const setback = parseFloat(act.correctionSetbackPercentage || 0);
                        const effectiveProgress = parseFloat(act.effectiveProgress ?? Math.max(0, baseProgress - setback));
                        const isCompleted = effectiveProgress >= 100 && setback === 0;
                        const plannedTotal = parseFloat(act.plannedHours) > 0 ? parseFloat(act.plannedHours) : 28;
                        const remainingHrs = act.remainingHoursEstimate != null ? act.remainingHoursEstimate : Math.round(plannedTotal * (Math.max(0, 100 - effectiveProgress) / 100) * 2) / 2;
                        const { label: statusLabel, color: statusColor } = getActivityStatusPresentation(act);

                        return (
                          <tr key={act.activityId} className="hover:bg-slate-50/60 transition-colors">
                            <td className="py-3.5 px-4 min-w-0">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-xs font-bold text-indigo-600 shrink-0">
                                  #{act.projectNumber}-{act.activityNumber}
                                </span>
                                <p className="text-sm font-bold text-slate-900 truncate">{act.projectName}</p>
                              </div>
                              <div className="flex items-center gap-2 mt-0.5 min-w-0">
                                <span className="text-xs text-slate-400 truncate">
                                  {act.activityName || 'Translation Activity'}
                                </span>
                                {setback > 0 && (
                                  <span className="text-[10px] text-amber-700 font-bold shrink-0">
                                    +{setback.toFixed(0)}% setback
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="py-3.5 px-3 text-xs">
                              <div className="font-bold text-slate-900">{remainingHrs}h left</div>
                              <div className="text-[11px] text-slate-400">of {plannedTotal}h</div>
                            </td>

                            <td className="py-3.5 px-3">
                              <div className="space-y-1">
                                <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                                  <span>{effectiveProgress.toFixed(0)}%</span>
                                  {act.isMissingTodayLog && (
                                    <span className="text-[10px] text-amber-700 font-semibold">Log due</span>
                                  )}
                                </div>
                                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden flex">
                                  <div 
                                    className={`h-full ${isCompleted ? 'bg-emerald-500' : 'bg-indigo-600'}`}
                                    style={{ width: `${Math.min(100, effectiveProgress)}%` }}
                                  />
                                  {setback > 0 && (
                                    <div
                                      className="bg-amber-400 h-full opacity-80"
                                      style={{
                                        width: `${Math.min(100 - effectiveProgress, setback)}%`,
                                        backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 3px, rgba(0,0,0,0.15) 3px, rgba(0,0,0,0.15) 6px)'
                                      }}
                                    />
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="py-3.5 px-3">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusColor}`}>
                                {statusLabel}
                              </span>
                            </td>

                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => handleOpenProjectDetail(act)}
                                className="px-3 py-1.5 text-xs font-bold rounded-lg transition-colors border border-indigo-200 text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                              >
                                Open &rarr;
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {filteredActivities.length > pageSize && (
                    <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-medium">
                        Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredActivities.length)} of {filteredActivities.length}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                          disabled={currentPage === 1}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 font-bold text-slate-600 disabled:opacity-30 hover:bg-slate-50 cursor-pointer"
                        >
                          Prev
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCurrentPage((p) =>
                              Math.min(Math.ceil(filteredActivities.length / pageSize), p + 1)
                            )
                          }
                          disabled={currentPage >= Math.ceil(filteredActivities.length / pageSize)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 font-bold text-slate-600 disabled:opacity-30 hover:bg-slate-50 cursor-pointer"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </div>

      {/* Daily Work Log Modal (Two-Decimal Precision) */}
      {selectedActivityForLog && (
        <DailyLogModal
          activity={selectedActivityForLog}
          onClose={() => setSelectedActivityForLog(null)}
          onLogSuccess={() => {
            fetchActivities(searchQuery);
          }}
        />
      )}
    </div>
  );
}
