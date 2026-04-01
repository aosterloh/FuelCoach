import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Camera, Flame, Target, Timer, Zap, ShieldCheck, X } from 'lucide-react';

interface StartupOverviewProps {
  onStart: () => void;
}

export const StartupOverview: React.FC<StartupOverviewProps> = ({ onStart }) => {
  const [theme, setTheme] = React.useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('app-theme');
    return (saved as 'light' | 'dark') || 'dark';
  });

  React.useEffect(() => {
    const observer = new MutationObserver(() => {
      const isLight = document.documentElement.classList.contains('light');
      setTheme(isLight ? 'light' : 'dark');
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const features = [
    {
      icon: <Camera className="text-[#ff4e00]" size={24} />,
      title: "AI Vision",
      description: "Snap a photo. Our AI instantly estimates calories, macros, and sugar. No more manual searching."
    },
    {
      icon: <Flame className="text-[#ff4e00]" size={24} />,
      title: "Metabolic Coaching",
      description: "Track daily calories against your personalized weight loss goal. We adjust to your metabolism."
    },
    {
      icon: <Timer className="text-[#ff4e00]" size={24} />,
      title: "Fasting Protocol",
      description: "Integrated Intermittent Fasting tracker. Sync your eating windows with your metabolic goals."
    },
    {
      icon: <Zap className="text-[#ff4e00]" size={24} />,
      title: "Sugar Monitor",
      description: "Keep sugar in check with real-time monitoring and 'Traffic Light' feedback for every meal."
    }
  ];

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={`fixed inset-0 z-[2000] flex items-center justify-center p-4 md:p-8 font-sans ${theme === 'light' ? 'bg-[#f5f5f0]' : 'bg-[#0a0502]'}`}
    >
      <div className={`max-w-4xl w-full h-full md:h-auto overflow-y-auto rounded-3xl border shadow-2xl p-8 md:p-12 relative ${theme === 'light' ? 'bg-white border-black/5' : 'bg-[#151619] border-white/10'}`}>
        <button 
          onClick={onStart}
          className="absolute top-6 right-6 p-2 rounded-full hover:bg-black/5 transition-colors text-white/20 hover:text-[#ff4e00]"
        >
          <X size={20} />
        </button>
        <div className="flex flex-col md:flex-row gap-12 items-center">
          <div className="flex-1 space-y-8 text-center md:text-left">
            <div className="space-y-2">
              <motion.div 
                initial={{ x: -20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                className="inline-flex items-center gap-2 bg-[#ff4e00]/10 px-3 py-1 rounded-full"
              >
                <Zap size={14} className="text-[#ff4e00]" />
                <span className="text-[10px] font-black uppercase tracking-widest text-[#ff4e00]">Welcome to the Future</span>
              </motion.div>
              <h1 className="text-5xl md:text-7xl font-black italic tracking-tighter text-[#ff4e00] uppercase leading-none">
                Fuel Your<br />Ambition
              </h1>
            </div>

            <p className={`text-lg leading-relaxed ${theme === 'light' ? 'text-black/60' : 'text-white/60'}`}>
              Forget boring spreadsheets. <span className="font-bold text-[#ff4e00]">My Fuel Coach</span> is your high-performance AI partner. 
              We use cutting-edge vision to track your nutrition, monitor your sugar, and guide your fasting—all synced to your ultimate weight loss goal.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {features.map((f, i) => (
                <motion.div 
                  key={i}
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: i * 0.1 }}
                  className={`p-4 rounded-2xl border ${theme === 'light' ? 'bg-black/5 border-black/5' : 'bg-white/5 border-white/5'}`}
                >
                  <div className="flex items-start gap-4">
                    <div className="mt-1">{f.icon}</div>
                    <div>
                      <h3 className="font-black uppercase tracking-widest text-xs mb-1">{f.title}</h3>
                      <p className={`text-[11px] leading-snug ${theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>{f.description}</p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onStart}
              className="w-full md:w-auto px-12 py-5 bg-[#ff4e00] text-white font-black uppercase tracking-[0.2em] rounded-2xl shadow-xl shadow-[#ff4e00]/20 hover:bg-[#ff5e1a] transition-all"
            >
              Initialize Coaching
            </motion.button>
          </div>

          <div className="hidden lg:block flex-1 relative">
            <div className="absolute inset-0 bg-[#ff4e00]/20 blur-[100px] rounded-full" />
            <div className={`relative aspect-square rounded-[40px] border-2 border-[#ff4e00]/20 overflow-hidden ${theme === 'light' ? 'bg-black/5' : 'bg-white/5'}`}>
              <img 
                src="https://picsum.photos/seed/nutrition/800/800" 
                alt="Nutrition AI" 
                className="w-full h-full object-cover opacity-50 grayscale hover:grayscale-0 transition-all duration-700"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#ff4e00]/40 to-transparent" />
              <div className="absolute bottom-8 left-8 right-8 p-6 bg-black/60 backdrop-blur-md rounded-2xl border border-white/10">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-[#ff4e00] rounded-xl flex items-center justify-center">
                    <ShieldCheck className="text-white" size={24} />
                  </div>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-[#ff4e00]">AI Verified</p>
                    <p className="text-white font-bold italic">"Optimal Fueling Detected"</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
