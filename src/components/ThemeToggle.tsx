import React, { useEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';

export const ThemeToggle: React.FC = () => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('app-theme');
    return (saved as 'light' | 'dark') || 'dark';
  });

  useEffect(() => {
    localStorage.setItem('app-theme', theme);
    if (theme === 'light') {
      document.documentElement.classList.add('light');
    } else {
      document.documentElement.classList.remove('light');
    }
  }, [theme]);

  const toggle = () => setTheme(prev => prev === 'light' ? 'dark' : 'light');

  return (
    <button 
      onClick={toggle}
      className={`fixed top-2 right-4 z-[1000] p-2 backdrop-blur-sm border rounded-full transition-all hover:text-[#ff4e00] flex items-center gap-2 px-3 ${
        theme === 'light' 
          ? 'bg-white/80 border-black/10 text-black/40 hover:bg-black/5' 
          : 'bg-black/10 border-white/5 text-white/40 hover:bg-black/30'
      }`}
      title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
    >
      <span className="text-[8px] font-bold uppercase tracking-widest">{theme === 'light' ? 'Dark' : 'Light'} Mode</span>
      {theme === 'light' ? <Moon size={12} /> : <Sun size={12} />}
    </button>
  );
};
