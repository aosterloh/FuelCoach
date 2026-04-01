import React, { useState } from 'react';
import { X, Sparkles, Zap, Target, Activity, Settings, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const FEATURES = [
  {
    icon: <Zap className="text-[#ff4e00]" size={18} />,
    title: "AI-Powered Nutrition Analysis",
    description: "Snap a photo of your meal to instantly estimate calories, macros, and sugar content using Google Gemini."
  },
  {
    icon: <Target className="text-[#ff4e00]" size={18} />,
    title: "Personalized Metabolic Coaching",
    description: "Daily targets tailored to your BMR, activity level, and specific weight goals with dynamic ETA tracking."
  },
  {
    icon: <Activity className="text-[#ff4e00]" size={18} />,
    title: "Integrated Health Protocols",
    description: "Track intermittent fasting windows and daily sugar intake with visual 'Traffic Light' feedback."
  },
  {
    icon: <Sparkles className="text-[#ff4e00]" size={18} />,
    title: "Real-Time Motivation",
    description: "High-energy coaching insights and progress tracking to keep you focused on your results."
  },
  {
    icon: <Settings className="text-[#ff4e00]" size={18} />,
    title: "Flexible Configuration",
    description: "Easily change your goals or reset your entire profile anytime via the gear icon in the dashboard."
  }
];

export const AppFeatures: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');

  React.useEffect(() => {
    const isLight = document.documentElement.classList.contains('light');
    setTheme(isLight ? 'light' : 'dark');

    const observer = new MutationObserver(() => {
      const isLightNow = document.documentElement.classList.contains('light');
      setTheme(isLightNow ? 'light' : 'dark');
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div className="fixed top-2 left-[calc(50%+4.5rem)] -translate-x-1/2 z-[1000]">
        <button 
          onClick={() => setIsOpen(true)}
          className={`text-[7px] font-bold uppercase tracking-[0.3em] transition-all flex items-center gap-1.5 backdrop-blur-sm px-3 py-1 rounded-full border hover:bg-black/30 ${
            theme === 'light' 
              ? 'bg-white/80 border-black/10 text-black/40 hover:text-[#ff4e00]' 
              : 'bg-black/10 border-white/5 text-white/10 hover:text-[#ff4e00]/60'
          }`}
        >
          <Sparkles size={8} />
          Features
        </button>
      </div>

      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-md bg-[#151619] border border-white/10 rounded-3xl overflow-hidden shadow-2xl flex flex-col"
            >
              <div className="p-6 border-b border-white/5 flex items-center justify-between bg-black/20">
                <div>
                  <h2 className="text-xl font-black italic uppercase tracking-tighter text-[#ff4e00]">App Features</h2>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/40">What My Fuel Coach does for you</p>
                </div>
                <button 
                  onClick={() => setIsOpen(false)}
                  className="p-3 bg-white/5 hover:bg-white/10 rounded-xl text-white/40 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="p-6 space-y-6">
                {FEATURES.map((feature, idx) => (
                  <motion.div 
                    key={idx}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    className="flex gap-4 group"
                  >
                    <div className="flex-shrink-0 w-10 h-10 bg-[#ff4e00]/10 rounded-xl flex items-center justify-center group-hover:bg-[#ff4e00]/20 transition-colors">
                      {feature.icon}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white uppercase tracking-tight mb-1 flex items-center gap-2">
                        {feature.title}
                        <ChevronRight size={12} className="text-[#ff4e00] opacity-0 group-hover:opacity-100 transition-all" />
                      </h3>
                      <p className="text-xs text-white/50 leading-relaxed">
                        {feature.description}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </div>

              <div className="p-6 bg-black/40 border-t border-white/5 text-center">
                <p className="text-[9px] font-bold uppercase tracking-widest text-white/20">
                  Precision Metabolic Tracking & Coaching
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
