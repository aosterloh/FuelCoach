import React, { Component, ErrorInfo, ReactNode, useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './AuthContext';
import { Onboarding } from './Onboarding';
import { Dashboard } from './components/Dashboard';
import { signInWithGoogle, logOut } from './firebase';
import { Trophy, Flame, Target, X } from 'lucide-react';
import { getRandomInsight } from './services/motivationalService';
import { MotivationalModal } from './components/MotivationalModal';
import { AppSpecification } from './components/AppSpecification';
import { AppFeatures } from './components/AppFeatures';
import { ThemeToggle } from './components/ThemeToggle';
import { StartupOverview } from './components/StartupOverview';

import { seedSlogans, getRandomSloganFromDB, SLOGANS } from './services/sloganService';

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean, errorInfo: string }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, errorInfo: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorInfo: error.message };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-8 text-center">
          <h1 className="text-4xl font-black italic text-[#ff4e00] mb-4 uppercase tracking-tighter">System Fault</h1>
          <p className="text-white/60 mb-8 max-w-md">The coach encountered a technical error. Please refresh the application.</p>
          <pre className="bg-white/5 p-4 rounded-xl text-xs text-left overflow-auto max-w-full text-white/40">
            {this.state.errorInfo}
          </pre>
          <button 
            onClick={() => window.location.reload()}
            className="mt-8 px-8 py-4 bg-[#ff4e00] rounded-xl font-bold uppercase tracking-widest"
          >
            Refresh App
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const Login: React.FC = () => {
  const [slogan, setSlogan] = useState(() => {
    const randomIndex = Math.floor(Math.random() * SLOGANS.length);
    return SLOGANS[randomIndex];
  });

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('app-theme');
    return (saved as 'light' | 'dark') || 'dark';
  });

  useEffect(() => {
    const fetchSlogan = async () => {
      const randomSlogan = await getRandomSloganFromDB();
      setSlogan(randomSlogan);
    };
    fetchSlogan();

    const handleThemeChange = () => {
      const saved = localStorage.getItem('app-theme');
      setTheme((saved as 'light' | 'dark') || 'dark');
    };
    window.addEventListener('storage', handleThemeChange);
    const observer = new MutationObserver(() => {
      const isLight = document.documentElement.classList.contains('light');
      setTheme(isLight ? 'light' : 'dark');
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    return () => {
      window.removeEventListener('storage', handleThemeChange);
      observer.disconnect();
    };
  }, []);

  return (
    <div className={`min-h-screen transition-colors duration-500 flex flex-col items-center justify-center p-6 font-sans ${theme === 'light' ? 'bg-[#f5f5f0] text-[#1a1a1a]' : 'bg-[#0a0502] text-white'}`}>
      <div className="max-w-md w-full text-center space-y-12">
        <div className="space-y-4">
          <h1 className="text-6xl font-black italic tracking-tighter text-[#ff4e00] uppercase leading-none">
            My<br />Fuel Coach
          </h1>
          <p className={`text-sm font-bold uppercase tracking-[0.3em] ${theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>High-Performance Nutrition</p>
        </div>

        <div className="grid grid-cols-3 gap-4 py-8">
          <div className="flex flex-col items-center gap-2">
            <Flame className="text-[#ff4e00]" size={32} />
            <p className={`text-[10px] font-bold uppercase tracking-widest ${theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Metabolic</p>
          </div>
          <div className="flex flex-col items-center gap-2">
            <Target className="text-[#ff4e00]" size={32} />
            <p className={`text-[10px] font-bold uppercase tracking-widest ${theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Precision</p>
          </div>
          <div className="flex flex-col items-center gap-2">
            <Trophy className="text-[#ff4e00]" size={32} />
            <p className={`text-[10px] font-bold uppercase tracking-widest ${theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Results</p>
          </div>
        </div>

        <div className="space-y-4">
          <button 
            onClick={signInWithGoogle}
            className={`w-full font-black py-5 rounded-2xl uppercase tracking-widest flex items-center justify-center gap-3 hover:scale-[1.02] active:scale-[0.98] transition-all ${theme === 'light' ? 'bg-black text-white shadow-xl' : 'bg-white text-black'}`}
          >
            <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5" />
            {slogan}
          </button>
          <p className={`text-[10px] uppercase tracking-widest ${theme === 'light' ? 'text-black/20' : 'text-white/20'}`}>Authorized Users Only</p>
        </div>

        <div className="pt-8">
          <a 
            href="https://buymeacoffee.com/aosterloh" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-[10px] text-white/10 hover:text-[#ff4e00] transition-colors uppercase tracking-[0.2em] font-bold"
          >
            Support the Developer
          </a>
        </div>
      </div>
    </div>
  );
};

const AppContent: React.FC = () => {
  const { user, profile, loading, isAuthReady } = useAuth();
  const [showLoginInsight, setShowLoginInsight] = useState(false);
  const [showStartup, setShowStartup] = useState(true);
  const [insight, setInsight] = useState('');

  useEffect(() => {
    // Seed slogans once
    seedSlogans();
  }, []);

  useEffect(() => {
    if (user && !loading) {
      setInsight(getRandomInsight());
      setShowLoginInsight(true);
    }
  }, [user, loading]);

  if (!isAuthReady || loading) {
    return (
      <div className="min-h-screen bg-[#0a0502] flex items-center justify-center">
        <AppSpecification />
        <AppFeatures />
        <ThemeToggle />
        <div className="w-12 h-12 border-4 border-[#ff4e00] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AppSpecification />
        <AppFeatures />
        <ThemeToggle />
        <Login />
      </>
    );
  }

  if (!profile) {
    return (
      <>
        <AppSpecification />
        <AppFeatures />
        <ThemeToggle />
        {showStartup ? (
          <StartupOverview onStart={() => setShowStartup(false)} />
        ) : (
          <Onboarding />
        )}
      </>
    );
  }

  return (
    <>
      <AppSpecification />
      <AppFeatures />
      <ThemeToggle />
      <Dashboard />
      {showLoginInsight && (
        <MotivationalModal 
          insight={insight} 
          onClose={() => setShowLoginInsight(false)} 
        />
      )}
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ErrorBoundary>
  );
}
