import React, { useState } from 'react';
import { Clipboard, Check, X, Info, ExternalLink, Copy } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const SPECIFICATION_TEXT = `# AI Studio Specification: My Fuel Coach App

## Tips for AI Studio (aistudio.google.com):
1. Copy the specification below.
2. Go to AI Studio (aistudio.google.com).
3. Start a new chat with the "Build" agent.
4. Paste the specification and ask it to build the app for you.
5. Follow the agent's instructions for any API keys or Firebase setup.

---

## App Specification:

### Overview
A high-performance nutrition and fuel coaching app designed for precision metabolic tracking. The app features a brutalist, high-contrast design (orange/black/white) with a focus on speed and data-driven results.

### Core Features
1. **Authentication:**
   - Implement Google Login using Firebase Authentication.
   - Unauthorized users see a high-impact landing page with metabolic slogans.

2. **Onboarding Protocol:**
   - Multi-step onboarding to capture: Weight (kg), Height (cm), Birth Year, Lifestyle Activity (Sedentary to Very Active).
   - Goal Setting: Target weight and strategy selection (Sustainable, Aggressive, Performance).
   - Dynamic ETA calculation based on the chosen strategy.

3. **Dashboard & Tracking:**
   - Real-time calorie and macro tracking (Protein, Carbs, Fats).
   - Visual progress tracking with weight history charts.
   - Fasting Protocol: Integrated fasting timer with selectable windows (16:8, 18:6, etc.).
   - Daily Volley Streak: Track and reward consistent logging.

4. **Food Logging with AI:**
   - Log food via Image Analysis: Support for both live camera capture and gallery uploads.
   - Use Gemini API to analyze images and estimate Calories, Protein, Carbs, and Fats.
   - Support for manual logging and "Favorite" entries for quick reuse.
   - Image Compression: Automatically compress images before storage to optimize performance.

5. **Motivational Coaching:**
   - "Coach Insights": Randomly generated, high-energy motivational messages upon login and key actions.
   - Brutalist UI with "My Fuel Coach" branding and versioning.

6. **Admin Protocol:**
   - Dedicated Admin View for authorized emails (e.g., aosterloh@gmail.com).
   - Admin can review all user food logs, including images and calculated nutritional data.

### Technical Stack
- **Frontend:** React with TypeScript, Tailwind CSS, Lucide React icons.
- **Backend:** Firebase Firestore (Database), Firebase Auth (Authentication).
- **AI:** Google Gemini API for image-to-nutrition analysis.
- **Animations:** Framer Motion for smooth transitions and modal effects.`;

export const AppSpecification: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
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

  const handleCopy = () => {
    navigator.clipboard.writeText(SPECIFICATION_TEXT);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <div className="fixed top-2 left-[calc(50%-4.5rem)] -translate-x-1/2 z-[1000]">
        <button 
          onClick={() => setIsOpen(true)}
          className={`text-[7px] font-bold uppercase tracking-[0.3em] transition-all flex items-center gap-1.5 backdrop-blur-sm px-3 py-1 rounded-full border hover:bg-black/30 ${
            theme === 'light' 
              ? 'bg-white/80 border-black/10 text-black/40 hover:text-[#ff4e00]' 
              : 'bg-black/10 border-white/5 text-white/10 hover:text-[#ff4e00]/60'
          }`}
        >
          <Info size={8} />
          Specification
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
              className="relative w-full max-w-2xl bg-[#151619] border border-white/10 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[80vh]"
            >
              <div className="p-6 border-b border-white/5 flex items-center justify-between bg-black/20">
                <div>
                  <h2 className="text-xl font-black italic uppercase tracking-tighter text-[#ff4e00]">App Specification</h2>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/40">Build this in AI Studio</p>
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={handleCopy}
                    className={`p-3 rounded-xl transition-all flex items-center gap-2 font-bold uppercase tracking-widest text-[10px] ${
                      copied ? 'bg-green-500 text-white' : 'bg-[#ff4e00] text-white hover:scale-105'
                    }`}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? 'Copied' : 'Copy Spec'}
                  </button>
                  <button 
                    onClick={() => setIsOpen(false)}
                    className="p-3 bg-white/5 hover:bg-white/10 rounded-xl text-white/40 transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-6 font-mono text-xs leading-relaxed text-white/70 selection:bg-[#ff4e00]/30">
                <div className="mb-8 p-4 bg-[#ff4e00]/5 border border-[#ff4e00]/20 rounded-2xl">
                  <h3 className="text-[#ff4e00] font-bold uppercase tracking-widest mb-3 flex items-center gap-2">
                    <ExternalLink size={14} />
                    How to use in AI Studio
                  </h3>
                  <ol className="space-y-2 list-decimal list-inside text-white/60">
                    <li>Copy the specification below using the button above.</li>
                    <li>Visit <a href="https://aistudio.google.com" target="_blank" rel="noopener noreferrer" className="text-[#ff4e00] underline">aistudio.google.com</a>.</li>
                    <li>Start a new chat with the <strong>Build</strong> agent.</li>
                    <li>Paste the specification and watch it build!</li>
                  </ol>
                </div>
                
                <pre className="whitespace-pre-wrap break-words">
                  {SPECIFICATION_TEXT}
                </pre>
              </div>

              <div className="p-4 bg-black/40 border-t border-white/5 text-center">
                <p className="text-[9px] font-bold uppercase tracking-widest text-white/20">
                  Powered by Google Gemini & AI Studio
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
