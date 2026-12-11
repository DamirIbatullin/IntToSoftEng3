import { API_URL } from '../config';
import { useState, useEffect, useMemo } from 'react';

const CAPACITY_META = {
  Free: {
    label: 'Free',
    rank: 0,
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    dotClass: 'bg-emerald-500'
  },
  Available: {
    label: 'Available',
    rank: 1,
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
    dotClass: 'bg-teal-500'
  },
  'Near Capacity': {
    label: 'Near Capacity',
    rank: 2,
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
    dotClass: 'bg-amber-500'
  },
  Busy: {
    label: 'Busy',
    rank: 3,
    badgeClass: 'bg-red-100 text-red-800 border-red-300',
    dotClass: 'bg-red-600'
  }
};

function normalizeCapacityStatus(rawStatus) {
  if (!rawStatus) return 'Available';
  if (rawStatus === 'Overloaded' || rawStatus === 'Busy') return 'Busy';
  if (rawStatus === 'Near Capacity') return 'Near Capacity';
  if (rawStatus === 'Free') return 'Free';
  return 'Available';
}

function formatShortDueDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T00:00:00`);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

export default function TaskTransferWizardModal({
  isOpen,
  onClose,
  translators = [],
  initialFromTranslatorId = '',
  initialActivityId = '',
  onTransferSuccess
}) {
  const [fromTranslatorId, setFromTranslatorId] = useState(
    initialFromTranslatorId ? String(initialFromTranslatorId) : ''
  );
  const [toTranslatorId, setToTranslatorId] = useState('');
  const [reason, setReason] = useState('');
  const [openTasksData, setOpenTasksData] = useState(null);
  const [selectedActivityIds, setSelectedActivityIds] = useState([]);
  const [availabilityMap, setAvailabilityMap] = useState({});
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(false);
  const [replacementFilter, setReplacementFilter] = useState('All'); // 'All' | 'Free' | 'Available' | 'Near Capacity' | 'Busy'
  const [replacementSearch, setReplacementSearch] = useState('');
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ error: '', success: '' });

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    const loadAvailability = async () => {
      setIsLoadingAvailability(true);
      try {
        const token = localStorage.getItem('easyLangToken');
        const res = await fetch(
          `${API_URL}/api/management/translator-availability?days=14&dailyCapacityHours=8`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (res.ok && !cancelled) {
          const data = await res.json();
          const map = {};
          (data.translators || []).forEach((tr) => {
            map[String(tr.translatorId)] = tr;
          });
          setAvailabilityMap(map);
        }
      } catch (err) {
        console.error('Could not load translator availability:', err);
      } finally {
        if (!cancelled) setIsLoadingAvailability(false);
      }
    };

    loadAvailability();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !fromTranslatorId) return;

    let cancelled = false;
    const fetchOpenTasks = async () => {
      setIsLoadingTasks(true);
      setFeedback({ error: '', success: '' });
      try {
        const token = localStorage.getItem('easyLangToken');
        const res = await fetch(
          `${API_URL}/api/management/translators/${fromTranslatorId}/open-tasks`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (res.ok && !cancelled) {
          const data = await res.json();
          setOpenTasksData(data);
          const allIds = (data.tasks || []).map((t) => t.activityId);
          const targetId = initialActivityId ? Number(initialActivityId) : null;
          if (targetId && allIds.includes(targetId) && String(initialFromTranslatorId) === String(fromTranslatorId)) {
            setSelectedActivityIds([targetId]);
          } else {
            setSelectedActivityIds(allIds);
          }
        } else if (!cancelled) {
          setFeedback({ error: 'Could not load open tasks for this translator.', success: '' });
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setFeedback({ error: 'Network error loading open tasks.', success: '' });
        }
      } finally {
        if (!cancelled) setIsLoadingTasks(false);
      }
    };

    fetchOpenTasks();
    return () => {
      cancelled = true;
    };
  }, [isOpen, fromTranslatorId, initialActivityId, initialFromTranslatorId]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const enrichedReplacements = useMemo(() => {
    const list = translators
      .filter((t) => String(t.id) !== String(fromTranslatorId))
      .map((t) => {
        const avail = availabilityMap[String(t.id)];
        const capacityLabel = normalizeCapacityStatus(avail?.availabilityStatus);
        return {
          id: t.id,
          initials: t.initials || avail?.initials || 'TR',
          fullName: t.fullName || avail?.fullName || '',
          capacityLabel,
          totalActiveRemainingHours: avail?.totalActiveRemainingHours ?? 0,
          activeActivitiesCount: avail?.activeActivitiesCount ?? 0,
          utilizationPercentage: avail?.utilizationPercentage ?? 0,
          hasAvailabilityData: !!avail
        };
      });

    list.sort((a, b) => {
      const rankA = CAPACITY_META[a.capacityLabel]?.rank ?? 9;
      const rankB = CAPACITY_META[b.capacityLabel]?.rank ?? 9;
      if (rankA !== rankB) return rankA - rankB;
      if (a.utilizationPercentage !== b.utilizationPercentage) {
        return a.utilizationPercentage - b.utilizationPercentage;
      }
      return (a.initials || '').localeCompare(b.initials || '');
    });

    return list;
  }, [translators, fromTranslatorId, availabilityMap]);

  const statusCounts = useMemo(() => {
    const counts = { All: enrichedReplacements.length, Free: 0, Available: 0, 'Near Capacity': 0, Busy: 0 };
    enrichedReplacements.forEach((tr) => {
      if (counts[tr.capacityLabel] !== undefined) {
        counts[tr.capacityLabel] += 1;
      }
    });
    return counts;
  }, [enrichedReplacements]);

  const filteredReplacements = useMemo(() => {
    const q = replacementSearch.toLowerCase().trim();
    return enrichedReplacements.filter((tr) => {
      if (replacementFilter !== 'All' && tr.capacityLabel !== replacementFilter) {
        return false;
      }
      if (!q) return true;
      return (
        tr.initials?.toLowerCase().includes(q) ||
        tr.fullName?.toLowerCase().includes(q)
      );
    });
  }, [enrichedReplacements, replacementFilter, replacementSearch]);

  const selectedReplacement = useMemo(
    () => enrichedReplacements.find((tr) => String(tr.id) === String(toTranslatorId)) || null,
    [enrichedReplacements, toTranslatorId]
  );

  const selectedTasks = useMemo(() => {
    if (!openTasksData?.tasks) return [];
    const selectedSet = new Set(selectedActivityIds);
    return openTasksData.tasks.filter((t) => selectedSet.has(t.activityId));
  }, [openTasksData, selectedActivityIds]);

  const selectedRemainingHours = useMemo(
    () => Math.round(selectedTasks.reduce((sum, t) => sum + (Number(t.remainingHoursEstimate) || 0), 0) * 10) / 10,
    [selectedTasks]
  );

  const selectedPreservedHours = useMemo(
    () => Math.round(selectedTasks.reduce((sum, t) => sum + (Number(t.preservedLoggedHours) || 0), 0) * 10) / 10,
    [selectedTasks]
  );

  if (!isOpen) return null;

  const toggleTaskSelection = (activityId) => {
    setSelectedActivityIds((prev) =>
      prev.includes(activityId)
        ? prev.filter((id) => id !== activityId)
        : [...prev, activityId]
    );
  };

  const handleSelectAllTasks = () => {
    if (!openTasksData?.tasks) return;
    setSelectedActivityIds(openTasksData.tasks.map((t) => t.activityId));
  };

  const handleClearAllTasks = () => {
    setSelectedActivityIds([]);
  };

  const handleConfirmTransfer = async (e) => {
    e.preventDefault();
    if (!fromTranslatorId || !toTranslatorId) {
      setFeedback({ error: 'Please select both source and replacement translators.', success: '' });
      return;
    }
    if (openTasksData && openTasksData.openTasksCount === 0) {
      setFeedback({ error: 'This translator has no open tasks to transfer.', success: '' });
      return;
    }
    if (selectedActivityIds.length === 0) {
      setFeedback({ error: 'Please select at least one task to transfer.', success: '' });
      return;
    }

    setIsSubmitting(true);
    setFeedback({ error: '', success: '' });

    try {
      const token = localStorage.getItem('easyLangToken');
      const res = await fetch(`${API_URL}/api/management/transfer-tasks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          fromTranslatorId: parseInt(fromTranslatorId, 10),
          toTranslatorId: parseInt(toTranslatorId, 10),
          activityIds: selectedActivityIds,
          reason: reason.trim() || null
        })
      });

      const data = await res.json();
      if (res.ok) {
        setFeedback({
          error: '',
          success: data.message || 'Selected tasks transferred successfully!'
        });
        if (onTransferSuccess) onTransferSuccess(data);
      } else {
        setFeedback({ error: data.error || 'Failed to transfer tasks.', success: '' });
      }
    } catch (err) {
      console.error(err);
      setFeedback({ error: 'Network error while transferring tasks.', success: '' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="transfer-wizard-title"
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#111827] px-6 py-4 flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider">
                Task Reassignment
              </span>
            </div>
            <h2 id="transfer-wizard-title" className="text-lg font-extrabold text-white mt-1">
              Task Transfer Wizard
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close Wizard"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleConfirmTransfer} className="p-6 overflow-y-auto space-y-5">
          {/* Step 1: Source Translator */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              1. From Translator
            </label>
            <select
              value={fromTranslatorId}
              onChange={(e) => {
                const nextFrom = e.target.value;
                setFromTranslatorId(nextFrom);
                if (!nextFrom) {
                  setOpenTasksData(null);
                  setSelectedActivityIds([]);
                }
                if (String(toTranslatorId) === String(nextFrom)) {
                  setToTranslatorId('');
                }
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-indigo-500"
              required
            >
              <option value="">Select source translator...</option>
              {translators.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.initials} {t.fullName ? `— ${t.fullName}` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Step 2: Replacement Translator Picker with Capacity Status & Filtering */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  2. Choose Replacement Translator
                </span>
                {selectedReplacement && (
                  <span className="text-[11px] font-semibold text-indigo-700 mt-0.5 block">
                    Selected: <strong>{selectedReplacement.initials}</strong>
                    {selectedReplacement.fullName ? ` (${selectedReplacement.fullName})` : ''} &bull;{' '}
                    {selectedReplacement.capacityLabel}
                  </span>
                )}
              </div>
              {isLoadingAvailability && (
                <span className="text-[11px] text-slate-400 font-medium">Checking capacity...</span>
              )}
            </div>

            {!fromTranslatorId ? (
              <div className="py-3 text-center text-xs text-slate-400 bg-white rounded-lg border border-slate-200">
                Select a source translator first to pick a replacement.
              </div>
            ) : (
              <>
                {/* Filter Pills + Search */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {['All', 'Free', 'Available', 'Near Capacity', 'Busy'].map((statusKey) => {
                      const isActive = replacementFilter === statusKey;
                      return (
                        <button
                          key={statusKey}
                          type="button"
                          onClick={() => setReplacementFilter(statusKey)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {statusKey} ({statusCounts[statusKey] ?? 0})
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative">
                    <input
                      type="text"
                      value={replacementSearch}
                      onChange={(e) => setReplacementSearch(e.target.value)}
                      placeholder="Filter by initials or name..."
                      className="pl-7 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500 w-full sm:w-48"
                    />
                    <svg
                      className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                </div>

                {/* Replacement Translator List */}
                <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 bg-white rounded-lg border border-slate-200">
                  {filteredReplacements.length === 0 ? (
                    <div className="py-5 text-center text-xs text-slate-400">
                      No replacement translators match this filter.
                    </div>
                  ) : (
                    filteredReplacements.map((tr) => {
                      const isSelected = String(toTranslatorId) === String(tr.id);
                      const meta = CAPACITY_META[tr.capacityLabel] || CAPACITY_META.Available;
                      return (
                        <button
                          key={tr.id}
                          type="button"
                          onClick={() => setToTranslatorId(String(tr.id))}
                          className={`w-full px-3 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-indigo-50/90 ring-1 ring-inset ring-indigo-500'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? 'border-indigo-600 bg-indigo-600 text-white'
                                  : 'border-slate-300 bg-white'
                              }`}
                            >
                              {isSelected && (
                                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                              )}
                            </span>
                            <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-800 font-extrabold text-[11px] flex items-center justify-center shrink-0">
                              {tr.initials}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">
                                {tr.initials}
                                {tr.fullName ? ` — ${tr.fullName}` : ''}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {tr.hasAvailabilityData
                                  ? `${tr.totalActiveRemainingHours}h active • ${tr.activeActivitiesCount} open task${tr.activeActivitiesCount === 1 ? '' : 's'}`
                                  : 'Workload loading...'}
                              </div>
                            </div>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${meta.badgeClass}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                            {meta.label}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                {selectedReplacement?.capacityLabel === 'Busy' && (
                  <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-[11px] text-red-700 font-semibold">
                    Note: {selectedReplacement.initials} is currently marked <strong>Busy</strong> (above weekly capacity). You can still assign tasks or pick a Free / Available translator above.
                  </div>
                )}
              </>
            )}
          </div>

          {/* Step 3: Select Tasks to Transfer */}
          {fromTranslatorId && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-slate-800">
                    3. Choose Tasks to Transfer
                  </span>
                  {openTasksData && openTasksData.openTasksCount > 0 && (
                    <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
                      {selectedTasks.length} of {openTasksData.openTasksCount} selected &bull; {selectedRemainingHours}h left
                    </span>
                  )}
                </div>

                {openTasksData && openTasksData.openTasksCount > 0 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleSelectAllTasks}
                      className="px-2 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-bold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={handleClearAllTasks}
                      className="px-2 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>

              {isLoadingTasks ? (
                <div className="py-4 text-center text-xs text-slate-500 font-medium">
                  Loading open tasks...
                </div>
              ) : openTasksData && openTasksData.openTasksCount === 0 ? (
                <div className="py-3 text-center text-xs text-slate-500">
                  No open tasks found for <strong>{openTasksData.initials}</strong>.
                </div>
              ) : openTasksData ? (
                <>
                  <div className="max-h-48 overflow-y-auto divide-y divide-slate-200/80 bg-white rounded-lg border border-slate-200">
                    {openTasksData.tasks.map((task) => {
                      const isChecked = selectedActivityIds.includes(task.activityId);
                      const dueFormatted = formatShortDueDate(task.dueDate);
                      return (
                        <label
                          key={task.activityId}
                          className={`px-3 py-2.5 flex items-center justify-between gap-3 text-xs cursor-pointer transition-colors ${
                            isChecked ? 'bg-indigo-50/40 hover:bg-indigo-50/70' : 'hover:bg-slate-50 opacity-75'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleTaskSelection(task.activityId)}
                              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 shrink-0 cursor-pointer"
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                                <span className="truncate">
                                  #{task.projectNumber} {task.projectName}
                                </span>
                                {task.isOverdue && (
                                  <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-extrabold shrink-0">
                                    Overdue
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {task.activityName} &bull; {task.status}
                                {dueFormatted ? ` • Due ${dueFormatted}` : ''}
                              </div>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="font-bold text-slate-800">{task.remainingHoursEstimate}h left</div>
                            <div className="text-[10px] text-emerald-700 font-semibold">
                              {task.preservedLoggedHours}h logged (preserved)
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900">
                    <span className="font-bold shrink-0">Billing Safe:</span>
                    <span>
                      <strong>{selectedPreservedHours}h</strong> of historical daily logs on the selected task(s) will remain
                      attributed to <strong>{openTasksData.initials}</strong> for accurate invoicing while active
                      ownership shifts immediately.
                    </span>
                  </div>
                </>
              ) : null}
            </div>
          )}

          {/* Optional Reason */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Transfer Reason (Optional)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Rebalancing workload to keep delivery on schedule"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {feedback.error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
              {feedback.error}
            </div>
          )}
          {feedback.success && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
              {feedback.success}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              {feedback.success ? 'Done' : 'Cancel'}
            </button>
            {!feedback.success && (
              <button
                type="submit"
                disabled={
                  isSubmitting ||
                  !fromTranslatorId ||
                  !toTranslatorId ||
                  selectedActivityIds.length === 0 ||
                  openTasksData?.openTasksCount === 0
                }
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
              >
                {isSubmitting
                  ? 'Transferring...'
                  : `Transfer ${selectedActivityIds.length} Selected Task${selectedActivityIds.length === 1 ? '' : 's'}`}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
