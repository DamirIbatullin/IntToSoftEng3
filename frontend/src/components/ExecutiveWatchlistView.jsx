import { useState, useMemo } from 'react';

export default function ExecutiveWatchlistView({
  projects,
  onTogglePin,
  onOpenReassignModal,
  onSwitchToAllProjects
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [healthFilter, setHealthFilter] = useState('All');
  const [showPinPicker, setShowPinPicker] = useState(false);
  const [pinPickerSearch, setPinPickerSearch] = useState('');

  const pinnedProjects = useMemo(() => {
    return (projects || []).filter(p => p.pinned);
  }, [projects]);

  const unpinnedProjects = useMemo(() => {
    const q = pinPickerSearch.toLowerCase().trim();
    return (projects || [])
      .filter(p => !p.pinned)
      .filter(p => !q || p.name?.toLowerCase().includes(q) || p.id?.toString().includes(q) || p.translator?.toLowerCase().includes(q))
      .sort((a, b) => {
        const rank = (p) => (p.healthStatus === 'Delayed' ? 0 : p.healthStatus === 'At Risk' ? 1 : p.complexity === 'High' ? 2 : 3);
        return rank(a) - rank(b);
      });
  }, [projects, pinPickerSearch]);

  const filteredPinned = useMemo(() => {
    return pinnedProjects.filter(p => {
      if (healthFilter === 'AtRiskOrDelayed' && p.healthStatus !== 'At Risk' && p.healthStatus !== 'Delayed') {
        return false;
      }
      if (healthFilter === 'HighComplexity' && p.complexity !== 'High') {
        return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        p.id?.toString().includes(q) ||
        p.name?.toLowerCase().includes(q) ||
        p.translator?.toLowerCase().includes(q) ||
        p.chiefEditor?.toLowerCase().includes(q)
      );
    });
  }, [pinnedProjects, healthFilter, searchQuery]);

  const totalPinned = pinnedProjects.length;
  const avgProgress = totalPinned > 0
    ? (pinnedProjects.reduce((acc, p) => acc + parseFloat(p.effectiveProgress ?? p.progress ?? 0), 0) / totalPinned).toFixed(1)
    : '0.0';
  const criticalAlertCount = pinnedProjects.filter(p => p.healthStatus === 'Delayed' || p.healthStatus === 'At Risk').length;
  const totalOpenDefects = pinnedProjects.reduce((acc, p) => acc + (p.openDefectsCount || 0), 0);
  const totalRemainingHours = pinnedProjects.reduce((acc, p) => acc + parseFloat(p.remainingHoursEstimate || 0), 0).toFixed(1);

  const handlePinTopCritical = async () => {
    const candidates = unpinnedProjects.slice(0, 3);
    for (const proj of candidates) {
      await onTogglePin(proj, true);
    }
  };

  const renderHealthPill = (proj) => {
    if (proj.healthStatus === 'Delayed') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-800 border border-red-300">
          <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
          Delayed
        </span>
      );
    }
    if (proj.healthStatus === 'At Risk') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          At Risk
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        {proj.status === 'Completed' || proj.status === 'Approved' ? proj.status : 'On Track'}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Executive KPI Summary Strip (Story #14) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="p-4 rounded-2xl border border-indigo-600 bg-indigo-600 text-white shadow-xs">
          <span className="text-[11px] font-bold block uppercase tracking-wider text-indigo-100">
            📌 Pinned Critical
          </span>
          <span className="text-2xl font-black mt-1 block">{totalPinned}</span>
          <span className="text-[10px] mt-0.5 block text-indigo-200">
            Executive Watchlist items
          </span>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 bg-white text-slate-800">
          <span className="text-[11px] font-bold block uppercase tracking-wider text-slate-400">
            Avg Completion
          </span>
          <span className="text-2xl font-black mt-1 block text-emerald-700">{avgProgress}%</span>
          <span className="text-[10px] mt-0.5 block text-slate-400">
            Effective progress
          </span>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 bg-white text-slate-800">
          <span className="text-[11px] font-bold block uppercase tracking-wider text-rose-600">
            At Risk / Delayed
          </span>
          <span className="text-2xl font-black mt-1 block text-rose-700">{criticalAlertCount}</span>
          <span className="text-[10px] mt-0.5 block text-slate-400">
            Require executive attention
          </span>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 bg-white text-slate-800">
          <span className="text-[11px] font-bold block uppercase tracking-wider text-amber-600">
            Open Defects
          </span>
          <span className="text-2xl font-black mt-1 block text-amber-700">{totalOpenDefects}</span>
          <span className="text-[10px] mt-0.5 block text-slate-400">
            Across pinned projects
          </span>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 bg-white text-slate-800">
          <span className="text-[11px] font-bold block uppercase tracking-wider text-slate-400">
            Remaining Hours
          </span>
          <span className="text-2xl font-black mt-1 block text-indigo-700">{totalRemainingHours}h</span>
          <span className="text-[10px] mt-0.5 block text-slate-400">
            Estimated remaining effort
          </span>
        </div>
      </div>

      {/* Executive Watchlist Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Executive Watchlist &mdash; High-Priority Projects
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              High-level progress, SLA risk status, and editorial coverage for critical pinned projects.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowPinPicker(prev => !prev)}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              {showPinPicker ? 'Close Project Picker' : '+ Pin Critical Project'}
            </button>

            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search pinned..."
                className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 w-44"
              />
              <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>

            <select
              value={healthFilter}
              onChange={(e) => setHealthFilter(e.target.value)}
              className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-600 bg-white outline-none font-semibold"
            >
              <option value="All">All Pinned ({totalPinned})</option>
              <option value="AtRiskOrDelayed">At Risk / Delayed ({criticalAlertCount})</option>
              <option value="HighComplexity">High Complexity Only</option>
            </select>
          </div>
        </div>

        {/* Inline Quick-Pin Picker Drawer */}
        {showPinPicker && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <span className="text-xs font-bold text-slate-700">
                Select projects to pin to Executive Watchlist ({unpinnedProjects.length} available):
              </span>
              <input
                type="text"
                value={pinPickerSearch}
                onChange={(e) => setPinPickerSearch(e.target.value)}
                placeholder="Filter by #ID, name, translator..."
                className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs w-full sm:w-64 outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
              {unpinnedProjects.slice(0, 18).map((proj) => (
                <div
                  key={proj.projectId}
                  className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-indigo-600">#{proj.id}</span>
                      <span className="font-bold text-slate-900 truncate">{proj.name}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {proj.complexity} &bull; {proj.healthStatus || 'On Track'} &bull; {proj.translator}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTogglePin(proj, true)}
                    className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-600 hover:text-white text-indigo-700 border border-indigo-200 text-[11px] font-bold transition-colors shrink-0 cursor-pointer"
                  >
                    📌 Pin
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Executive Pinned Cards Grid */}
      {totalPinned === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
          <div className="text-3xl mb-2">📌</div>
          <h3 className="text-base font-extrabold text-slate-900">No High-Priority Projects Pinned Yet</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-5">
            Pin critical projects from the Watchlist or use the quick action below to monitor high-level progress, SLA risk, and velocity in one executive view.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {unpinnedProjects.length > 0 && (
              <button
                type="button"
                onClick={handlePinTopCritical}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Auto-Pin Top 3 Critical Projects
              </button>
            )}
            <button
              type="button"
              onClick={onSwitchToAllProjects}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
            >
              Browse All Projects Watchlist
            </button>
          </div>
        </div>
      ) : filteredPinned.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          No pinned projects match the active search or filter criteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPinned.map((project) => {
            const effProg = parseFloat(project.effectiveProgress ?? project.progress ?? 0);
            const setback = parseFloat(project.correctionSetbackPercentage || 0);

            return (
              <div
                key={project.projectId}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between gap-4"
              >
                <div>
                  {/* Card Top Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                          #{project.id}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded tracking-wide ${
                          project.complexity === 'High'
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : project.complexity === 'Medium'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}>
                          {(project.complexity || 'MEDIUM').toUpperCase()}
                        </span>
                        {renderHealthPill(project)}
                      </div>
                      <h3 className="text-base font-extrabold text-slate-900 mt-2">{project.name}</h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => onTogglePin(project, false)}
                      aria-label="Unpin from Executive Watchlist"
                      className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition-colors shrink-0 cursor-pointer"
                    >
                      📌 Pinned
                    </button>
                  </div>

                  {/* SLA Warning if applicable */}
                  {project.slaWarning && (
                    <div className={`mt-3 px-3 py-1.5 rounded-xl text-[11px] font-bold border ${
                      project.healthStatus === 'Delayed'
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}>
                      ⚠️ {project.slaWarning} &bull; Due: {project.dueDate || 'Not set'}
                    </div>
                  )}

                  {/* Progress Bar */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1.5">
                      <span>Effective Progress: {effProg.toFixed(1)}%</span>
                      <span className="text-slate-500">
                        {project.remainingHoursEstimate ?? 0}h remaining / {project.plannedHours}h
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden flex">
                      <div
                        className={`h-full transition-all duration-300 ${
                          project.status === 'Completed' || project.status === 'Approved' ? 'bg-emerald-500' : 'bg-indigo-600'
                        }`}
                        style={{ width: `${Math.min(100, effProg)}%` }}
                      />
                      {setback > 0 && (
                        <div
                          className="bg-amber-400 h-full opacity-85"
                          style={{
                            width: `${Math.min(100 - effProg, setback)}%`,
                            backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 3px, rgba(0,0,0,0.15) 3px, rgba(0,0,0,0.15) 6px)'
                          }}
                        />
                      )}
                    </div>
                  </div>
                </div>

                {/* Metadata Footer */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-3 text-slate-600">
                    <span>Translator: <strong className="text-slate-900">{project.translator}</strong></span>
                    <span>
                      CE: <strong className="text-slate-900">{project.chiefEditor || 'DD'}</strong>
                      {project.secondaryChiefEditor && (
                        <strong className="text-indigo-600"> + {project.secondaryChiefEditor}</strong>
                      )}
                    </span>
                    {project.openDefectsCount > 0 && (
                      <span className="text-red-600 font-bold">{project.openDefectsCount} open defects</span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenReassignModal(project)}
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer"
                  >
                    Reassign / Details &rarr;
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
