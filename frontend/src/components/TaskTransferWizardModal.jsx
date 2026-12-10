import React, { useState, useEffect } from 'react';

export default function TaskTransferWizardModal({
  isOpen,
  onClose,
  translators = [],
  initialFromTranslatorId = '',
  onTransferSuccess
}) {
  const [fromTranslatorId, setFromTranslatorId] = useState(
    initialFromTranslatorId ? String(initialFromTranslatorId) : ''
  );
  const [toTranslatorId, setToTranslatorId] = useState('');
  const [reason, setReason] = useState('');
  const [openTasksData, setOpenTasksData] = useState(null);
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ error: '', success: '' });

  useEffect(() => {
    if (isOpen) {
      setFromTranslatorId(initialFromTranslatorId ? String(initialFromTranslatorId) : '');
      setToTranslatorId('');
      setReason('');
      setFeedback({ error: '', success: '' });
      setOpenTasksData(null);
    }
  }, [isOpen, initialFromTranslatorId]);

  useEffect(() => {
    if (!isOpen || !fromTranslatorId) {
      setOpenTasksData(null);
      return;
    }

    const fetchOpenTasks = async () => {
      setIsLoadingTasks(true);
      setFeedback({ error: '', success: '' });
      try {
        const token = localStorage.getItem('easyLangToken');
        const res = await fetch(
          `http://localhost:5156/api/management/translators/${fromTranslatorId}/open-tasks`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (res.ok) {
          const data = await res.json();
          setOpenTasksData(data);
        } else {
          setFeedback({ error: 'Could not load open tasks for this translator.', success: '' });
        }
      } catch (err) {
        console.error(err);
        setFeedback({ error: 'Network error loading open tasks.', success: '' });
      } finally {
        setIsLoadingTasks(false);
      }
    };

    fetchOpenTasks();
  }, [isOpen, fromTranslatorId]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const availableReplacements = translators.filter(
    (t) => String(t.id) !== String(fromTranslatorId)
  );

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

    setIsSubmitting(true);
    setFeedback({ error: '', success: '' });

    try {
      const token = localStorage.getItem('easyLangToken');
      const res = await fetch('http://localhost:5156/api/management/transfer-tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          fromTranslatorId: parseInt(fromTranslatorId, 10),
          toTranslatorId: parseInt(toTranslatorId, 10),
          reason: reason.trim() || null
        })
      });

      const data = await res.json();
      if (res.ok) {
        setFeedback({
          error: '',
          success: data.message || 'Tasks transferred successfully!'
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
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#111827] px-6 py-4 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider">
                One-Click Reassignment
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
          {/* Step 1 & 2 Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                1. From Underperforming Translator
              </label>
              <select
                value={fromTranslatorId}
                onChange={(e) => setFromTranslatorId(e.target.value)}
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

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                2. To Replacement Translator
              </label>
              <select
                value={toTranslatorId}
                onChange={(e) => setToTranslatorId(e.target.value)}
                disabled={!fromTranslatorId}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-white outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-400"
                required
              >
                <option value="">Select replacement translator...</option>
                {availableReplacements.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.initials} {t.fullName ? `— ${t.fullName}` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Open Tasks Preview & Billing Preservation Notice */}
          {fromTranslatorId && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-800">
                  Open Tasks to Transfer
                </span>
                {openTasksData && (
                  <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
                    {openTasksData.openTasksCount} Open &bull; {openTasksData.totalRemainingHours}h Remaining
                  </span>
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
                  <div className="max-h-44 overflow-y-auto divide-y divide-slate-200/80 bg-white rounded-lg border border-slate-200">
                    {openTasksData.tasks.map((task) => (
                      <div key={task.activityId} className="px-3 py-2 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate">
                            #{task.projectNumber} {task.projectName}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {task.activityName} &bull; Status: {task.status}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-bold text-slate-800">{task.remainingHoursEstimate}h left</div>
                          <div className="text-[10px] text-emerald-700 font-semibold">
                            {task.preservedLoggedHours}h logged (preserved)
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900">
                    <span className="font-bold shrink-0">Billing Safe:</span>
                    <span>
                      <strong>{openTasksData.totalPreservedLoggedHours}h</strong> of historical daily logs will remain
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
              Mitigation Reason (Optional)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Rising expected hours & repeated terminology defects — mitigating deadline risk"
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
                disabled={isSubmitting || !fromTranslatorId || !toTranslatorId || openTasksData?.openTasksCount === 0}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
              >
                {isSubmitting ? 'Transferring...' : 'Confirm One-Click Transfer'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
