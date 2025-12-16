import React, { useState, useEffect } from 'react';
import { auth } from './services/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Prescriber } from './components/Prescriber';
import { Tutor } from './components/Tutor';
import { WIZFeed } from './components/WIZFeed';
import { Settings as SettingsPage, UserSettings } from './components/Settings';
import { PrescriptionBuilder } from './components/PrescriptionBuilder';
import { FeedbackModal } from './components/FeedbackModal';
import { Auth } from './components/Auth';
import { AppMode, Region } from './types';
import { Activity, BookOpen, Pill, ShieldPlus, Radio, MessageSquare, Settings, FileText, Loader2, User as UserIcon } from 'lucide-react';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  
  const [mode, setMode] = useState<AppMode>(AppMode.PRESCRIBER);
  const [showFeedback, setShowFeedback] = useState(false);
  const [tutorQuery, setTutorQuery] = useState('');

  // Load Settings from LocalStorage or default
  const [settings, setSettings] = useState<UserSettings>(() => {
    const saved = localStorage.getItem('drugwiz-settings');
    return saved ? JSON.parse(saved) : {
      defaultRegion: Region.HARARE,
      theme: 'light',
      notifications: true
    };
  });

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      // Security Check: Only allow access if email is verified
      if (currentUser && currentUser.emailVerified) {
        setUser(currentUser);
        
        // Optional: Auto-save doc name if profile exists
        if (currentUser.displayName) {
            localStorage.setItem('drugwiz-doc-name', currentUser.displayName);
        }
      } else {
        // If unverified or not logged in, treat as null (Auth component will handle login/verification flow)
        setUser(null);
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Handle Theme Change Side-Effects
  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    
    if (settings.theme === 'system') {
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      root.classList.add(systemTheme);
    } else {
      root.classList.add(settings.theme);
    }
  }, [settings.theme]);

  const handleSaveSettings = (newSettings: UserSettings) => {
    setSettings(newSettings);
    localStorage.setItem('drugwiz-settings', JSON.stringify(newSettings));
  };

  const handleNavigateToTutor = (query: string) => {
    setTutorQuery(query);
    setMode(AppMode.TUTOR);
  };

  // Auth Guard
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <Loader2 className="animate-spin text-brand-navy dark:text-blue-500" size={40} />
      </div>
    );
  }

  if (!user) {
    return <Auth />;
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col font-sans text-slate-900 dark:text-slate-100 transition-colors duration-300">
      
      {/* Top Navbar */}
      <header className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 sticky top-0 z-50 transition-colors duration-300">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-brand-navy rounded-lg flex items-center justify-center text-white shadow-sm">
              <ShieldPlus size={20} />
            </div>
            <div className="hidden xs:block">
              <h1 className="text-xl font-bold tracking-tight text-brand-navy dark:text-white leading-none">DrugWIZ</h1>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wider">Zimbabwe EDLIZ Assistant</span>
            </div>
          </div>
          
          <div className="flex items-center gap-2 md:gap-4">
             {/* Navigation */}
             <nav className="flex gap-1 bg-slate-100 dark:bg-slate-700 p-1 rounded-lg">
                <button
                onClick={() => setMode(AppMode.PRESCRIBER)}
                className={`flex items-center gap-2 px-2 md:px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                    mode === AppMode.PRESCRIBER 
                    ? 'bg-white dark:bg-slate-600 text-brand-navy dark:text-white shadow-sm' 
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
                title="Prescriber"
                >
                <Pill size={16} />
                <span className="hidden md:inline">Prescribe</span>
                </button>
                <button
                onClick={() => setMode(AppMode.RX_BUILDER)}
                className={`flex items-center gap-2 px-2 md:px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                    mode === AppMode.RX_BUILDER
                    ? 'bg-white dark:bg-slate-600 text-brand-navy dark:text-white shadow-sm' 
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
                title="Write Rx"
                >
                <FileText size={16} />
                <span className="hidden md:inline">Write Rx</span>
                </button>
                <button
                onClick={() => {
                    setTutorQuery(''); 
                    setMode(AppMode.TUTOR);
                }}
                className={`flex items-center gap-2 px-2 md:px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                    mode === AppMode.TUTOR 
                    ? 'bg-white dark:bg-slate-600 text-brand-navy dark:text-white shadow-sm' 
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
                title="Tutor"
                >
                <BookOpen size={16} />
                <span className="hidden md:inline">Tutor</span>
                </button>
                <button
                onClick={() => setMode(AppMode.WIZFEED)}
                className={`flex items-center gap-2 px-2 md:px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                    mode === AppMode.WIZFEED 
                    ? 'bg-white dark:bg-slate-600 text-brand-navy dark:text-white shadow-sm' 
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
                title="WIZFeed"
                >
                <Radio size={16} />
                <span className="hidden md:inline">WIZFeed</span>
                </button>
                <button
                onClick={() => setMode(AppMode.SETTINGS)}
                className={`flex items-center gap-2 px-2 md:px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                    mode === AppMode.SETTINGS 
                    ? 'bg-white dark:bg-slate-600 text-brand-navy dark:text-white shadow-sm' 
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
                title="Settings"
                >
                <Settings size={16} />
                </button>
             </nav>
             
             {/* User Profile Teaser */}
             <div className="hidden md:flex items-center gap-2 border-l border-slate-200 dark:border-slate-600 pl-4">
                 <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden border border-slate-300 dark:border-slate-600">
                    {user.photoURL ? (
                        <img src={user.photoURL} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                           <UserIcon size={16} />
                        </div>
                    )}
                 </div>
             </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-5xl mx-auto p-4 sm:p-6">
        {mode === AppMode.PRESCRIBER && (
          <Prescriber 
            defaultRegion={settings.defaultRegion} 
            onNavigateToTutor={handleNavigateToTutor}
          />
        )}
        {mode === AppMode.RX_BUILDER && (
          <PrescriptionBuilder isStandalone={true} />
        )}
        {mode === AppMode.TUTOR && <Tutor initialQuery={tutorQuery} />}
        {mode === AppMode.WIZFEED && <WIZFeed />}
        {mode === AppMode.SETTINGS && (
          <SettingsPage 
             settings={settings} 
             onSave={handleSaveSettings} 
             onOpenFeedback={() => setShowFeedback(true)}
          />
        )}
      </main>

      {/* Footer / Status Bar */}
      <footer className="bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 py-4 mt-auto transition-colors duration-300">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center text-xs text-slate-400 gap-2">
           <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <Activity size={14} className="text-brand-navy dark:text-blue-400" />
                <span>System Status: Online</span>
              </div>
              <button 
                onClick={() => setShowFeedback(true)}
                className="flex items-center gap-1.5 hover:text-brand-navy dark:hover:text-white transition-colors font-medium group"
              >
                <MessageSquare size={14} className="group-hover:text-brand-navy dark:group-hover:text-white" />
                <span>Feedback</span>
              </button>
           </div>
           
           <div className="font-semibold text-slate-500 uppercase tracking-widest text-[10px]">
              Powered by MedWIZ • {user.email}
           </div>

           <p>© {new Date().getFullYear()} DrugWIZ. For Medical Professionals Only.</p>
        </div>
      </footer>

      {/* Feedback Modal */}
      <FeedbackModal isOpen={showFeedback} onClose={() => setShowFeedback(false)} />
    </div>
  );
};

export default App;