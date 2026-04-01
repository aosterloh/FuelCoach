import React, { useState, useMemo, useEffect } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { format, addWeeks, parseISO } from 'date-fns';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { useAuth } from './AuthContext';
import { db } from './firebase';
import { UserProfile } from './types';
import { calculateBMR, calculateTDEE, getAge, getActivityMultiplier, lbsToKg, kgToLbs, ftInToCm, cmToFtIn } from './lib/utils';

export const Onboarding: React.FC = () => {
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('app-theme');
    return (saved as 'light' | 'dark') || 'dark';
  });

  useEffect(() => {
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
  const [formData, setFormData] = useState({
    nickname: '',
    weight: '',
    height: '',
    birthYear: '',
    activityHours: '',
    lifestyle: 'Sedentary',
    dietaryRestriction: 'None',
    location: '',
    fastingEnabled: false,
    fastingWindow: '16:8',
    sugarEnabled: false,
    sugarTarget: 50,
    sugarWarningEnabled: true,
    plan: 'Sustainable',
    goalWeight: '',
    weightUnit: 'kg' as 'kg' | 'lbs',
    heightUnit: 'cm' as 'cm' | 'ft',
    heightFt: '',
    heightIn: '',
    startDate: format(new Date(), 'yyyy-MM-dd'),
  });

  const [showInfo, setShowInfo] = useState<{ title: string; content: string; successRate?: string } | null>(null);

  const plans = [
    { 
      name: 'Sustainable', 
      deficit: 500, 
      rate: 0.5,
      desc: '0.5kg/week. Steady progress. (My Fuel Coach Recommended)',
      info: "Research shows that gradual weight loss (0.5kg/week) has the highest long-term success rate. Approximately 60-70% of individuals who lose weight at this pace maintain it after one year. It minimizes muscle loss and prevents metabolic slowdown.",
      pros: ["Highest long-term success rate", "Minimal muscle loss", "Stable energy levels"],
      cons: ["Slower progress", "Requires long-term patience"],
      successRate: "65%"
    },
    { 
      name: 'Aggressive', 
      deficit: 750, 
      rate: 1.0,
      desc: '1.0kg/week. High focus.',
      info: "Aggressive plans can yield quick results but have a lower long-term success rate (~20-30%). There is a higher risk of 'yo-yo' dieting and muscle loss. Best for short-term goals with a planned transition to maintenance.",
      pros: ["Fastest results", "High initial motivation"],
      cons: ["Higher risk of muscle loss", "Lower long-term adherence", "Potential metabolic slowdown"],
      successRate: "25%"
    },
    { 
      name: 'Performance', 
      deficit: 300, 
      rate: 0.25,
      desc: '0.25kg/week. Max energy.',
      info: "Ideal for those focused on body recomposition and maintaining peak physical condition. While progress is slow, it has excellent adherence rates because it doesn't significantly impact training performance or daily energy levels.",
      pros: ["Best for muscle retention", "Zero impact on training", "Very easy to maintain"],
      cons: ["Very slow weight change", "Hard to see progress weekly"],
      successRate: "55%"
    },
  ];

  const fastingInfo = {
    title: "Intermittent Fasting Protocol",
    content: "Intermittent Fasting (IF) is a tool for calorie control, not a magic bullet. \n\nPROS: Improved insulin sensitivity, simplified meal planning, and potential cellular repair (autophagy). \n\nCONS: Can lead to overeating in the window, may cause irritability, and isn't ideal for those with high-intensity morning training. \n\nRESEARCH DATA: The 16:8 protocol has the highest long-term adherence and success rate in clinical studies compared to more restrictive windows like 20:4.",
    successRate: "16:8 is the Gold Standard"
  };

  const previewData = useMemo(() => {
    const data = [];
    const startWeight = parseFloat(formData.weight as string) || 0;
    const goalWeight = parseFloat(formData.goalWeight as string) || 0;
    const unitRate = formData.weightUnit === 'kg' ? 1 : 2.20462;
    const rate_sustainable = 0.5 * unitRate;
    const rate_aggressive = 1.0 * unitRate;
    const rate_performance = 0.25 * unitRate;

    const maxWeeks = Math.ceil(Math.abs(startWeight - goalWeight) / (0.25 * unitRate)) + 4;
    const weeksToShow = Math.min(52, Math.max(12, maxWeeks));

    for (let i = 0; i <= weeksToShow; i++) {
      data.push({
        week: i,
        Sustainable: Math.max(formData.weightUnit === 'kg' ? goalWeight : goalWeight, startWeight - (i * rate_sustainable)),
        Aggressive: Math.max(formData.weightUnit === 'kg' ? goalWeight : goalWeight, startWeight - (i * rate_aggressive)),
        Performance: Math.max(formData.weightUnit === 'kg' ? goalWeight : goalWeight, startWeight - (i * rate_performance)),
      });
    }
    return data;
  }, [formData.weight, formData.goalWeight, formData.weightUnit]);

  const isStep1Valid = formData.nickname && formData.birthYear;
  const isStep2Valid = parseFloat(formData.weight as string) > 0 && 
                      (formData.heightUnit === 'cm' ? parseFloat(formData.height as string) > 0 : (parseFloat(formData.heightFt as string) > 0)) && 
                      parseFloat(formData.goalWeight as string) > 0;

  const handleNext = () => {
    if (step === 1 && !isStep1Valid) return;
    if (step === 2 && !isStep2Valid) return;
    setStep(step + 1);
  };
  const handleBack = () => setStep(step - 1);

  const handleSubmit = async () => {
    if (!user || loading) return;
    setLoading(true);
    try {
      let weight = parseFloat(formData.weight as string) || 0;
      let height = parseFloat(formData.height as string) || 0;
      if (formData.heightUnit === 'ft') {
        height = ftInToCm(parseFloat(formData.heightFt as string) || 0, parseFloat(formData.heightIn as string) || 0);
      }
      const birthYear = parseInt(formData.birthYear as string) || 2000;
      let goalWeight = parseFloat(formData.goalWeight as string) || 0;
      const activityHours = parseFloat(formData.activityHours as string) || 0;

      // Convert to kg for BMR calculation if needed
      const weightInKg = formData.weightUnit === 'lbs' ? lbsToKg(weight) : weight;

      const age = getAge(birthYear);
      const bmr = calculateBMR(weightInKg, height, age);
      
      const activityLevel = getActivityMultiplier(formData.lifestyle as any, activityHours);
      const selectedPlan = plans.find(p => p.name === formData.plan) || plans[0];
      const tdee = calculateTDEE(bmr, formData.lifestyle as any, activityHours);
      const dailyCalorieTarget = Math.round(tdee - selectedPlan.deficit);

      const profile: UserProfile = {
        uid: user.uid,
        nickname: formData.nickname,
        weight,
        height,
        birthYear,
        activityLevel,
        lifestyle: formData.lifestyle as any,
        activityHours,
        dietaryRestriction: formData.dietaryRestriction,
        location: formData.location,
        goalWeight,
        dailyCalorieTarget,
        plan: formData.plan as 'Sustainable' | 'Aggressive' | 'Performance',
        theme: theme,
        weightUnit: formData.weightUnit,
        heightUnit: formData.heightUnit,
        startDate: formData.startDate,
        weightHistory: [{ date: formData.startDate, weight: weight }],
        streak: 0,
        lastLogDate: '',
        badges: [],
        fastingConfig: {
          enabled: formData.fastingEnabled,
          window: formData.fastingWindow,
        },
        sugarConfig: {
          enabled: formData.sugarEnabled,
          target: formData.sugarTarget,
          warningEnabled: formData.sugarWarningEnabled,
        },
      };

      await setDoc(doc(db, 'users', user.uid), profile);
    } catch (err: any) {
      console.error("Error creating profile:", err);
      alert("Failed to create profile. Please check your inputs and try again. Error: " + (err.message || "Unknown error"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`min-h-screen transition-colors duration-500 flex flex-col items-center justify-center p-6 font-sans ${theme === 'light' ? 'bg-[#f5f5f0] text-[#1a1a1a]' : 'bg-[#0a0502] text-white'}`}>
      <div className={`max-w-md w-full p-8 rounded-3xl border transition-colors duration-500 shadow-2xl ${theme === 'light' ? 'bg-white border-black/5' : 'bg-[#151619] border-white/10'}`}>
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-3xl font-bold text-[#ff4e00] uppercase tracking-tighter italic">My Fuel Coach</h1>
          <span className="text-[10px] font-bold bg-[#ff4e00]/10 px-1.5 py-0.5 rounded text-[#ff4e00]">v0.80</span>
        </div>
        <p className="text-white/60 mb-8 text-sm uppercase tracking-widest">Onboarding Protocol</p>

        {step === 1 && (
          <div className="space-y-6">
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-white/40 mb-2">User Nickname</label>
              <input
                type="text"
                value={formData.nickname}
                onChange={(e) => setFormData({ ...formData, nickname: e.target.value })}
                className="w-full bg-black/40 border border-white/10 rounded-xl p-4 focus:border-[#ff4e00] outline-none transition-all"
                placeholder="e.g. Silit Master"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-white/40 mb-2">Birth Year</label>
              <input
                type="number"
                value={formData.birthYear}
                onChange={(e) => setFormData({ ...formData, birthYear: e.target.value })}
                placeholder="YYYY"
                className="w-full bg-black/40 border border-white/10 rounded-xl p-4 focus:border-[#ff4e00] outline-none transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-white/40 mb-2">Start Date</label>
              <input
                type="date"
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                className="w-full bg-black/40 border border-white/10 rounded-xl p-4 focus:border-[#ff4e00] outline-none transition-all"
              />
            </div>
            <button
              onClick={handleNext}
              disabled={!isStep1Valid}
              className="w-full bg-[#ff4e00] text-white font-bold py-4 rounded-xl uppercase tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
            >
              Initialize Profile
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div className="flex justify-center mb-4">
              <div className="inline-flex bg-black/40 border border-white/10 rounded-xl p-1">
                <button
                  onClick={() => {
                    if (formData.weightUnit === 'lbs') {
                      setFormData({ 
                        ...formData, 
                        weightUnit: 'kg',
                        weight: formData.weight ? (parseFloat(formData.weight) * 0.453592).toFixed(1) : '',
                        goalWeight: formData.goalWeight ? (parseFloat(formData.goalWeight) * 0.453592).toFixed(1) : ''
                      });
                    }
                  }}
                  className={`px-6 py-2 text-xs font-bold rounded-lg transition-all ${formData.weightUnit === 'kg' ? 'bg-[#ff4e00] text-white' : 'text-white/40'}`}
                >
                  KG
                </button>
                <button
                  onClick={() => {
                    if (formData.weightUnit === 'kg') {
                      setFormData({ 
                        ...formData, 
                        weightUnit: 'lbs',
                        weight: formData.weight ? (parseFloat(formData.weight) / 0.453592).toFixed(1) : '',
                        goalWeight: formData.goalWeight ? (parseFloat(formData.goalWeight) / 0.453592).toFixed(1) : ''
                      });
                    }
                  }}
                  className={`px-6 py-2 text-xs font-bold rounded-lg transition-all ${formData.weightUnit === 'lbs' ? 'bg-[#ff4e00] text-white' : 'text-white/40'}`}
                >
                  LBS
                </button>
              </div>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-white/40 mb-2">Weight ({formData.weightUnit})</label>
                  <input
                    type="number"
                    value={formData.weight}
                    onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                    placeholder="0.0"
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-4 focus:border-[#ff4e00] outline-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-white/40 mb-2">Goal ({formData.weightUnit})</label>
                  <input
                    type="number"
                    value={formData.goalWeight}
                    onChange={(e) => setFormData({ ...formData, goalWeight: e.target.value })}
                    placeholder="0.0"
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-4 focus:border-[#ff4e00] outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-xs font-bold uppercase tracking-widest text-white/40">Height</label>
                  <div className="flex bg-black/40 border border-white/10 rounded-xl p-1">
                    <button
                      onClick={() => {
                        if (formData.heightUnit === 'ft') {
                          const cm = ftInToCm(parseFloat(formData.heightFt) || 0, parseFloat(formData.heightIn) || 0);
                          setFormData({ ...formData, heightUnit: 'cm', height: Math.round(cm).toString() });
                        }
                      }}
                      className={`px-4 py-1.5 text-[10px] font-bold rounded-lg transition-all ${formData.heightUnit === 'cm' ? 'bg-[#ff4e00] text-white' : 'text-white/40'}`}
                    >
                      CM
                    </button>
                    <button
                      onClick={() => {
                        if (formData.heightUnit === 'cm') {
                          const { ft, in: inch } = cmToFtIn(parseFloat(formData.height) || 0);
                          setFormData({ ...formData, heightUnit: 'ft', heightFt: ft.toString(), heightIn: inch.toString() });
                        }
                      }}
                      className={`px-4 py-1.5 text-[10px] font-bold rounded-lg transition-all ${formData.heightUnit === 'ft' ? 'bg-[#ff4e00] text-white' : 'text-white/40'}`}
                    >
                      FT/IN
                    </button>
                  </div>
                </div>
                {formData.heightUnit === 'cm' ? (
                  <input
                    type="number"
                    value={formData.height}
                    onChange={(e) => setFormData({ ...formData, height: e.target.value })}
                    placeholder="Height in cm"
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-4 focus:border-[#ff4e00] outline-none transition-all"
                  />
                ) : (
                  <div className="flex gap-4">
                    <div className="flex-1 relative">
                      <input
                        type="number"
                        value={formData.heightFt}
                        onChange={(e) => setFormData({ ...formData, heightFt: e.target.value })}
                        placeholder="ft"
                        className="w-full bg-black/40 border border-white/10 rounded-xl p-4 focus:border-[#ff4e00] outline-none transition-all pr-10"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-bold opacity-20">FT</span>
                    </div>
                    <div className="flex-1 relative">
                      <input
                        type="number"
                        value={formData.heightIn}
                        onChange={(e) => setFormData({ ...formData, heightIn: e.target.value })}
                        placeholder="in"
                        className="w-full bg-black/40 border border-white/10 rounded-xl p-4 focus:border-[#ff4e00] outline-none transition-all pr-10"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-bold opacity-20">IN</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-white/40 mb-2">Daily Lifestyle Activity</label>
                <p className="text-[10px] text-white/30 mb-2 italic">What is your typical daily movement (excluding intentional exercise)?</p>
                <select
                  value={formData.lifestyle}
                  onChange={(e) => setFormData({ ...formData, lifestyle: e.target.value })}
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-4 focus:border-[#ff4e00] outline-none transition-all"
                >
                  <option value="Sedentary">Sedentary (Mostly sitting, desk job)</option>
                  <option value="Lightly Active">Lightly Active (Standing, walking, teacher)</option>
                  <option value="Active">Active (Constant movement, waiter, nurse)</option>
                  <option value="Very Active">Very Active (Heavy manual labor, construction)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-white/40 mb-2">Weekly Training Volume</label>
                <p className="text-[10px] text-white/30 mb-2 italic">How many hours of focused exercise (gym, sports, cardio) do you do per week?</p>
                <input
                  type="number"
                  step="0.5"
                  value={formData.activityHours}
                  onChange={(e) => setFormData({ ...formData, activityHours: e.target.value })}
                  placeholder="0"
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-4 focus:border-[#ff4e00] outline-none transition-all"
                />
              </div>
            </div>
            <div className="flex gap-4">
              <button onClick={handleBack} className="flex-1 border border-white/10 py-4 rounded-xl uppercase tracking-widest">Back</button>
              <button 
                onClick={handleNext} 
                disabled={!isStep2Valid}
                className="flex-1 bg-[#ff4e00] font-bold py-4 rounded-xl uppercase tracking-widest disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <label className="block text-xs font-bold uppercase tracking-widest text-white/40 mb-2">Select Your Strategy</label>
            
            <div className="h-48 w-full bg-black/40 rounded-2xl border border-white/5 p-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={previewData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                  <XAxis dataKey="week" hide />
                  <YAxis domain={['dataMin - 2', 'dataMax + 2']} hide />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#151619', border: '1px solid #ffffff10', fontSize: '10px' }}
                    labelFormatter={(val) => `Week ${val}`}
                  />
                  <ReferenceLine y={formData.goalWeight} stroke="#ff4e00" strokeDasharray="3 3" />
                  {formData.plan === 'Sustainable' && <Line type="monotone" dataKey="Sustainable" stroke="#22c55e" strokeWidth={3} dot={false} />}
                  {formData.plan === 'Aggressive' && <Line type="monotone" dataKey="Aggressive" stroke="#ef4444" strokeWidth={3} dot={false} />}
                  {formData.plan === 'Performance' && <Line type="monotone" dataKey="Performance" stroke="#3b82f6" strokeWidth={3} dot={false} />}
                  {!formData.plan && (
                    <>
                      <Line type="monotone" dataKey="Sustainable" stroke="#22c55e" strokeWidth={1} strokeDasharray="3 3" dot={false} />
                      <Line type="monotone" dataKey="Aggressive" stroke="#ef4444" strokeWidth={1} strokeDasharray="3 3" dot={false} />
                      <Line type="monotone" dataKey="Performance" stroke="#3b82f6" strokeWidth={1} strokeDasharray="3 3" dot={false} />
                    </>
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-3">
              {plans.map(p => (
                <div key={p.name} className="relative group">
                  <button
                    onClick={() => setFormData({ ...formData, plan: p.name })}
                    className={`w-full p-4 rounded-xl border text-left transition-all ${
                      formData.plan === p.name ? 'border-[#ff4e00] bg-[#ff4e00]/10' : 'border-white/10 bg-black/40'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-bold uppercase tracking-widest text-sm">{p.name}</p>
                        <p className="text-[10px] text-white/40">{p.desc}</p>
                      </div>
                      {formData.plan === p.name && (
                        <div className="text-right">
                          <p className="text-[10px] font-bold text-[#ff4e00]">ETA</p>
                          <p className="text-xs font-black italic">{Math.ceil(((parseFloat(formData.weight as string) || 0) - (parseFloat(formData.goalWeight as string) || 0)) / p.rate)} Weeks</p>
                        </div>
                      )}
                    </div>
                    
                    {formData.plan === p.name && (
                      <div className="mt-3 grid grid-cols-2 gap-4 animate-in fade-in slide-in-from-top-2 duration-300">
                        <div>
                          <p className="text-[8px] font-bold uppercase text-green-500 mb-1">Pros</p>
                          <ul className="text-[9px] text-white/60 list-disc list-inside">
                            {p.pros.map(pro => <li key={pro}>{pro}</li>)}
                          </ul>
                        </div>
                        <div>
                          <p className="text-[8px] font-bold uppercase text-red-500 mb-1">Cons</p>
                          <ul className="text-[9px] text-white/60 list-disc list-inside">
                            {p.cons.map(con => <li key={con}>{con}</li>)}
                          </ul>
                        </div>
                      </div>
                    )}
                  </button>
                  <button 
                    onClick={() => setShowInfo({ title: p.name + " Strategy", content: p.info, successRate: p.successRate })}
                    className="absolute right-4 top-4 p-2 text-white/20 hover:text-[#ff4e00] transition-colors"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-4">
              <button onClick={handleBack} className="flex-1 border border-white/10 py-4 rounded-xl uppercase tracking-widest">Back</button>
              <button 
                onClick={handleNext} 
                disabled={!formData.plan}
                className="flex-1 bg-[#ff4e00] font-bold py-4 rounded-xl uppercase tracking-widest disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6">
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-white/40 mb-2">Dietary Restriction</label>
              <select
                value={formData.dietaryRestriction}
                onChange={(e) => setFormData({ ...formData, dietaryRestriction: e.target.value })}
                className="w-full bg-black/40 border border-white/10 rounded-xl p-4 focus:border-[#ff4e00] outline-none transition-all"
              >
                <option value="Pescatarian">Pescatarian</option>
                <option value="Vegetarian">Vegetarian</option>
                <option value="Vegan">Vegan</option>
                <option value="None">None</option>
              </select>
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-black/40 border border-white/10 rounded-xl">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="fasting"
                    checked={formData.fastingEnabled}
                    onChange={(e) => setFormData({ ...formData, fastingEnabled: e.target.checked })}
                    className="w-5 h-5 accent-[#ff4e00]"
                  />
                  <label htmlFor="fasting" className="text-sm font-bold uppercase tracking-widest">Intermittent Fasting</label>
                </div>
                <button 
                  onClick={() => setShowInfo(fastingInfo)}
                  className="p-2 text-white/20 hover:text-[#ff4e00] transition-colors"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
                </button>
              </div>

              {formData.fastingEnabled && (
                <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-white/40 mb-2">Select Protocol</label>
                  <select
                    value={formData.fastingWindow}
                    onChange={(e) => setFormData({ ...formData, fastingWindow: e.target.value })}
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-4 focus:border-[#ff4e00] outline-none transition-all"
                  >
                    <option value="16:8">16:8 (Standard)</option>
                    <option value="18:6">18:6 (Advanced)</option>
                    <option value="20:4">20:4 (Warrior)</option>
                    <option value="12:12">12:12 (Beginner)</option>
                  </select>
                </div>
              )}
            </div>
            <div className="flex gap-4">
              <button onClick={handleBack} className="flex-1 border border-white/10 py-4 rounded-xl uppercase tracking-widest">Back</button>
              <button 
                onClick={handleNext} 
                className="flex-1 bg-[#ff4e00] font-bold py-4 rounded-xl uppercase tracking-widest"
              >
                Next
              </button>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between p-4 bg-black/40 border border-white/10 rounded-xl">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="sugarTracking"
                  checked={formData.sugarEnabled}
                  onChange={(e) => setFormData({ ...formData, sugarEnabled: e.target.checked })}
                  className="w-5 h-5 accent-[#ff4e00]"
                />
                <label htmlFor="sugarTracking" className="text-sm font-bold uppercase tracking-widest">Track Sugar Intake</label>
              </div>
            </div>

            {formData.sugarEnabled && (
              <div className="space-y-6 animate-in fade-in slide-in-from-top-2 duration-300">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-white/40 mb-3">Daily Sugar Target (Grams)</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Low', val: 25, desc: 'Strict' },
                      { label: 'Mid', val: 50, desc: 'Moderate' },
                      { label: 'High', val: 90, desc: 'Relaxed' }
                    ].map(opt => (
                      <button
                        key={opt.label}
                        onClick={() => setFormData({ ...formData, sugarTarget: opt.val })}
                        className={`p-3 rounded-xl border text-center transition-all ${
                          formData.sugarTarget === opt.val ? 'border-[#ff4e00] bg-[#ff4e00]/10' : 'border-white/5 bg-black/20'
                        }`}
                      >
                        <p className="text-xs font-bold">{opt.val}g</p>
                        <p className="text-[8px] uppercase tracking-widest opacity-40">{opt.label}</p>
                      </button>
                    ))}
                  </div>
                  <div className="mt-4">
                    <input
                      type="range"
                      min="10"
                      max="150"
                      step="5"
                      value={formData.sugarTarget}
                      onChange={(e) => setFormData({ ...formData, sugarTarget: parseInt(e.target.value) })}
                      className="w-full accent-[#ff4e00]"
                    />
                    <div className="flex justify-between text-[8px] font-bold uppercase tracking-widest text-white/20 mt-1">
                      <span>10g</span>
                      <span>{formData.sugarTarget}g</span>
                      <span>150g</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-4 bg-black/20 border border-white/5 rounded-xl">
                  <input
                    type="checkbox"
                    id="sugarWarning"
                    checked={formData.sugarWarningEnabled}
                    onChange={(e) => setFormData({ ...formData, sugarWarningEnabled: e.target.checked })}
                    className="w-4 h-4 accent-[#ff4e00]"
                  />
                  <label htmlFor="sugarWarning" className="text-[10px] font-bold uppercase tracking-widest text-white/60">Enable Over-Limit Warnings</label>
                </div>
              </div>
            )}

            <div className="flex gap-4">
              <button onClick={handleBack} className="flex-1 border border-white/10 py-4 rounded-xl uppercase tracking-widest">Back</button>
              <button 
                onClick={handleSubmit} 
                disabled={loading}
                className="flex-1 bg-[#ff4e00] font-bold py-4 rounded-xl uppercase tracking-widest disabled:opacity-50"
              >
                {loading ? 'Finalizing...' : 'Finish'}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-8">
        <a 
          href="https://buymeacoffee.com/aosterloh" 
          target="_blank" 
          rel="noopener noreferrer"
          className="text-[10px] text-white/10 hover:text-[#ff4e00] transition-colors uppercase tracking-[0.2em] font-bold"
        >
          Support the Developer
        </a>
      </div>

      {showInfo && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-[200] flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-[#151619] p-8 rounded-3xl border border-white/10 animate-in zoom-in-95 duration-300">
            <h3 className="text-xl font-bold uppercase tracking-tighter italic text-[#ff4e00] mb-4">{showInfo.title}</h3>
            <div className="space-y-4">
              <p className="text-sm text-white/70 leading-relaxed whitespace-pre-wrap">{showInfo.content}</p>
              {showInfo.successRate && (
                <div className="bg-[#ff4e00]/10 p-4 rounded-xl border border-[#ff4e00]/20">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#ff4e00] mb-1">Success Rate (Research Data)</p>
                  <p className="text-2xl font-black italic">{showInfo.successRate}</p>
                </div>
              )}
            </div>
            <button 
              onClick={() => setShowInfo(null)}
              className="w-full mt-8 py-4 bg-[#ff4e00]/10 hover:bg-[#ff4e00]/20 rounded-xl text-xs font-bold uppercase tracking-widest text-[#ff4e00] transition-all"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
