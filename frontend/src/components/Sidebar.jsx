import React, { useState, useEffect } from 'react';

function getFallbackFullName(userProfile) {
  if (userProfile?.fullName) return userProfile.fullName;
  const initials = (userProfile?.initials || '').toUpperCase();
  const known = {
    DI: 'Damir Ibatullin',
    MZ: 'Madi Zhassymber',
    DD: 'Daniyar Dulat',
    ZA: 'Zhankerey Askaruly',
    KS: 'Kausar Serikova',
    AS: 'Assel Suleimenova',
    AU: 'Alsu Urazova',
    ER: 'Elena Romanova',
    BK: 'Beknur Kassymov',
    LO: 'Lola Omarova',
    MK2: 'Murat Kenzhin'
  };
  return known[initials] || `${userProfile?.role || 'Team Member'} (${initials || 'User'})`;
}

function getFallbackOccupation(userProfile) {
  if (userProfile?.occupation && userProfile.occupation !== 'Translation Specialist') {
    return userProfile.occupation;
  }
  const role = userProfile?.role || 'Employee';
  if (role === 'Translator') return 'Translator';
  return role;
}

export default function Sidebar({
  userProfile,
  onLogout,
  navItems = [],
  activeId,
  onSelectNav,
  accentColor = 'indigo'
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isProfileOpen) {
        setIsProfileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isProfileOpen]);

  const fullName = getFallbackFullName(userProfile);
  const occupation = getFallbackOccupation(userProfile);
  const initials = userProfile?.initials || 'U';

  const avatarClasses =
    accentColor === 'purple'
      ? 'bg-purple-500/20 text-purple-300 border-purple-400/30 hover:bg-purple-500/30'
      : 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30 hover:bg-indigo-500/30';

  return (
    <>
      <aside
        className={`${
          isExpanded ? 'w-60' : 'w-[68px]'
        } bg-[#111827] flex flex-col py-6 px-3 shadow-xl z-20 shrink-0 transition-[width] duration-300 ease-in-out overflow-hidden select-none`}
        aria-label="Primary Navigation"
      >
        {/* Hamburger Menu Toggle Button */}
        <div className="flex items-center mb-7 h-10">
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="w-11 h-10 shrink-0 bg-[#1f2937] hover:bg-[#374151] rounded-xl text-white transition-colors cursor-pointer flex items-center justify-center"
            aria-label={isExpanded ? 'Collapse Navigation' : 'Expand Navigation'}
            aria-expanded={isExpanded}
          >
            <svg
              className={`w-5 h-5 shrink-0 transition-transform duration-300 ${isExpanded ? 'rotate-90' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <span
            className={`text-sm font-extrabold tracking-tight text-white overflow-hidden whitespace-nowrap transition-all duration-300 ease-in-out ${
              isExpanded ? 'max-w-[140px] opacity-100 ml-3' : 'max-w-0 opacity-0 ml-0'
            }`}
          >
            EasyLang
          </span>
        </div>

        {/* Clickable User Initials Profile Button */}
        <button
          type="button"
          onClick={() => setIsProfileOpen(true)}
          aria-label="Open User Profile"
          className={`mb-6 h-11 w-full rounded-xl border transition-colors cursor-pointer flex items-center px-1.5 text-left ${avatarClasses}`}
        >
          <span className="font-bold text-xs shrink-0 w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
            {initials}
          </span>
          <div
            className={`min-w-0 overflow-hidden whitespace-nowrap transition-all duration-300 ease-in-out ${
              isExpanded ? 'max-w-[155px] opacity-100 ml-2.5' : 'max-w-0 opacity-0 ml-0'
            }`}
          >
            <div className="text-xs font-bold text-white truncate">{fullName}</div>
            <div className="text-[10px] text-slate-300 truncate">{occupation}</div>
          </div>
        </button>

        {/* Navigation Items: Icon-only when collapsed, smoothly slides out full label when expanded */}
        {navItems.length > 0 && (
          <nav className="flex flex-col gap-2 w-full" aria-label="Workspace Views">
            {navItems.map((item) => {
              const isActive = activeId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => (item.onClick ? item.onClick() : onSelectNav?.(item.id))}
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative w-full h-10 px-3 rounded-xl transition-colors duration-200 cursor-pointer flex items-center text-left ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <span className="w-5 h-5 shrink-0 flex items-center justify-center">
                    {item.icon}
                  </span>
                  <span
                    className={`text-xs font-semibold overflow-hidden whitespace-nowrap transition-all duration-300 ease-in-out ${
                      isExpanded ? 'max-w-[155px] opacity-100 ml-3' : 'max-w-0 opacity-0 ml-0'
                    }`}
                  >
                    {item.label}
                  </span>
                  {item.badge > 0 && (
                    <span
                      className={`transition-all duration-200 min-w-[16px] h-[16px] px-1 rounded-full bg-amber-400 text-slate-900 text-[9px] font-black flex items-center justify-center ${
                        isExpanded ? 'ml-auto' : 'absolute top-1 right-1'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {/* Logout at bottom */}
        <div className="mt-auto pt-4 w-full">
          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign Out"
            className="w-full h-10 px-3 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer flex items-center text-left"
          >
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
              />
            </svg>
            <span
              className={`text-xs font-semibold overflow-hidden whitespace-nowrap transition-all duration-300 ease-in-out ${
                isExpanded ? 'max-w-[140px] opacity-100 ml-3' : 'max-w-0 opacity-0 ml-0'
              }`}
            >
              Sign Out
            </span>
          </button>
        </div>
      </aside>

      {/* User Profile Popup Modal */}
      {isProfileOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsProfileOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-modal-title"
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#111827] px-6 py-5 flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 flex items-center justify-center font-extrabold text-base">
                  {initials}
                </div>
                <div>
                  <h2 id="profile-modal-title" className="text-base font-extrabold text-white">
                    {fullName}
                  </h2>
                  <p className="text-xs font-semibold text-indigo-300 mt-0.5">{occupation}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsProfileOpen(false)}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Close Profile"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Full Name
                  </div>
                  <div className="font-bold text-slate-900 mt-1">{fullName}</div>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Occupation
                  </div>
                  <div className="font-bold text-indigo-700 mt-1">{occupation}</div>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Initials
                  </div>
                  <div className="font-bold text-slate-900 mt-1">{initials}</div>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Employee ID
                  </div>
                  <div className="font-bold text-slate-900 mt-1">#{userProfile?.id || '—'}</div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsProfileOpen(false);
                    onLogout();
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 border border-red-200 transition-colors cursor-pointer"
                >
                  Sign Out
                </button>
                <button
                  type="button"
                  onClick={() => setIsProfileOpen(false)}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[#111827] hover:bg-slate-800 text-white transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
