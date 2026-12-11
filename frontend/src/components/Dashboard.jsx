import React, { useState, useEffect } from 'react';
import NotificationBell from './NotificationBell';
import TranslatorAvailabilityView from './TranslatorAvailabilityView';
import TranslatorPerformanceView from './TranslatorPerformanceView';
import Sidebar from './Sidebar';
import TaskTransferWizardModal from './TaskTransferWizardModal';
import BillingExportView from './BillingExportView';

export default function Dashboard({ userProfile, onLogout }) {
  const [activeTab, setActiveTab] = useState('watchlist'); // 'watchlist' | 'availability' | 'performance' | 'billing'
  const [projects, setProjects] = useState([]);
  const [translatorsList, setTranslatorsList] = useState([]);
  const [chiefEditorsList, setChiefEditorsList] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [errors, setErrors] = useState({});
  const [statusFilter, setStatusFilter] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [isAttentionExpanded, setIsAttentionExpanded] = useState(false);
  const [isTriggeringAutomations, setIsTriggeringAutomations] = useState(false);
  const [automationToast, setAutomationToast] = useState('');
  const [delayDetection, setDelayDetection] = useState({
    risingCount: 0,
    flaggedCount: 0,
    alreadyDelayedCount: 0,
    aboutToDelayCount: 0,
    activities: []
  });
  const [isDelayBannerExpanded, setIsDelayBannerExpanded] = useState(false);
  const [flaggedDelayFilter, setFlaggedDelayFilter] = useState('All');
  const [transferWizard, setTransferWizard] = useState({ isOpen: false, fromTranslatorId: '', activityId: '' });
  const pageSize = 5;

  // Story #8: Reassign Editors Modal state
  const [reassignModalProject, setReassignModalProject] = useState(null);
  const [leadEditorInput, setLeadEditorInput] = useState('');
  const [secondaryEditorInput, setSecondaryEditorInput] = useState('');
  const [reassignmentNoteInput, setReassignmentNoteInput] = useState('');
  const [isSubmittingReassign, setIsSubmittingReassign] = useState(false);
  const [reassignFeedback, setReassignFeedback] = useState({ error: '', success: '' });

  const [formData, setFormData] = useState({
    name: '',
    dueDate: '',
    primaryTranslatorId: '',
    leadChiefEditorId: '',
    assistingTranslatorId: '',
    backupChiefEditorId: '',
    estimatedHours: '',
    reviewHours: '',
    complexityLevel: ''
  });

  useEffect(() => {
    fetchTranslators();
    fetchChiefEditors();
    fetchProjects();
    fetchDelayDetection();
  }, []);

  const fetchDelayDetection = async () => {
    try {
      const token = localStorage.getItem('easyLangToken');
      const res = await fetch('http://localhost:5156/api/automations/delay-detection?flaggedOnly=true', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setDelayDetection(data);
      }
    } catch (err) {
      console.error('Could not fetch delay detection metrics', err);
    }
  };

  const fetchTranslators = async () => {
    try {
      const res = await fetch('http://localhost:5156/api/employees/translators');
      if (res.ok) {
        const data = await res.json();
        setTranslatorsList(data);
      }
    } catch (err) {
      console.error('Could not fetch translators', err);
    }
  };

  const fetchChiefEditors = async () => {
    try {
      const res = await fetch('http://localhost:5156/api/employees/chief-editors');
      if (res.ok) {
        const data = await res.json();
        setChiefEditorsList(data);
      }
    } catch (err) {
      console.error('Could not fetch chief editors', err);
    }
  };

  const fetchProjects = async () => {
    try {
      const res = await fetch('http://localhost:5156/api/projects');
      if (res.ok) {
        const data = await res.json();
        setProjects(data);
      }
    } catch (err) {
      console.error('Could not fetch projects', err);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (name === 'complexityLevel') {
      const defaultEstimates = {
        Low: { est: '14', rev: '4' },
        Medium: { est: '28', rev: '7' },
        High: { est: '42', rev: '12' }
      };
      const defaults = defaultEstimates[value];
      setFormData(prev => ({
        ...prev,
        complexityLevel: value,
        estimatedHours: (!prev.estimatedHours || prev.estimatedHours === '14' || prev.estimatedHours === '28' || prev.estimatedHours === '42') && defaults ? defaults.est : prev.estimatedHours,
        reviewHours: (!prev.reviewHours || prev.reviewHours === '4' || prev.reviewHours === '7' || prev.reviewHours === '12') && defaults ? defaults.rev : prev.reviewHours
      }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const handleAddProject = async (e) => {
    e.preventDefault();
    
    const newErrors = {};
    if (!formData.name.trim()) {
      newErrors.name = 'Project title is required.';
    } else if (formData.name.length > 100) {
      newErrors.name = 'Project title cannot exceed 100 characters.';
    }
    
    if (!formData.dueDate) {
      newErrors.dueDate = 'Due date is required.';
    }

    if (!formData.primaryTranslatorId) {
      newErrors.primaryTranslatorId = 'Responsible translator is required.';
    }

    if (!formData.leadChiefEditorId) {
      newErrors.leadChiefEditorId = 'Lead Chief Editor is required.';
    }

    if (!formData.complexityLevel) {
      newErrors.complexityLevel = 'Complexity level is required.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    setErrors({});
    
    const randomProjectNumber = Math.floor(Math.random() * 90000) + 10000;

    const defaultHours = {
      Low: { est: 14, rev: 4 },
      Medium: { est: 28, rev: 7 },
      High: { est: 42, rev: 12 }
    }[formData.complexityLevel] || { est: 28, rev: 7 };

    const estimatedHours = formData.estimatedHours ? parseFloat(formData.estimatedHours) : defaultHours.est;
    const reviewHours = formData.reviewHours ? parseFloat(formData.reviewHours) : defaultHours.rev;
    
    const payload = {
      projectNumber: randomProjectNumber,
      name: formData.name.trim(),
      primaryTranslatorId: parseInt(formData.primaryTranslatorId),
      leadChiefEditorId: parseInt(formData.leadChiefEditorId),
      backupChiefEditorId: formData.backupChiefEditorId ? parseInt(formData.backupChiefEditorId) : null,
      complexityLevel: formData.complexityLevel,
      dueDate: formData.dueDate,
      estimatedHours: estimatedHours,
      reviewHours: reviewHours
    };

    try {
      const token = localStorage.getItem('easyLangToken');
      const response = await fetch('http://localhost:5156/api/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        setFormData({
          name: '',
          dueDate: '',
          primaryTranslatorId: '',
          leadChiefEditorId: '',
          assistingTranslatorId: '',
          backupChiefEditorId: '',
          estimatedHours: '',
          reviewHours: '',
          complexityLevel: ''
        });
        
        setIsModalOpen(false);
        fetchProjects();
        fetchChiefEditors();
      } else {
        console.error('Failed to create project');
      }
    } catch (err) {
      console.error('Error connecting to backend', err);
    }
  };

  // Story #8: Open Reassign Editors Modal
  const openReassignModal = (project) => {
    setReassignModalProject(project);
    setLeadEditorInput((project.chiefEditorId || 3).toString());
    setSecondaryEditorInput(project.secondaryChiefEditorId ? project.secondaryChiefEditorId.toString() : '');
    setReassignmentNoteInput(project.reassignmentNote || '');
    setReassignFeedback({ error: '', success: '' });
  };

  const closeReassignModal = () => {
    setReassignModalProject(null);
    setReassignFeedback({ error: '', success: '' });
  };

  const handleSaveReassignment = async (e) => {
    e.preventDefault();
    if (!reassignModalProject) return;

    const leadId = parseInt(leadEditorInput);
    const secId = secondaryEditorInput ? parseInt(secondaryEditorInput) : null;

    if (secId && secId === leadId) {
      setReassignFeedback({
        error: 'Temporary / Secondary Chief Editor must be different from the Lead Chief Editor.',
        success: ''
      });
      return;
    }

    setIsSubmittingReassign(true);
    setReassignFeedback({ error: '', success: '' });

    try {
      const token = localStorage.getItem('easyLangToken');
      const res = await fetch(`http://localhost:5156/api/projects/${reassignModalProject.projectId}/reassign-editor`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          chiefEditorId: leadId,
          secondaryChiefEditorId: secId,
          reassignmentNote: reassignmentNoteInput.trim() || null
        })
      });

      const data = await res.json();
      if (res.ok) {
        setReassignFeedback({
          error: '',
          success: data.message || 'Editor allocation and database permissions updated successfully!'
        });
        await fetchProjects();
        await fetchChiefEditors();
        setTimeout(() => {
          closeReassignModal();
        }, 900);
      } else {
        setReassignFeedback({ error: data.error || 'Failed to reassign editor.', success: '' });
      }
    } catch (err) {
      setReassignFeedback({ error: 'Network error connecting to backend.', success: '' });
    } finally {
      setIsSubmittingReassign(false);
    }
  };

  // Story #10 & Story #11: Manual Automation Trigger
  const handleRunAutomations = async () => {
    try {
      setIsTriggeringAutomations(true);
      const token = localStorage.getItem('easyLangToken');
      const [resLogs, resSync, resDelay] = await Promise.all([
        fetch('http://localhost:5156/api/automations/trigger-missing-log-check', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch('http://localhost:5156/api/automations/sync-project-statuses', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch('http://localhost:5156/api/automations/trigger-delay-detection', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);

      const logsData = await resLogs.json();
      const syncData = await resSync.json();
      const delayData = resDelay.ok ? await resDelay.json() : { risingCount: 0 };

      setAutomationToast(
        `Automations executed: ${logsData.alertsCreated ?? 0} missing log alert(s), ${syncData.projectsSynced ?? 0} project statuses synced, & ${delayData.risingCount ?? 0} delay risk flag(s)!`
      );
      await fetchProjects();
      await fetchDelayDetection();
      setTimeout(() => setAutomationToast(''), 6000);
    } catch (err) {
      console.error('Failed to trigger automations', err);
      setAutomationToast('Failed to connect to automation background service.');
      setTimeout(() => setAutomationToast(''), 5000);
    } finally {
      setIsTriggeringAutomations(false);
    }
  };

  // Story #14: Toggle Pin High-Priority Project
  const handleTogglePin = async (project, explicitState = null) => {
    const targetState = explicitState !== null ? explicitState : !project.pinned;
    try {
      const token = localStorage.getItem('easyLangToken');
      const res = await fetch(`http://localhost:5156/api/projects/${project.projectId}/pin`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ pinned: targetState })
      });

      if (res.ok) {
        const data = await res.json();
        setProjects(prev => prev.map(p =>
          p.projectId === project.projectId
            ? { ...p, pinned: data.pinned, pinnedAt: data.pinnedAt }
            : p
        ));
        if (data.message) {
          setAutomationToast(data.message);
          setTimeout(() => setAutomationToast(''), 4000);
        }
      }
    } catch (err) {
      console.error('Failed to toggle pin state', err);
    }
  };

  const pinnedCount = projects.filter(p => p.pinned).length;
  const onTrackCount = projects.filter(p => (p.healthStatus === 'On Track' || !p.healthStatus) && p.status !== 'Delayed').length;
  const atRiskCount = projects.filter(p => p.healthStatus === 'At Risk').length;
  const delayedCount = projects.filter(p => p.healthStatus === 'Delayed').length;
  const missingLogsCount = projects.filter(p => p.logsCount === 0 || p.status === 'Work entry missing').length;

  const filteredProjects = projects.filter(p => {
    let matchesStatus = true;
    if (statusFilter === 'All') matchesStatus = true;
    else if (statusFilter === 'Pinned') matchesStatus = !!p.pinned;
    else if (statusFilter === 'On Track') matchesStatus = p.healthStatus === 'On Track';
    else if (statusFilter === 'At Risk') matchesStatus = p.healthStatus === 'At Risk';
    else if (statusFilter === 'Delayed') matchesStatus = p.healthStatus === 'Delayed';
    else if (statusFilter === 'Missing Logs') matchesStatus = p.logsCount === 0 || p.status === 'Work entry missing';
    else matchesStatus = p.status === statusFilter;

    if (!matchesStatus) return false;

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      p.id?.toString().includes(q) ||
      p.name?.toLowerCase().includes(q) ||
      p.translator?.toLowerCase().includes(q) ||
      p.chiefEditor?.toLowerCase().includes(q) ||
      p.secondaryChiefEditor?.toLowerCase().includes(q)
    );
  });

  const attentionProjects = projects.filter(
    p => p.complexity === 'High' || p.status === 'In Review' || p.status === 'Revision Requested' || p.healthStatus === 'Delayed' || p.healthStatus === 'At Risk'
  );

  const totalProjects = filteredProjects.length;
  const totalPages = Math.max(1, Math.ceil(totalProjects / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalProjects);
  const currentProjects = filteredProjects.slice(startIndex, endIndex);

  const renderUnifiedStatusBadge = (project) => {
    const health = project.healthStatus || 'On Track';
    const editorialStatus = project.status || 'Pending Start';
    const setback = parseFloat(project.correctionSetbackPercentage || 0);

    // 1. Overdue / Delayed projects (Target due date passed and not 100% complete)
    if (health === 'Delayed') {
      return (
        <div className="flex flex-col items-start gap-0.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-300 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
            Delayed
          </span>
          <span className="text-[10px] font-bold text-red-600 whitespace-nowrap">
            {project.slaWarning || `Overdue by ${project.projectedDelayDays || 1} days`}
          </span>
        </div>
      );
    }

    // 2. Revision Requested / Correction Setback
    if (editorialStatus === 'Revision Requested') {
      return (
        <div className="flex flex-col items-start gap-0.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
            Revision Requested
          </span>
          {setback > 0 ? (
            <span className="text-[10px] font-bold text-amber-700 whitespace-nowrap">
              +{setback.toFixed(0)}% rework setback
            </span>
          ) : (
            <span className="text-[10px] text-slate-500 font-medium whitespace-nowrap">
              Awaiting translator fixes
            </span>
          )}
        </div>
      );
    }

    // 3. At Risk (due to velocity below target or deadline approaching)
    if (health === 'At Risk') {
      return (
        <div className="flex flex-col items-start gap-0.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            At Risk
          </span>
          <span className="text-[10px] font-bold text-amber-700 whitespace-nowrap">
            {project.slaWarning || 'Pace behind schedule'}
          </span>
        </div>
      );
    }

    // 4. In Review (Friday editorial review)
    if (editorialStatus === 'In Review') {
      return (
        <div className="flex flex-col items-start gap-0.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-300 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
            In Review
          </span>
          <span className="text-[10px] text-purple-700 font-medium whitespace-nowrap">
            Under review by Editor
          </span>
        </div>
      );
    }

    // 5. Approved / Completed
    if (editorialStatus === 'Approved' || editorialStatus === 'Completed') {
      return (
        <div className="flex flex-col items-start gap-0.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
            {editorialStatus}
          </span>
          <span className="text-[10px] text-emerald-700 font-medium whitespace-nowrap">
            100% completed
          </span>
        </div>
      );
    }

    // 6. Pending Start
    if (editorialStatus === 'Pending Start' || project.progress === 0) {
      return (
        <div className="flex flex-col items-start gap-0.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            Pending Start
          </span>
          <span className="text-[10px] text-slate-400 font-medium whitespace-nowrap">
            Awaiting first entry
          </span>
        </div>
      );
    }

    // 7. On Track
    return (
      <div className="flex flex-col items-start gap-0.5">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          On Track
        </span>
        {project.calculatedVelocity > 0 ? (
          <span className="text-[10px] text-slate-400 font-medium whitespace-nowrap">
            Vel: {project.calculatedVelocity}%/d
          </span>
        ) : (
          <span className="text-[10px] text-emerald-600 font-medium whitespace-nowrap">
            Pace on schedule
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-[#f8fafc] font-sans text-slate-800">
      
      <Sidebar
        userProfile={userProfile}
        onLogout={onLogout}
        accentColor="indigo"
        activeId={activeTab}
        onSelectNav={setActiveTab}
        navItems={[
          {
            id: 'watchlist',
            label: 'All Projects Watchlist',
            icon: (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
              </svg>
            )
          },
          {
            id: 'availability',
            label: 'Translator Availability',
            icon: (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            )
          },
          {
            id: 'performance',
            label: 'Translator Mistakes',
            icon: (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            )
          },
          {
            id: 'billing',
            label: 'Billing & Invoicing Export',
            icon: (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
              </svg>
            )
          }
        ]}
      />

      {/* Main Content */}
      <div className="flex-1 w-full overflow-x-hidden p-4 sm:p-6 md:p-8 max-w-7xl">
        
        {/* Header matching Figma Image 4 + Sprint 4/5 Navigation & Automations */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl sm:text-[28px] font-extrabold text-[#111827] tracking-tight">
                {activeTab === 'availability'
                  ? 'Translator Availability'
                  : activeTab === 'performance'
                    ? 'Translator Mistakes Overview'
                    : activeTab === 'billing'
                      ? 'Billing & Invoicing Export'
                      : (userProfile?.role === 'Department Manager' ? 'Department & Project Portal' : 'Project Manager Portal')}
              </h1>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase tracking-wider">
                {userProfile?.role || 'Project Manager'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {activeTab === 'availability'
                ? 'Aggregated active project hours and calendar capacity matrix per translator.'
                : activeTab === 'performance'
                  ? 'Historical translator mistake frequency and coaching priority overview.'
                  : activeTab === 'billing'
                    ? 'Export client-project billable hours and external invoice payloads.'
                    : 'Automated status synchronization, pinned priority watchlist, and predictive delay detection.'}
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            {/* Story #16 One-Click Task Transfer Quick Action */}
            <button
              type="button"
              onClick={() => setTransferWizard({ isOpen: true, fromTranslatorId: '', activityId: '' })}
              className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-bold text-xs flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
            >
              <span>⇄</span>
              <span>Transfer Tasks</span>
            </button>

            {/* Story #10 Automated Notification Bell */}
            <NotificationBell onRefreshData={fetchProjects} />

            {/* Story #10 & #11 Manual Trigger Button */}
            <button
              type="button"
              onClick={handleRunAutomations}
              disabled={isTriggeringAutomations}
              className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 font-bold text-xs flex items-center gap-2 shadow-2xs transition-colors cursor-pointer"
            >
              <span className={isTriggeringAutomations ? 'animate-spin' : ''}>⚡</span>
              <span>{isTriggeringAutomations ? 'Running Automations...' : 'Run Automations'}</span>
            </button>
          </div>
        </header>

        {/* Automation Execution Toast */}
        {automationToast && (
          <div className="mb-6 p-4 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-semibold flex items-center justify-between shadow-2xs animate-in fade-in">
            <div className="flex items-center gap-2.5">
              <span className="text-base">⚡</span>
              <span>{automationToast}</span>
            </div>
            <button
              type="button"
              onClick={() => setAutomationToast('')}
              className="text-indigo-400 hover:text-indigo-700 font-bold text-sm px-2 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {activeTab === 'availability' && (
          <TranslatorAvailabilityView
            onAssignToTranslator={(translatorId) => {
              setFormData(prev => ({ ...prev, primaryTranslatorId: String(translatorId) }));
              setIsModalOpen(true);
            }}
          />
        )}

        {activeTab === 'performance' && (
          <TranslatorPerformanceView
            onTransferTranslator={(tr) =>
              setTransferWizard({ isOpen: true, fromTranslatorId: tr.translatorId, activityId: '' })
            }
          />
        )}

        {activeTab === 'billing' && <BillingExportView />}

        {activeTab === 'watchlist' && (
          <>
        {/* Story #15: Delay Risk Alert Banner & Watchlist-style Flagged Activities Table */}
        {(delayDetection.activities?.length > 0 || delayDetection.flaggedCount > 0 || delayDetection.risingCount > 0) && (() => {
          const flaggedActivities = delayDetection.activities || [];
          const alreadyDelayedCount = delayDetection.alreadyDelayedCount ?? flaggedActivities.filter(a => a.isAlreadyDelayed).length;
          const aboutToDelayCount = delayDetection.aboutToDelayCount ?? flaggedActivities.filter(a => !a.isAlreadyDelayed).length;
          const visibleFlagged = flaggedActivities.filter(item => {
            if (flaggedDelayFilter === 'Already Delayed') return item.isAlreadyDelayed;
            if (flaggedDelayFilter === 'About to be Delayed') return !item.isAlreadyDelayed;
            return true;
          });

          const formatFlaggedDate = (dateStr) => {
            if (!dateStr) return 'Not set';
            const d = new Date(`${dateStr}T00:00:00`);
            if (isNaN(d.getTime())) return dateStr;
            return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
          };

          return (
            <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50/70 shadow-2xs overflow-hidden">
              <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-xl bg-amber-500 text-white font-black text-sm flex items-center justify-center shrink-0">
                    ⚠
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-amber-950">
                        Delay Risk Alert: {flaggedActivities.length} Flagged Activity(s)
                      </span>
                      {alreadyDelayedCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-extrabold">
                          {alreadyDelayedCount} Already Delayed
                        </span>
                      )}
                      {aboutToDelayCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-200/90 text-amber-950 text-[10px] font-extrabold">
                          {aboutToDelayCount} About to be Delayed
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      These activities are either past their deadline or taking longer than planned. Inspect the list or transfer tasks to keep delivery on track.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDelayBannerExpanded((p) => !p)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-bold hover:bg-amber-100 transition-colors cursor-pointer self-start sm:self-auto shrink-0"
                >
                  {isDelayBannerExpanded ? 'Hide Details' : 'Inspect Flagged Activities'}
                </button>
              </div>

              {isDelayBannerExpanded && (
                <div className="border-t border-amber-200 bg-white">
                  {/* Filter bar matching Watchlist card header style */}
                  <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/40">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setFlaggedDelayFilter('All')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border ${
                          flaggedDelayFilter === 'All'
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        All ({flaggedActivities.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFlaggedDelayFilter('Already Delayed')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border ${
                          flaggedDelayFilter === 'Already Delayed'
                            ? 'bg-red-600 text-white border-red-600'
                            : 'bg-white text-red-700 border-red-200 hover:bg-red-50'
                        }`}
                      >
                        🔴 Already Delayed ({alreadyDelayedCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFlaggedDelayFilter('About to be Delayed')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border ${
                          flaggedDelayFilter === 'About to be Delayed'
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50'
                        }`}
                      >
                        🟡 About to be Delayed ({aboutToDelayCount})
                      </button>
                    </div>
                    <span className="text-[11px] text-slate-500 font-medium">
                      Showing {visibleFlagged.length} of {flaggedActivities.length} flagged activities
                    </span>
                  </div>

                  {/* Watchlist-style Table */}
                  <div className="w-full overflow-x-auto max-h-96 overflow-y-auto">
                    <table className="w-full text-left border-collapse table-auto">
                      <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-100">
                        <tr className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                          <th className="py-2.5 px-3.5">Project &amp; Activity</th>
                          <th className="py-2.5 px-3.5">Translator</th>
                          <th className="py-2.5 px-3.5">Delay Status</th>
                          <th className="py-2.5 px-3.5">Workload</th>
                          <th className="py-2.5 px-3.5">Due Date</th>
                          <th className="py-2.5 px-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {visibleFlagged.length === 0 ? (
                          <tr>
                            <td colSpan="6" className="py-8 text-center text-xs text-slate-400">
                              No flagged activities match this filter.
                            </td>
                          </tr>
                        ) : (
                          visibleFlagged.map((item) => {
                            const isDelayed = !!item.isAlreadyDelayed;
                            const dueText = formatFlaggedDate(item.dueDate);
                            const dueSoonText = !isDelayed && item.daysUntilDue != null
                              ? (item.daysUntilDue === 0
                                  ? 'Due today'
                                  : `In ${item.daysUntilDue} day${item.daysUntilDue === 1 ? '' : 's'}`)
                              : null;

                            return (
                              <tr
                                key={item.activityId}
                                className={`transition-colors border-l-4 ${
                                  isDelayed
                                    ? 'border-l-red-500 bg-red-50/40 hover:bg-red-50/70'
                                    : 'border-l-amber-400 bg-amber-50/20 hover:bg-amber-50/50'
                                }`}
                              >
                                <td className="py-3 px-3.5">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs font-bold text-indigo-600">#{item.projectNumber}</span>
                                    <span className="text-xs sm:text-sm font-bold text-slate-900">{item.projectName}</span>
                                  </div>
                                  <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                                    <span>{item.activityName}</span>
                                    <span className="text-slate-300">&bull;</span>
                                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                                      {item.activityStatus}
                                    </span>
                                  </div>
                                </td>

                                <td className="py-3 px-3.5 whitespace-nowrap">
                                  <div className="text-xs font-bold text-slate-800">{item.translatorInitials}</div>
                                  {item.translatorFullName && (
                                    <div className="text-[10px] text-slate-500">{item.translatorFullName}</div>
                                  )}
                                </td>

                                <td className="py-3 px-3.5 whitespace-nowrap">
                                  {isDelayed ? (
                                    <div className="flex flex-col items-start gap-0.5">
                                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-800 border border-red-300">
                                        <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
                                        Already Delayed
                                      </span>
                                      <span className="text-[10px] font-semibold text-red-600">
                                        {item.delaySummary || 'Past due date'}
                                      </span>
                                    </div>
                                  ) : (
                                    <div className="flex flex-col items-start gap-0.5">
                                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                        About to be Delayed
                                      </span>
                                      <span className="text-[10px] font-semibold text-amber-700">
                                        {item.delaySummary || 'Taking longer than planned'}
                                      </span>
                                    </div>
                                  )}
                                </td>

                                <td className="py-3 px-3.5 whitespace-nowrap">
                                  <div className="text-xs font-bold text-slate-800">
                                    {item.currentRemainingHours}h left
                                  </div>
                                  <div className="text-[10px] text-slate-500">
                                    {item.loggedHours}h worked / {item.plannedHours}h planned
                                  </div>
                                </td>

                                <td className="py-3 px-3.5 text-xs whitespace-nowrap">
                                  <span
                                    className={
                                      isDelayed
                                        ? 'text-red-600 font-bold'
                                        : item.daysUntilDue != null && item.daysUntilDue <= 3
                                          ? 'text-amber-700 font-bold'
                                          : 'text-slate-700 font-medium'
                                    }
                                  >
                                    {dueText}
                                  </span>
                                  {isDelayed && (
                                    <span className="block text-[10px] text-red-500 font-bold">
                                      {item.daysOverdue > 0 ? `${item.daysOverdue}d overdue` : 'Overdue'}
                                    </span>
                                  )}
                                  {dueSoonText && (
                                    <span className="block text-[10px] text-amber-700 font-semibold">
                                      {dueSoonText}
                                    </span>
                                  )}
                                </td>

                                <td className="py-3 px-3.5 text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setTransferWizard({
                                        isOpen: true,
                                        fromTranslatorId: item.translatorId,
                                        activityId: item.activityId
                                      })
                                    }
                                    className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold transition-colors cursor-pointer"
                                  >
                                    ⇄ Transfer Task
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* Story #11 & Story #10: Automated Health & Compliance KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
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
              Total Projects
            </span>
            <span className="text-2xl font-black mt-1 block">{projects.length}</span>
            <span className={`text-[10px] mt-0.5 block ${
              statusFilter === 'All' ? 'text-indigo-200' : 'text-slate-400'
            }`}>
              All open workloads
            </span>
          </button>

          <button
            type="button"
            onClick={() => { setStatusFilter('On Track'); setCurrentPage(1); }}
            className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
              statusFilter === 'On Track'
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
            }`}
          >
            <span className={`text-[11px] font-bold block uppercase tracking-wider ${
              statusFilter === 'On Track' ? 'text-emerald-100' : 'text-emerald-600'
            }`}>
              🟢 On Track
            </span>
            <span className="text-2xl font-black mt-1 block">{onTrackCount}</span>
            <span className={`text-[10px] mt-0.5 block ${
              statusFilter === 'On Track' ? 'text-emerald-200' : 'text-slate-400'
            }`}>
              Meeting delivery pace
            </span>
          </button>

          <button
            type="button"
            onClick={() => { setStatusFilter('At Risk'); setCurrentPage(1); }}
            className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
              statusFilter === 'At Risk'
                ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
            }`}
          >
            <span className={`text-[11px] font-bold block uppercase tracking-wider ${
              statusFilter === 'At Risk' ? 'text-amber-100' : 'text-amber-600'
            }`}>
              🟡 At Risk
            </span>
            <span className="text-2xl font-black mt-1 block">{atRiskCount}</span>
            <span className={`text-[10px] mt-0.5 block ${
              statusFilter === 'At Risk' ? 'text-amber-200' : 'text-slate-400'
            }`}>
              Velocity below required
            </span>
          </button>

          <button
            type="button"
            onClick={() => { setStatusFilter('Delayed'); setCurrentPage(1); }}
            className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
              statusFilter === 'Delayed'
                ? 'bg-red-600 text-white border-red-600 shadow-xs'
                : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
            }`}
          >
            <span className={`text-[11px] font-bold block uppercase tracking-wider ${
              statusFilter === 'Delayed' ? 'text-red-100' : 'text-red-600'
            }`}>
              🔴 Delayed
            </span>
            <span className="text-2xl font-black mt-1 block">{delayedCount}</span>
            <span className={`text-[10px] mt-0.5 block ${
              statusFilter === 'Delayed' ? 'text-red-200' : 'text-slate-400'
            }`}>
              Overdue deadlines
            </span>
          </button>

          <button
            type="button"
            onClick={() => { setStatusFilter('Missing Logs'); setCurrentPage(1); }}
            className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
              statusFilter === 'Missing Logs'
                ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
            }`}
          >
            <span className={`text-[11px] font-bold block uppercase tracking-wider ${
              statusFilter === 'Missing Logs' ? 'text-orange-100' : 'text-orange-600'
            }`}>
              ⚠️ Missing Logs
            </span>
            <span className="text-2xl font-black mt-1 block">{missingLogsCount}</span>
            <span className={`text-[10px] mt-0.5 block ${
              statusFilter === 'Missing Logs' ? 'text-orange-200' : 'text-slate-400'
            }`}>
              No daily logs recorded
            </span>
          </button>
        </div>

        {/* Needs Attention Card (Interactive for Bottleneck / Editor Reassignment) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 mb-6 shadow-2xs">
          <div
            onClick={() => setIsAttentionExpanded(prev => !prev)}
            className="flex items-center justify-between text-xs sm:text-sm font-bold text-slate-900 cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <span className="text-amber-500">⚠️</span>
              <span>Needs Attention ({attentionProjects.length})</span>
              <span className="text-slate-400 font-normal">{isAttentionExpanded ? '▴' : '▾'}</span>
            </div>
            <span className="text-xs text-indigo-600 font-bold hover:underline">
              {isAttentionExpanded ? 'Hide Bottlenecks' : 'Review & Reassign Editors'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {attentionProjects.length} high-complexity or Friday review items may need temporary Chief Editor allocation this week.
          </p>

          {isAttentionExpanded && attentionProjects.length > 0 && (
            <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 max-h-60 overflow-y-auto">
              {attentionProjects.slice(0, 6).map((proj) => (
                <div key={proj.projectId} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-bold text-indigo-600 mr-2">#{proj.id}</span>
                    <span className="font-bold text-slate-900">{proj.name}</span>
                    <span className="text-slate-500 ml-2">
                      &bull; Lead CE: <strong>{proj.chiefEditor || 'DD'}</strong>
                      {proj.secondaryChiefEditor && (
                        <span className="text-indigo-600 font-bold"> + {proj.secondaryChiefEditor} (Temp)</span>
                      )}
                      {proj.remainingHoursEstimate != null && (
                        <span className="text-amber-700 font-bold"> &bull; Est. {proj.remainingHoursEstimate}h remaining</span>
                      )}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openReassignModal(proj)}
                    className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-lg border border-indigo-200 transition-colors shrink-0 self-start sm:self-center cursor-pointer"
                  >
                    Reassign / Share Editor
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Pinned Priority Projects Strip (Integrated directly on Watchlist page) */}
        <div className="bg-white rounded-2xl border border-amber-200/90 shadow-2xs overflow-hidden mb-6">
          <div className="px-4 sm:px-5 py-3.5 bg-amber-50/50 border-b border-amber-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm">📌</span>
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-900">
                Pinned Priority Projects ({pinnedCount})
              </h2>
            </div>
            <span className="text-[11px] text-slate-500">
              Pin or unpin projects using the pin button in the table below
            </span>
          </div>

          {pinnedCount === 0 ? (
            <div className="px-5 py-4 text-xs text-slate-400">
              No projects pinned yet. Click ☆ next to any project in the watchlist below to keep it highlighted here.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {projects
                .filter((p) => p.pinned)
                .map((proj) => (
                  <div
                    key={proj.projectId}
                    className="px-4 sm:px-5 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-2 hover:bg-amber-50/20 transition-colors text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleTogglePin(proj)}
                        aria-label="Unpin project"
                        className="w-6 h-6 rounded-lg bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center text-xs shrink-0 cursor-pointer hover:bg-amber-200 transition-colors"
                      >
                        📌
                      </button>
                      <span className="font-bold text-indigo-600 shrink-0">#{proj.id}</span>
                      <span className="font-bold text-slate-900 truncate">{proj.name}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          proj.healthStatus === 'Delayed'
                            ? 'bg-red-100 text-red-700'
                            : proj.healthStatus === 'At Risk'
                              ? 'bg-amber-100 text-amber-800'
                              : proj.healthStatus === 'Completed'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-indigo-50 text-indigo-700'
                        }`}
                      >
                        {proj.healthStatus || 'On Track'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 shrink-0">
                      <span>
                        TR: <strong className="text-slate-800">{proj.translator}</strong>
                      </span>
                      <span>
                        CE: <strong className="text-slate-800">{proj.chiefEditor || 'DD'}</strong>
                      </span>
                      <span>
                        Progress:{' '}
                        <strong className="text-slate-900">
                          {parseFloat(proj.effectiveProgress ?? proj.progress ?? 0).toFixed(0)}%
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => openReassignModal(proj)}
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold border border-indigo-200 transition-colors cursor-pointer"
                      >
                        Reassign CE
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>

        {/* Project Watchlist Card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden mb-8">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">Project Watchlist</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {projects.length} Active Projects Overview
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button 
                onClick={() => setIsModalOpen(true)}
                className="bg-[#4f46e5] hover:bg-[#4338ca] text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                + Create Project
              </button>

              <div className="relative">
                <input 
                  type="text" 
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search projects..." 
                  className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 w-44 sm:w-56"
                />
                <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
              </div>

              <select 
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-600 bg-white outline-none font-semibold"
              >
                <option value="All">Filter: All ({projects.length})</option>
                <option value="Pinned">📌 Pinned Only ({pinnedCount})</option>
                <option value="On Track">🟢 On Track ({onTrackCount})</option>
                <option value="At Risk">🟡 At Risk ({atRiskCount})</option>
                <option value="Delayed">🔴 Delayed ({delayedCount})</option>
                <option value="Missing Logs">⚠️ Missing Logs ({missingLogsCount})</option>
                <option value="In Review">In Review (Friday)</option>
                <option value="Revision Requested">Revision Requested</option>
                <option value="Approved">Approved</option>
                <option value="Pending Start">Pending Start</option>
              </select>
            </div>
          </div>

          {/* Table matching Figma with 5 per page + Story #8 Editor Allocation + Sprint 4 SLA */}
          <div className="w-full">
            <table className="w-full text-left border-collapse table-auto">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                  <th className="py-3 px-3.5">Project</th>
                  <th className="py-3 px-3.5">Translator</th>
                  <th className="py-3 px-3.5">Chief Editor(s)</th>
                  <th className="py-3 px-3.5 w-36">Progress (Story #9)</th>
                  <th className="py-3 px-3.5 min-w-[125px] whitespace-nowrap">Status</th>
                  <th className="py-3 px-3.5">Expected / Rem.</th>
                  <th className="py-3 px-3.5">Due Date</th>
                  <th className="py-3 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {currentProjects.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-12 text-center text-slate-400 text-xs">
                      No active projects found matching the filter.
                    </td>
                  </tr>
                ) : (
                  currentProjects.map((project, idx) => {
                    const formatDate = (dateStr) => {
                      if (!dateStr) return 'Not set';
                      const d = new Date(dateStr);
                      if (isNaN(d.getTime())) return dateStr;
                      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
                    };
                    const displayDate = formatDate(project.dueDate || project.createdAt);
                    const progressNum = parseFloat(project.progress != null ? project.progress : 0);
                    const effectiveProgress = parseFloat(project.effectiveProgress != null ? project.effectiveProgress : progressNum);
                    const setback = parseFloat(project.correctionSetbackPercentage || 0);

                    return (
                      <tr key={project.projectId || idx} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-3.5">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleTogglePin(project)}
                              aria-label={project.pinned ? 'Unpin project' : 'Pin project'}
                              className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs transition-colors shrink-0 cursor-pointer border ${
                                project.pinned
                                  ? 'bg-amber-100 border-amber-300 text-amber-800'
                                  : 'bg-slate-50 border-slate-200 text-slate-400 hover:text-amber-600 hover:border-amber-200'
                              }`}
                            >
                              {project.pinned ? '📌' : '☆'}
                            </button>
                            <span className="text-xs font-bold text-indigo-600">#{project.id}</span>
                            <span className="text-sm font-bold text-slate-900">{project.name}</span>
                            {(() => {
                              const delayFlag = delayDetection.activities.find(
                                (d) => d.projectId === project.projectId && (d.isFlagged || d.isRising)
                              );
                              if (!delayFlag) return null;
                              return (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                                    delayFlag.isAlreadyDelayed
                                      ? 'bg-red-100 text-red-700 border border-red-200'
                                      : 'bg-amber-100 text-amber-800 border border-amber-200'
                                  }`}
                                >
                                  {delayFlag.isAlreadyDelayed ? '🔴 Delayed' : '🟡 May Delay'}
                                </span>
                              );
                            })()}
                          </div>
                        </td>

                        <td className="py-3.5 px-3.5 text-xs font-medium text-slate-600">
                          {project.translator}
                        </td>

                        <td className="py-3.5 px-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-xs font-bold border border-slate-200">
                              {project.chiefEditor || 'DD'}
                            </span>
                            {project.secondaryChiefEditor && (
                              <span
                                className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-xs font-bold border border-indigo-200"
                              >
                                + {project.secondaryChiefEditor} (Temp)
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-3.5">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                              <span>{effectiveProgress.toFixed(0)}%</span>
                              {setback > 0 && (
                                <span className="text-[10px] text-amber-700 font-bold">
                                  +{setback.toFixed(0)}% Setback
                                </span>
                              )}
                            </div>
                            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden flex">
                              <div 
                                className={`h-full rounded-full transition-all duration-300 ${
                                  project.status === 'Completed' || project.status === 'Approved' ? 'bg-emerald-500' : 'bg-indigo-600'
                                }`}
                                style={{ width: `${Math.min(100, effectiveProgress)}%` }}
                              />
                              {setback > 0 && (
                                <div
                                  className="bg-amber-400 h-full opacity-85"
                                  style={{
                                    width: `${Math.min(100 - effectiveProgress, setback)}%`,
                                    backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 3px, rgba(0,0,0,0.15) 3px, rgba(0,0,0,0.15) 6px)'
                                  }}
                                />
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-3.5 min-w-[125px] whitespace-nowrap">
                          {renderUnifiedStatusBadge(project)}
                        </td>

                        <td className="py-3.5 px-3.5 text-xs font-bold text-slate-800 whitespace-nowrap">
                          <span>{project.plannedHours != null ? `${project.plannedHours}h` : (project.reviewHours != null ? `${project.reviewHours}h` : '28h')}</span>
                          {project.remainingHoursEstimate != null && (
                            <span className="block text-[10px] font-semibold text-indigo-600">
                              Rem: {project.remainingHoursEstimate}h ({parseFloat(project.remainingPercentage || (100 - effectiveProgress)).toFixed(0)}%)
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-3.5 text-xs font-medium whitespace-nowrap">
                          <span className={project.healthStatus === 'Delayed' ? 'text-red-600 font-bold' : 'text-slate-600'}>
                            {displayDate}
                          </span>
                          {project.healthStatus === 'Delayed' && (
                            <span className="block text-[10px] text-red-500 font-bold">Overdue</span>
                          )}
                        </td>

                        <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openReassignModal(project)}
                            className="text-xs font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer hover:underline"
                          >
                            [Reassign / Details &rarr;]
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer matching Figma exactly */}
          <div className="p-4 border-t border-slate-100 bg-white flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs text-slate-500 font-medium">
              Showing {totalProjects === 0 ? 0 : `${startIndex + 1}-${endIndex}`} of {totalProjects} projects
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-50 flex items-center justify-center text-xs font-bold transition-colors"
                aria-label="Previous page"
              >
                &lt;
              </button>

              {(() => {
                const getVisiblePages = () => {
                  if (totalPages <= 5) {
                    return Array.from({ length: totalPages }, (_, i) => i + 1);
                  }
                  let startPage = Math.min(currentPage, Math.max(1, totalPages - 4));
                  let endPage = Math.min(totalPages, startPage + 4);
                  if (endPage - startPage < 4) {
                    startPage = Math.max(1, endPage - 4);
                  }
                  const pages = [];
                  for (let i = startPage; i <= endPage; i++) {
                    pages.push(i);
                  }
                  return pages;
                };

                return getVisiblePages().map(pageNum => (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`w-8 h-8 rounded-lg text-xs font-bold transition-all flex items-center justify-center ${
                      currentPage === pageNum
                        ? 'bg-[#4f46e5] text-white shadow-xs'
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {pageNum}
                  </button>
                ));
              })()}

              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-50 flex items-center justify-center text-xs font-bold transition-colors"
                aria-label="Next page"
              >
                &gt;
              </button>
            </div>
          </div>
        </div>
          </>
        )}

      </div>

      {/* Story #8: Reassign Editors & Project Review Allocation Modal */}
      {reassignModalProject && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden my-auto border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            
            {/* Header */}
            <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 p-5 sm:p-6 text-white relative">
              <button
                type="button"
                onClick={closeReassignModal}
                className="absolute top-4 right-4 text-white/80 hover:text-white bg-white/10 hover:bg-white/20 rounded-full w-8 h-8 flex items-center justify-center transition-all"
              >
                ✕
              </button>
              <div className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/20 text-white mb-2">
                Story #8 &bull; Editorial Workload Allocation
              </div>
              <h3 className="text-xl font-bold tracking-tight">
                Reassign Chief Editors &amp; Share Review Load
              </h3>
              <p className="text-indigo-100 text-xs mt-1">
                Project #{reassignModalProject.id}: {reassignModalProject.name}
              </p>
            </div>

            <form onSubmit={handleSaveReassignment} noValidate className="p-5 sm:p-6 space-y-4">
              {reassignFeedback.error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl font-semibold">
                  {reassignFeedback.error}
                </div>
              )}
              {reassignFeedback.success && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-xl font-semibold">
                  {reassignFeedback.success}
                </div>
              )}

              {/* Project Summary Box */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="text-slate-400 block">Translator</span>
                  <strong className="text-slate-800">{reassignModalProject.translator}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Status &amp; Progress</span>
                  <strong className="text-slate-800">{reassignModalProject.status} ({parseFloat(reassignModalProject.progress || 0).toFixed(0)}%)</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Remaining Est.</span>
                  <strong className="text-indigo-700">
                    {reassignModalProject.remainingHoursEstimate != null ? `${reassignModalProject.remainingHoursEstimate}h` : 'Pending Friday'}
                  </strong>
                </div>
              </div>

              {/* Chief Editor Availability Overview */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Chief Editor Capacity &amp; Availability
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {chiefEditorsList.map((ce) => (
                    <div
                      key={ce.id}
                      onClick={() => {
                        if (ce.id.toString() !== leadEditorInput) {
                          setSecondaryEditorInput(ce.id.toString());
                        }
                      }}
                      className={`p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                        secondaryEditorInput === ce.id.toString()
                          ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-slate-900">{ce.initials}</span>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          ce.isFree
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}>
                          {ce.availabilityStatus}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1 truncate">
                        {ce.totalAssignedProjects} projects &bull; {ce.totalReviewHours}h
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Dropdown 1: Primary Lead Chief Editor */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Lead Chief Editor (Primary) <span className="text-red-500">*</span>
                </label>
                <select
                  value={leadEditorInput}
                  onChange={(e) => setLeadEditorInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-semibold border border-slate-200 rounded-xl bg-white text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {chiefEditorsList.map(ce => (
                    <option key={ce.id} value={ce.id}>
                      {ce.displayName} — {ce.availabilityStatus} ({ce.totalAssignedProjects} active projects)
                    </option>
                  ))}
                </select>
              </div>

              {/* Dropdown 2: Temporary / Secondary Chief Editor for Bottleneck Relief */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Temporary / Secondary Chief Editor (Bottleneck Relief)
                </label>
                <select
                  value={secondaryEditorInput}
                  onChange={(e) => setSecondaryEditorInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-semibold border border-indigo-200 rounded-xl bg-indigo-50/30 text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">None (Single Lead Editor only)</option>
                  {chiefEditorsList
                    .filter(ce => ce.id.toString() !== leadEditorInput)
                    .map(ce => (
                      <option key={ce.id} value={ce.id}>
                        {ce.displayName} — {ce.availabilityStatus} ({ce.totalAssignedProjects} projects)
                      </option>
                    ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Grants secondary editor database permissions (<code className="text-indigo-600">ProjectEditorAccess</code>) to review submissions, log defects, and toggle task status.
                </p>
              </div>

              {/* Reassignment Note */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Reassignment / Handover Note <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={reassignmentNoteInput}
                  onChange={(e) => setReassignmentNoteInput(e.target.value)}
                  placeholder="e.g., Temporary Friday bottleneck support for high-complexity legal review"
                  className="w-full px-3.5 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeReassignModal}
                  className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReassign}
                  className="px-5 py-2.5 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-bold rounded-xl shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {isSubmittingReassign ? 'Updating Allocation...' : 'Save Editor Allocation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create New Project matching Figma popup */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[620px] overflow-hidden my-auto border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            
            {/* Header */}
            <div className="p-6 pb-4">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">Create New Project</h2>
              <p className="text-xs text-slate-500 mt-1">Set up a new translation project and assign the core team.</p>
            </div>
            
            <form onSubmit={handleAddProject} className="p-6 pt-2 space-y-4" noValidate>
              
              {/* Row 1: Title and Due Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Project Title <span className="text-red-500">*</span>
                  </label>
                  <input 
                    type="text" 
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    className={`w-full px-3.5 py-2.5 border rounded-xl focus:ring-2 outline-none text-xs sm:text-sm ${
                      errors.name ? 'border-red-500 focus:ring-red-500 bg-red-50/50 text-red-900' : 'border-slate-200 focus:ring-indigo-500 text-slate-900'
                    }`}
                  />
                  {errors.name && <p className="mt-1 text-xs text-red-500 font-semibold">{errors.name}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Due Date <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input 
                      type="date" 
                      name="dueDate"
                      value={formData.dueDate}
                      onChange={handleInputChange}
                      className={`w-full px-3.5 py-2.5 border rounded-xl focus:ring-2 outline-none text-xs sm:text-sm bg-white ${
                        errors.dueDate ? 'border-red-500 focus:ring-red-500 bg-red-50/50 text-red-900' : 'border-slate-200 focus:ring-indigo-500 text-slate-800'
                      }`}
                    />
                  </div>
                  {errors.dueDate && <p className="mt-1 text-xs text-red-500 font-semibold">{errors.dueDate}</p>}
                </div>
              </div>

              {/* Row 2: Responsible Translator and Lead Chief Editor */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Responsible Translator <span className="text-red-500">*</span>
                  </label>
                  <select 
                    name="primaryTranslatorId"
                    value={formData.primaryTranslatorId}
                    onChange={handleInputChange}
                    className={`w-full px-3.5 py-2.5 border rounded-xl focus:ring-2 outline-none text-xs sm:text-sm bg-white ${
                      errors.primaryTranslatorId ? 'border-red-500 focus:ring-red-500 bg-red-50/50' : 'border-slate-200 focus:ring-indigo-500 text-slate-900'
                    }`}
                  >
                    <option value="" disabled>Select primary translator</option>
                    {translatorsList.map(t => (
                      <option key={t.id} value={t.id}>{t.initials} (Translator)</option>
                    ))}
                  </select>
                  {errors.primaryTranslatorId && <p className="mt-1 text-xs text-red-500 font-semibold">{errors.primaryTranslatorId}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Lead Chief Editor <span className="text-red-500">*</span>
                  </label>
                  <select 
                    name="leadChiefEditorId"
                    value={formData.leadChiefEditorId}
                    onChange={handleInputChange}
                    className={`w-full px-3.5 py-2.5 border rounded-xl focus:ring-2 outline-none text-xs sm:text-sm bg-white ${
                      errors.leadChiefEditorId ? 'border-red-500 focus:ring-red-500 bg-red-50/50' : 'border-slate-200 focus:ring-indigo-500 text-slate-700'
                    }`}
                  >
                    <option value="" disabled>Select lead reviewer</option>
                    {chiefEditorsList.length > 0 ? (
                      chiefEditorsList.map(ce => (
                        <option key={ce.id} value={ce.id}>{ce.displayName}</option>
                      ))
                    ) : (
                      <option value="3">DD (Chief Editor)</option>
                    )}
                  </select>
                  {errors.leadChiefEditorId && <p className="mt-1 text-xs text-red-500 font-semibold">{errors.leadChiefEditorId}</p>}
                </div>
              </div>

              {/* Row 3: Assisting Translators and Backup / Additional Chief Editor */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Assisting Translators
                  </label>
                  <select 
                    name="assistingTranslatorId"
                    value={formData.assistingTranslatorId}
                    onChange={handleInputChange}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs sm:text-sm bg-white text-slate-500"
                  >
                    <option value="">Optional</option>
                    {translatorsList.slice(0, 15).map(t => (
                      <option key={t.id} value={t.id}>{t.initials}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Backup / Secondary Chief Editor
                  </label>
                  <select 
                    name="backupChiefEditorId"
                    value={formData.backupChiefEditorId}
                    onChange={handleInputChange}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs sm:text-sm bg-white text-slate-500"
                  >
                    <option value="">Optional</option>
                    {chiefEditorsList.map(ce => (
                      <option key={ce.id} value={ce.id}>{ce.displayName}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 4: Estimated Hours & Review Hours */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Estimated Translation Hours
                  </label>
                  <div className="relative">
                    <input 
                      type="number" 
                      name="estimatedHours"
                      min="0"
                      value={formData.estimatedHours}
                      onChange={handleInputChange}
                      className="w-full px-3.5 py-2.5 pr-8 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs sm:text-sm text-slate-900"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs pointer-events-none">
                      h
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Review / Checking Hours
                  </label>
                  <div className="relative">
                    <input 
                      type="number" 
                      name="reviewHours"
                      min="0"
                      value={formData.reviewHours}
                      onChange={handleInputChange}
                      className="w-full px-3.5 py-2.5 pr-8 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs sm:text-sm text-slate-900"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs pointer-events-none">
                      h
                    </span>
                  </div>
                </div>
              </div>

              {/* Row 5: Complexity Level */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Complexity Level <span className="text-red-500">*</span>
                </label>
                <select 
                  name="complexityLevel"
                  value={formData.complexityLevel}
                  onChange={handleInputChange}
                  className={`w-full px-3.5 py-2.5 border rounded-xl focus:ring-2 outline-none text-xs sm:text-sm bg-white ${
                    errors.complexityLevel ? 'border-red-500 focus:ring-red-500 bg-red-50/50' : 'border-slate-200 focus:ring-indigo-500 text-slate-700'
                  }`}
                >
                  <option value="">Select complexity</option>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
                {errors.complexityLevel && <p className="mt-1 text-xs text-red-500 font-semibold">{errors.complexityLevel}</p>}
              </div>

              {/* Footer */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-5 py-2.5 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
                >
                  Continue
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Story #16: Task Transfer Wizard */}
      {transferWizard.isOpen && (
        <TaskTransferWizardModal
          key={`${transferWizard.fromTranslatorId}-${transferWizard.activityId}`}
          isOpen={transferWizard.isOpen}
          onClose={() => setTransferWizard({ isOpen: false, fromTranslatorId: '', activityId: '' })}
          translators={translatorsList}
          initialFromTranslatorId={transferWizard.fromTranslatorId}
          initialActivityId={transferWizard.activityId}
          onTransferSuccess={() => {
            fetchProjects();
            fetchDelayDetection();
          }}
        />
      )}
    </div>
  );
}
