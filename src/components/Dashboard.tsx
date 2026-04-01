import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, where, onSnapshot, addDoc, doc, updateDoc, getDocs, orderBy, limit, deleteDoc } from 'firebase/firestore';
import { useAuth } from '../AuthContext';
import { db } from '../firebase';
import { FoodLog, UserProfile } from '../types';
import { analyzeFoodImage } from '../services/geminiService';
import { MacroChart } from './MacroChart';
import { MealSuggestions } from './MealSuggestions';
import { WeightLossGraph } from './WeightLossGraph';
import { MotivationalModal } from './MotivationalModal';
import { format, isToday, parseISO, startOfDay } from 'date-fns';
import { Camera, Plus, LogOut, Timer, Trophy, Flame, Settings, ChevronLeft, Save, Image, Shield, Scale } from 'lucide-react';
import { logOut } from '../firebase';
import { getRandomInsight } from '../services/motivationalService';
import { calculateBMR, calculateTDEE, getAge, getActivityMultiplier, compressImage, lbsToKg, kgToLbs, cmToFtIn, ftInToCm } from '../lib/utils';

export const Dashboard: React.FC = () => {
  const { user, profile } = useAuth();
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [isLogging, setIsLogging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [manualCals, setManualCals] = useState('');
  const [manualSugar, setManualSugar] = useState('');
  const [manualName, setManualName] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [pendingAnalysis, setPendingAnalysis] = useState<FoodLog | null>(null);
  const [favorites, setFavorites] = useState<FoodLog[]>([]);
  const [showFavorites, setShowFavorites] = useState(false);
  const uniqueFavorites = useMemo(() => {
    const seen = new Set<string>();
    return favorites.filter(fav => {
      if (seen.has(fav.description)) return false;
      seen.add(fav.description);
      return true;
    });
  }, [favorites]);
  const [fastingTime, setFastingTime] = useState<number | null>(null);
  const [view, setView] = useState<'dashboard' | 'settings' | 'admin'>('dashboard');
  const [showLogoutInsight, setShowLogoutInsight] = useState(false);
  const [adminLogs, setAdminLogs] = useState<FoodLog[]>([]);
  const isAdmin = user?.email === 'aosterloh@gmail.com';
  const [logoutInsight, setLogoutInsight] = useState('');

  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showWeightPrompt, setShowWeightPrompt] = useState(false);
  const [dailyWeight, setDailyWeight] = useState('');
  const [promptWeightUnit, setPromptWeightUnit] = useState<'kg' | 'lbs'>('kg');
  const [logWeight, setLogWeight] = useState('');
  const [logModalWeightUnit, setLogModalWeightUnit] = useState<'kg' | 'lbs'>('kg');

  const [settingsData, setSettingsData] = useState({
    nickname: profile?.nickname || '',
    goalWeight: profile?.goalWeight || 0,
    currentWeight: profile?.weight || 0,
    weightUnit: profile?.weightUnit || 'kg',
    height: profile?.height || 0,
    heightUnit: profile?.heightUnit || 'cm',
    heightFt: profile?.heightUnit === 'ft' ? cmToFtIn(profile?.height || 0).ft : 0,
    heightIn: profile?.heightUnit === 'ft' ? cmToFtIn(profile?.height || 0).in : 0,
    fastingEnabled: profile?.fastingConfig?.enabled || false,
    fastingWindow: profile?.fastingConfig?.window || '16:8',
    sugarEnabled: !!(profile?.sugarConfig?.enabled || false),
    sugarTarget: profile?.sugarConfig?.target || 50,
    sugarWarningEnabled: !!(profile?.sugarConfig?.warningEnabled ?? true),
    theme: profile?.theme || 'dark',
    plan: profile?.plan || 'Sustainable',
    lifestyle: profile?.lifestyle || 'Sedentary',
    activityHours: profile?.activityHours || 0,
  });

  useEffect(() => {
    if (profile) {
      const heightInfo = cmToFtIn(profile.height || 0);
      setSettingsData({
        nickname: profile.nickname,
        goalWeight: profile.goalWeight,
        currentWeight: profile.weight,
        weightUnit: profile.weightUnit || 'kg',
        height: profile.height || 0,
        heightUnit: profile.heightUnit || 'cm',
        heightFt: heightInfo.ft,
        heightIn: heightInfo.in,
        fastingEnabled: !!(profile.fastingConfig?.enabled || false),
        fastingWindow: profile.fastingConfig?.window || '16:8',
        sugarEnabled: !!(profile.sugarConfig?.enabled || false),
        sugarTarget: profile.sugarConfig?.target || 50,
        sugarWarningEnabled: !!(profile.sugarConfig?.warningEnabled ?? true),
        theme: profile.theme || 'dark',
        plan: profile.plan || 'Sustainable',
        lifestyle: profile.lifestyle || 'Sedentary',
        activityHours: profile.activityHours || 0,
      });

      // Daily weight prompt logic
      const today = format(new Date(), 'yyyy-MM-dd');
      const hasLoggedToday = profile.weightHistory?.some(h => h.date === today);
      const skipPrompt = localStorage.getItem(`weight-prompt-skip-${today}`);
      
      if (!hasLoggedToday && !skipPrompt) {
        setShowWeightPrompt(true);
      } else {
        setShowWeightPrompt(false);
      }
      setPromptWeightUnit(profile.weightUnit || 'kg');
      setLogModalWeightUnit(profile.weightUnit || 'kg');
    }
  }, [profile]);

  const updateWeight = async (weightVal: string, unit: 'kg' | 'lbs') => {
    if (!user || !profile || !weightVal) return;
    const weight = parseFloat(weightVal);
    const today = format(new Date(), 'yyyy-MM-dd');
    
    // If the unit in the logger is different from the profile, we should probably update the profile unit too
    // or convert the weight to the profile's unit. 
    // The user's request "give option to use kg or pounds" implies they want to be able to switch.
    // Let's update the profile's unit to match what they just logged.
    
    const newHistory = [...(profile.weightHistory || [])];
    const existingIndex = newHistory.findIndex(h => h.date === today);
    
    if (existingIndex >= 0) {
      newHistory[existingIndex].weight = weight;
    } else {
      newHistory.push({ date: today, weight });
    }
    
    newHistory.sort((a, b) => a.date.localeCompare(b.date));

    // Recalculate BMR/TDEE if weight changed
    const weightInKg = unit === 'lbs' ? lbsToKg(weight) : weight;
    const age = getAge(profile.birthYear);
    const bmr = calculateBMR(weightInKg, profile.height, age);
    const tdee = calculateTDEE(bmr, profile.lifestyle, profile.activityHours);
    
    const plans = [
      { name: 'Sustainable', deficit: 500 },
      { name: 'Aggressive', deficit: 750 },
      { name: 'Performance', deficit: 300 },
    ];
    const selectedPlan = plans.find(p => p.name === profile.plan) || plans[0];
    const dailyCalorieTarget = Math.round(tdee - selectedPlan.deficit);

    await updateDoc(doc(db, 'users', user.uid), {
      weight: weight,
      weightUnit: unit,
      weightHistory: newHistory,
      dailyCalorieTarget
    });
  };

  const handleWeightSubmit = async () => {
    if (!user || !profile || !dailyWeight) return;
    setLoading(true);
    try {
      await updateWeight(dailyWeight, promptWeightUnit);
      setShowWeightPrompt(false);
      setDailyWeight('');
    } catch (err) {
      console.error("Error updating weight:", err);
    } finally {
      setLoading(false);
    }
  };

  const skipWeightPrompt = () => {
    const today = format(new Date(), 'yyyy-MM-dd');
    localStorage.setItem(`weight-prompt-skip-${today}`, 'true');
    setShowWeightPrompt(false);
  };

  useEffect(() => {
    const handleThemeChange = () => {
      const saved = localStorage.getItem('app-theme');
      if (saved && saved !== settingsData.theme) {
        setSettingsData(prev => ({ ...prev, theme: saved as 'light' | 'dark' }));
      }
    };
    window.addEventListener('storage', handleThemeChange);
    const observer = new MutationObserver(() => {
      const isLight = document.documentElement.classList.contains('light');
      const currentTheme = isLight ? 'light' : 'dark';
      if (currentTheme !== settingsData.theme) {
        setSettingsData(prev => ({ ...prev, theme: currentTheme }));
      }
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    return () => {
      window.removeEventListener('storage', handleThemeChange);
      observer.disconnect();
    };
  }, [settingsData.theme]);

  useEffect(() => {
    if (settingsData.theme === 'light') {
      document.documentElement.classList.add('light');
    } else {
      document.documentElement.classList.remove('light');
    }
    localStorage.setItem('app-theme', settingsData.theme);
  }, [settingsData.theme]);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'logs'),
      where('userId', '==', user.uid),
      where('date', '==', format(new Date(), 'yyyy-MM-dd'))
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setLogs(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as FoodLog)));
    });
    return unsubscribe;
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'logs'),
      where('userId', '==', user.uid),
      where('isFavorite', '==', true)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setFavorites(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as FoodLog)));
    });
    return unsubscribe;
  }, [user]);

  useEffect(() => {
    if (!user || !isAdmin || view !== 'admin') return;
    const q = query(
      collection(db, 'logs'),
      orderBy('timestamp', 'desc'),
      limit(100)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setAdminLogs(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as FoodLog)));
    });
    return unsubscribe;
  }, [user, isAdmin, view]);

  // Fasting Timer Logic
  useEffect(() => {
    if (profile?.fastingConfig?.enabled && profile.fastingConfig.startTime) {
      const interval = setInterval(() => {
        const start = new Date(profile.fastingConfig!.startTime!).getTime();
        const now = new Date().getTime();
        setFastingTime(now - start);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [profile]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setLoading(true);
    const reader = new FileReader();
    reader.onloadend = async () => {
      const rawBase64 = reader.result as string;
      try {
        const compressedBase64 = await compressImage(rawBase64);
        const analysis = await analyzeFoodImage(compressedBase64);
        const newLog: FoodLog = {
          userId: user.uid,
          date: format(new Date(), 'yyyy-MM-dd'),
          calories: analysis.calories,
          protein: analysis.protein,
          carbs: analysis.carbs,
          fats: analysis.fats,
          sugar: analysis.sugar,
          description: analysis.description,
          imageUrl: compressedBase64,
          timestamp: new Date().toISOString(),
          isFavorite: false,
        };
        setPendingAnalysis(newLog);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const [showSugarWarning, setShowSugarWarning] = useState(false);

  const handleSavePending = async () => {
    if (!user || !pendingAnalysis) return;
    setLoading(true);
    try {
      await addDoc(collection(db, 'logs'), {
        ...pendingAnalysis,
        isFavorite: isFavorite
      });
      await updateStreak();
      
      if (logWeight) {
        await updateWeight(logWeight, logModalWeightUnit);
      }

      // Check for sugar warning
      if (profile?.sugarConfig?.enabled && profile.sugarConfig.warningEnabled) {
        const newTotalSugar = totalSugar + (pendingAnalysis.sugar || 0);
        if (newTotalSugar >= profile.sugarConfig.target && totalSugar < profile.sugarConfig.target) {
          setShowSugarWarning(true);
        }
      }

      setPendingAnalysis(null);
      setIsLogging(false);
      setIsFavorite(false);
      setLogWeight('');
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleManualLog = async () => {
    if (!user || !manualCals || !manualName) return;
    const calories = parseInt(manualCals);
    const sugar = parseFloat(manualSugar) || 0;
    const newLog: FoodLog = {
      userId: user.uid,
      date: format(new Date(), 'yyyy-MM-dd'),
      calories,
      protein: calories * 0.075, // Simplified macro estimation for manual
      carbs: calories * 0.1,
      fats: calories * 0.033,
      sugar,
      description: manualName,
      timestamp: new Date().toISOString(),
      isFavorite,
    };
    await addDoc(collection(db, 'logs'), newLog);
    await updateStreak();

    if (logWeight) {
      await updateWeight(logWeight, logModalWeightUnit);
    }

    // Check for sugar warning
    if (profile?.sugarConfig?.enabled && profile.sugarConfig.warningEnabled) {
      const newTotalSugar = totalSugar + sugar;
      if (newTotalSugar >= profile.sugarConfig.target && totalSugar < profile.sugarConfig.target) {
        setShowSugarWarning(true);
      }
    }

    setManualCals('');
    setManualSugar('');
    setManualName('');
    setIsFavorite(false);
    setIsLogging(false);
    setLogWeight('');
  };

  const updateStreak = async () => {
    if (!user || !profile) return;
    const today = format(new Date(), 'yyyy-MM-dd');
    if (profile.lastLogDate === today) return;

    let newStreak = profile.streak;
    const yesterday = format(new Date(Date.now() - 86400000), 'yyyy-MM-dd');
    
    if (profile.lastLogDate === yesterday) {
      newStreak += 1;
    } else if (!profile.lastLogDate) {
      newStreak = 1;
    } else {
      newStreak = 1; // Reset if missed a day
    }

    const newBadges = [...(profile.badges || [])];
    if (newStreak === 3 && !newBadges.includes('The Glass Master')) newBadges.push('The Glass Master');
    if (newStreak === 14 && !newBadges.includes('Match Point')) newBadges.push('Match Point');
    if (newStreak === 30 && !newBadges.includes('Vibora Pro')) newBadges.push('Vibora Pro');

    await updateDoc(doc(db, 'users', user.uid), {
      streak: newStreak,
      lastLogDate: today,
      badges: newBadges
    });
  };

  const totalCals = logs.reduce((acc, log) => acc + log.calories, 0);
  const totalSugar = logs.reduce((acc, log) => acc + (log.sugar || 0), 0);
  const totalProtein = logs.reduce((acc, log) => acc + (log.protein || 0), 0);
  const totalCarbs = logs.reduce((acc, log) => acc + (log.carbs || 0), 0);
  const totalFats = logs.reduce((acc, log) => acc + (log.fats || 0), 0);

  const getGoalMacros = () => {
    switch (profile?.plan) {
      case 'Aggressive':
        return { protein: 40, carbs: 30, fats: 30 };
      case 'Performance':
        return { protein: 25, carbs: 50, fats: 25 };
      case 'Sustainable':
      default:
        return { protein: 30, carbs: 40, fats: 30 };
    }
  };

  const goalMacros = getGoalMacros();
  const dailyTarget = profile?.dailyCalorieTarget || 2000;
  const goalMacrosGrams = {
    protein: (dailyTarget * (goalMacros.protein / 100)) / 4,
    carbs: (dailyTarget * (goalMacros.carbs / 100)) / 4,
    fats: (dailyTarget * (goalMacros.fats / 100)) / 9
  };

  const loggedMacros = {
    protein: totalProtein,
    carbs: totalCarbs,
    fats: totalFats
  };
  const remainingCals = (profile?.dailyCalorieTarget || 0) - totalCals;

  const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const startFasting = async () => {
    if (!user) return;
    await updateDoc(doc(db, 'users', user.uid), {
      'fastingConfig.startTime': new Date().toISOString()
    });
  };

  const stopFasting = async () => {
    if (!user) return;
    await updateDoc(doc(db, 'users', user.uid), {
      'fastingConfig.startTime': null
    });
    setFastingTime(null);
  };

  const handleLogoutClick = () => {
    setLogoutInsight(getRandomInsight());
    setShowLogoutInsight(true);
  };

  const confirmLogout = () => {
    logOut();
  };

  const updateSettings = async () => {
    if (!user || !profile) return;
    const today = format(new Date(), 'yyyy-MM-dd');
    const newHistory = [...profile.weightHistory];
    
    if (settingsData.currentWeight !== profile.weight) {
      newHistory.push({ date: today, weight: settingsData.currentWeight });
    }

    const weightInKg = settingsData.weightUnit === 'lbs' ? lbsToKg(settingsData.currentWeight) : settingsData.currentWeight;
    let heightInCm = settingsData.height;
    if (settingsData.heightUnit === 'ft') {
      heightInCm = ftInToCm(settingsData.heightFt, settingsData.heightIn);
    }

    const age = getAge(profile.birthYear);
    const bmr = calculateBMR(weightInKg, heightInCm, age);
    const activityLevel = getActivityMultiplier(settingsData.lifestyle, settingsData.activityHours);
    const plans = [
      { name: 'Sustainable', deficit: 500 },
      { name: 'Aggressive', deficit: 750 },
      { name: 'Performance', deficit: 300 },
    ];
    const selectedPlan = plans.find(p => p.name === settingsData.plan) || plans[0];
    const tdee = calculateTDEE(bmr, settingsData.lifestyle, settingsData.activityHours);
    const dailyCalorieTarget = Math.round(tdee - selectedPlan.deficit);

    await updateDoc(doc(db, 'users', user.uid), {
      nickname: settingsData.nickname,
      goalWeight: settingsData.goalWeight,
      weight: settingsData.currentWeight,
      weightUnit: settingsData.weightUnit,
      height: heightInCm,
      heightUnit: settingsData.heightUnit,
      weightHistory: newHistory,
      theme: settingsData.theme,
      plan: settingsData.plan,
      lifestyle: settingsData.lifestyle,
      activityHours: settingsData.activityHours,
      activityLevel,
      dailyCalorieTarget,
      fastingConfig: {
        ...profile.fastingConfig,
        enabled: settingsData.fastingEnabled,
        window: settingsData.fastingWindow,
      },
      sugarConfig: {
        enabled: settingsData.sugarEnabled,
        target: settingsData.sugarTarget,
        warningEnabled: settingsData.sugarWarningEnabled,
      }
    });
    setView('dashboard');
  };

  const resetProfile = async () => {
    if (!user) return;
    setLoading(true);
    try {
      // 1. Delete all logs first to ensure clean state
      const q = query(collection(db, 'logs'), where('userId', '==', user.uid));
      const logSnap = await getDocs(q);
      const deletePromises = logSnap.docs.map(d => deleteDoc(doc(db, 'logs', d.id)));
      await Promise.all(deletePromises);

      // 2. Delete user profile document last
      // This will trigger the AuthContext to set profile to null and redirect to Onboarding
      await deleteDoc(doc(db, 'users', user.uid));
      
    } catch (err) {
      console.error("Error resetting profile:", err);
    } finally {
      setLoading(false);
    }
  };

  // Update version in localStorage without resetting profile
  useEffect(() => {
    const currentVersion = '0.80';
    const lastVersion = localStorage.getItem('fuel_coach_version');
    if (lastVersion !== currentVersion) {
      localStorage.setItem('fuel_coach_version', currentVersion);
    }
  }, []);

  const resetAllUsers = async () => {
    if (!user || !isAdmin) return;
    setLoading(true);
    try {
      // 1. Delete all logs
      const logsSnap = await getDocs(collection(db, 'logs'));
      const logDeletes = logsSnap.docs.map(d => deleteDoc(doc(db, 'logs', d.id)));
      await Promise.all(logDeletes);

      // 2. Delete all users
      const usersSnap = await getDocs(collection(db, 'users'));
      const userDeletes = usersSnap.docs.map(d => deleteDoc(doc(db, 'users', d.id)));
      await Promise.all(userDeletes);

      alert("All user data has been purged.");
      setView('dashboard');
      window.location.reload(); // Force reload to clear local state
    } catch (err) {
      console.error("Error resetting all users:", err);
      alert("Purge failed. Check console.");
    } finally {
      setLoading(false);
    }
  };

  const renderAdmin = () => (
    <div className={`fixed inset-0 z-[150] overflow-y-auto p-6 transition-colors duration-500 ${settingsData.theme === 'light' ? 'bg-[#f5f5f0] text-[#1a1a1a]' : 'bg-[#0a0502] text-white'}`}>
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <button 
            onClick={() => setView('dashboard')}
            className={`flex items-center gap-2 font-bold uppercase tracking-widest text-xs ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}
          >
            <ChevronLeft size={16} /> Back to Dashboard
          </button>
          <div className="flex items-center gap-6">
            <button 
              onClick={() => {
                if (window.confirm("NUCLEAR OPTION: This will delete ALL users and ALL logs from the entire database. Are you absolutely sure?")) {
                  resetAllUsers();
                }
              }}
              className="px-4 py-2 bg-red-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-700 transition-colors"
            >
              Reset All Users
            </button>
            <h2 className="text-2xl font-black italic uppercase tracking-tighter text-[#ff4e00]">Admin Protocol</h2>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {adminLogs.map(log => (
            <div 
              key={log.id} 
              className={`rounded-3xl border overflow-hidden transition-colors duration-500 ${
                settingsData.theme === 'light' ? 'bg-white border-black/5' : 'bg-[#151619] border-white/10'
              }`}
            >
              <div className="aspect-square relative">
                {log.imageUrl ? (
                  <img 
                    src={log.imageUrl} 
                    alt={log.description} 
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full bg-black/20 flex items-center justify-center">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-white/20">No Image</p>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex flex-col justify-end p-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#ff4e00] mb-1">{format(new Date(log.timestamp), 'MMM d, HH:mm')}</p>
                  <h4 className="text-sm font-black italic uppercase tracking-tighter text-white truncate">{log.description}</h4>
                </div>
              </div>
              <div className="p-4 grid grid-cols-2 gap-3">
                <div className="bg-black/5 rounded-xl p-2">
                  <p className="text-[8px] font-bold uppercase tracking-widest opacity-40 mb-0.5">Calories</p>
                  <p className="text-sm font-black italic">{log.calories} <span className="text-[8px] not-italic opacity-20">kcal</span></p>
                </div>
                <div className="bg-black/5 rounded-xl p-2">
                  <p className="text-[8px] font-bold uppercase tracking-widest opacity-40 mb-0.5">Protein</p>
                  <p className="text-sm font-black italic">{Math.round(log.protein)} <span className="text-[8px] not-italic opacity-20">g</span></p>
                </div>
                <div className="bg-black/5 rounded-xl p-2">
                  <p className="text-[8px] font-bold uppercase tracking-widest opacity-40 mb-0.5">Added Sugar</p>
                  <p className="text-sm font-black italic">{Math.round(log.sugar || 0)} <span className="text-[8px] not-italic opacity-20">g</span></p>
                </div>
              </div>
            </div>
          ))}
        </div>
        
        {adminLogs.length === 0 && (
          <div className="text-center py-20 opacity-20">
            <Shield size={48} className="mx-auto mb-4" />
            <p className="font-bold uppercase tracking-widest text-sm">No logs detected in perimeter</p>
          </div>
        )}
      </div>
    </div>
  );

  const renderSettings = () => (
    <div className={`fixed inset-0 z-[150] overflow-y-auto p-6 transition-colors duration-500 ${settingsData.theme === 'light' ? 'bg-[#f5f5f0] text-[#1a1a1a]' : 'bg-[#0a0502] text-white'}`}>
      <div className="max-w-lg mx-auto space-y-8">
        <div className="flex items-center gap-4">
          <button onClick={() => setView('dashboard')} className={`p-2 rounded-full ${settingsData.theme === 'light' ? 'bg-black/5' : 'bg-white/5'}`}>
            <ChevronLeft size={24} />
          </button>
          <h2 className="text-3xl font-black italic uppercase tracking-tighter">Settings</h2>
        </div>

        <div className="space-y-6">
          <div className="space-y-2">
            <label className={`text-[10px] font-bold uppercase tracking-widest ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Nickname</label>
            <input 
              type="text"
              value={settingsData.nickname}
              onChange={(e) => setSettingsData({...settingsData, nickname: e.target.value})}
              className={`w-full border rounded-2xl p-4 outline-none focus:border-[#ff4e00] transition-colors duration-500 ${
                settingsData.theme === 'light' ? 'bg-white border-black/5 text-black' : 'bg-[#151619] border-white/10 text-white'
              }`}
            />
          </div>

          <div className="space-y-2">
            <label className={`text-[10px] font-bold uppercase tracking-widest ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Lifestyle Activity</label>
            <select 
              value={settingsData.lifestyle}
              onChange={(e) => setSettingsData({...settingsData, lifestyle: e.target.value})}
              className={`w-full border rounded-2xl p-4 outline-none focus:border-[#ff4e00] transition-colors duration-500 ${
                settingsData.theme === 'light' ? 'bg-white border-black/5 text-black' : 'bg-[#151619] border-white/10 text-white'
              }`}
            >
              <option value="Sedentary">Sedentary (Mostly sitting)</option>
              <option value="Lightly Active">Lightly Active (Standing/Walking)</option>
              <option value="Active">Active (Constant movement)</option>
              <option value="Very Active">Very Active (Manual labor)</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className={`text-[10px] font-bold uppercase tracking-widest ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Weekly Training (Hours)</label>
            <input 
              type="number"
              step="0.5"
              value={settingsData.activityHours}
              onChange={(e) => setSettingsData({...settingsData, activityHours: Number(e.target.value)})}
              className={`w-full border rounded-2xl p-4 outline-none focus:border-[#ff4e00] transition-colors duration-500 ${
                settingsData.theme === 'light' ? 'bg-white border-black/5 text-black' : 'bg-[#151619] border-white/10 text-white'
              }`}
            />
          </div>

          <div className="space-y-2">
            <label className={`text-[10px] font-bold uppercase tracking-widest ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Weight Unit</label>
            <div className={`flex border rounded-2xl p-1 transition-colors duration-500 ${
              settingsData.theme === 'light' ? 'bg-white border-black/5' : 'bg-[#151619] border-white/10'
            }`}>
              <button
                onClick={() => {
                  if (settingsData.weightUnit === 'lbs') {
                    setSettingsData({
                      ...settingsData,
                      weightUnit: 'kg',
                      currentWeight: settingsData.currentWeight ? Number(lbsToKg(settingsData.currentWeight).toFixed(1)) : 0,
                      goalWeight: settingsData.goalWeight ? Number(lbsToKg(settingsData.goalWeight).toFixed(1)) : 0
                    });
                  }
                }}
                className={`flex-1 py-3 text-xs font-bold rounded-xl transition-all ${settingsData.weightUnit === 'kg' ? 'bg-[#ff4e00] text-white' : 'opacity-40'}`}
              >
                KG
              </button>
              <button
                onClick={() => {
                  if (settingsData.weightUnit === 'kg') {
                    setSettingsData({
                      ...settingsData,
                      weightUnit: 'lbs',
                      currentWeight: settingsData.currentWeight ? Number(kgToLbs(settingsData.currentWeight).toFixed(1)) : 0,
                      goalWeight: settingsData.goalWeight ? Number(kgToLbs(settingsData.goalWeight).toFixed(1)) : 0
                    });
                  }
                }}
                className={`flex-1 py-3 text-xs font-bold rounded-xl transition-all ${settingsData.weightUnit === 'lbs' ? 'bg-[#ff4e00] text-white' : 'opacity-40'}`}
              >
                LBS
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className={`text-[10px] font-bold uppercase tracking-widest ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Height</label>
              <div className={`flex border rounded-lg p-0.5 ${settingsData.theme === 'light' ? 'bg-black/5 border-black/5' : 'bg-white/5 border-white/10'}`}>
                <button
                  onClick={() => {
                    if (settingsData.heightUnit === 'ft') {
                      const cm = ftInToCm(settingsData.heightFt || 0, settingsData.heightIn || 0);
                      setSettingsData({ ...settingsData, heightUnit: 'cm', height: Math.round(cm) });
                    }
                  }}
                  className={`px-3 py-1 text-[8px] font-bold rounded-md transition-all ${settingsData.heightUnit === 'cm' ? 'bg-[#ff4e00] text-white' : 'text-white/40'}`}
                >
                  CM
                </button>
                <button
                  onClick={() => {
                    if (settingsData.heightUnit === 'cm') {
                      const { ft, in: inch } = cmToFtIn(settingsData.height || 0);
                      setSettingsData({ ...settingsData, heightUnit: 'ft', heightFt: ft, heightIn: inch });
                    }
                  }}
                  className={`px-3 py-1 text-[8px] font-bold rounded-md transition-all ${settingsData.heightUnit === 'ft' ? 'bg-[#ff4e00] text-white' : 'text-white/40'}`}
                >
                  FT/IN
                </button>
              </div>
            </div>
            {settingsData.heightUnit === 'cm' ? (
              <input 
                type="number"
                value={settingsData.height}
                onChange={(e) => setSettingsData({...settingsData, height: Number(e.target.value)})}
                className={`w-full border rounded-2xl p-4 outline-none focus:border-[#ff4e00] transition-colors duration-500 ${
                  settingsData.theme === 'light' ? 'bg-white border-black/5 text-black' : 'bg-[#151619] border-white/10 text-white'
                }`}
              />
            ) : (
              <div className="flex gap-4">
                <div className="flex-1 relative">
                  <input 
                    type="number"
                    value={settingsData.heightFt}
                    onChange={(e) => setSettingsData({...settingsData, heightFt: Number(e.target.value)})}
                    className={`w-full border rounded-2xl p-4 outline-none focus:border-[#ff4e00] transition-colors duration-500 pr-10 ${
                      settingsData.theme === 'light' ? 'bg-white border-black/5 text-black' : 'bg-[#151619] border-white/10 text-white'
                    }`}
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-bold opacity-20">FT</span>
                </div>
                <div className="flex-1 relative">
                  <input 
                    type="number"
                    value={settingsData.heightIn}
                    onChange={(e) => setSettingsData({...settingsData, heightIn: Number(e.target.value)})}
                    className={`w-full border rounded-2xl p-4 outline-none focus:border-[#ff4e00] transition-colors duration-500 pr-10 ${
                      settingsData.theme === 'light' ? 'bg-white border-black/5 text-black' : 'bg-[#151619] border-white/10 text-white'
                    }`}
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-bold opacity-20">IN</span>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label className={`text-[10px] font-bold uppercase tracking-widest ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Current Weight ({settingsData.weightUnit})</label>
            <input 
              type="number"
              value={settingsData.currentWeight}
              onChange={(e) => setSettingsData({...settingsData, currentWeight: Number(e.target.value)})}
              className={`w-full border rounded-2xl p-4 outline-none focus:border-[#ff4e00] transition-colors duration-500 ${
                settingsData.theme === 'light' ? 'bg-white border-black/5 text-black' : 'bg-[#151619] border-white/10 text-white'
              }`}
            />
          </div>

          <div className="space-y-2">
            <label className={`text-[10px] font-bold uppercase tracking-widest ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Goal Weight ({settingsData.weightUnit})</label>
            <input 
              type="number"
              value={settingsData.goalWeight}
              onChange={(e) => setSettingsData({...settingsData, goalWeight: Number(e.target.value)})}
              className={`w-full border rounded-2xl p-4 outline-none focus:border-[#ff4e00] transition-colors duration-500 ${
                settingsData.theme === 'light' ? 'bg-white border-black/5 text-black' : 'bg-[#151619] border-white/10 text-white'
              }`}
            />
          </div>

          <div className="pt-4 space-y-4">
            <div className={`flex items-center justify-between p-4 border rounded-2xl transition-colors duration-500 ${
              settingsData.theme === 'light' ? 'bg-white border-black/5' : 'bg-[#151619] border-white/10'
            }`}>
              <label className="text-xs font-bold uppercase tracking-widest">Weight Loss Plan</label>
              <select 
                value={settingsData.plan}
                onChange={(e) => setSettingsData({...settingsData, plan: e.target.value as any})}
                className={`bg-transparent outline-none text-xs font-bold uppercase tracking-widest ${settingsData.theme === 'light' ? 'text-black' : 'text-white'}`}
              >
                <option value="Sustainable">Sustainable (0.5kg/w) - Recommended</option>
                <option value="Aggressive">Aggressive (1.0kg/w)</option>
                <option value="Performance">Performance (0.25kg/w)</option>
              </select>
            </div>

            <div className={`flex items-center justify-between p-4 border rounded-2xl transition-colors duration-500 ${
              settingsData.theme === 'light' ? 'bg-white border-black/5' : 'bg-[#151619] border-white/10'
            }`}>
              <label className="text-xs font-bold uppercase tracking-widest">Added Sugar Tracking</label>
              <input 
                type="checkbox"
                checked={settingsData.sugarEnabled}
                onChange={(e) => setSettingsData({...settingsData, sugarEnabled: e.target.checked})}
                className="w-5 h-5 accent-[#ff4e00]"
              />
            </div>

            {settingsData.sugarEnabled && (
              <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                <div className="space-y-2">
                  <label className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Daily Added Sugar Target (g)</label>
                  <input 
                    type="number"
                    value={settingsData.sugarTarget}
                    onChange={(e) => setSettingsData({...settingsData, sugarTarget: Number(e.target.value)})}
                    className={`w-full border rounded-2xl p-4 outline-none focus:border-[#ff4e00] transition-colors duration-500 ${
                      settingsData.theme === 'light' ? 'bg-white border-black/5 text-black' : 'bg-[#151619] border-white/10 text-white'
                    }`}
                  />
                </div>
                <div className={`flex items-center justify-between p-4 border rounded-2xl transition-colors duration-500 ${
                  settingsData.theme === 'light' ? 'bg-white border-black/5' : 'bg-[#151619] border-white/10'
                }`}>
                  <label className="text-xs font-bold uppercase tracking-widest">Over-Limit Warning</label>
                  <input 
                    type="checkbox"
                    checked={settingsData.sugarWarningEnabled}
                    onChange={(e) => setSettingsData({...settingsData, sugarWarningEnabled: e.target.checked})}
                    className="w-5 h-5 accent-[#ff4e00]"
                  />
                </div>
              </div>
            )}

            <div className={`flex items-center justify-between p-4 border rounded-2xl transition-colors duration-500 ${
              settingsData.theme === 'light' ? 'bg-white border-black/5' : 'bg-[#151619] border-white/10'
            }`}>
              <label className="text-xs font-bold uppercase tracking-widest">Theme Mode</label>
              <select 
                value={settingsData.theme}
                onChange={(e) => setSettingsData({...settingsData, theme: e.target.value as 'light' | 'dark'})}
                className={`bg-transparent outline-none text-xs font-bold uppercase tracking-widest ${settingsData.theme === 'light' ? 'text-black' : 'text-white'}`}
              >
                <option value="dark">Dark (Athletic)</option>
                <option value="light">Light (Clean)</option>
              </select>
            </div>

            <div className={`flex items-center justify-between p-4 border rounded-2xl transition-colors duration-500 ${
              settingsData.theme === 'light' ? 'bg-white border-black/5' : 'bg-[#151619] border-white/10'
            }`}>
              <label className="text-xs font-bold uppercase tracking-widest">Intermittent Fasting</label>
              <input 
                type="checkbox"
                checked={settingsData.fastingEnabled}
                onChange={(e) => setSettingsData({...settingsData, fastingEnabled: e.target.checked})}
                className="w-5 h-5 accent-[#ff4e00]"
              />
            </div>

            {settingsData.fastingEnabled && (
              <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
                <label className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Fasting Protocol</label>
                <select 
                  value={settingsData.fastingWindow}
                  onChange={(e) => setSettingsData({...settingsData, fastingWindow: e.target.value})}
                  className={`w-full border rounded-2xl p-4 outline-none focus:border-[#ff4e00] transition-colors duration-500 ${
                    settingsData.theme === 'light' ? 'bg-white border-black/5 text-black' : 'bg-[#151619] border-white/10 text-white'
                  }`}
                >
                  <option value="16:8">16:8 (Standard)</option>
                  <option value="18:6">18:6 (Advanced)</option>
                  <option value="20:4">20:4 (Warrior)</option>
                  <option value="12:12">12:12 (Beginner)</option>
                </select>
              </div>
            )}
          </div>

          <button 
            onClick={updateSettings}
            className="w-full py-5 bg-[#ff4e00] rounded-2xl font-black uppercase tracking-widest flex items-center justify-center gap-3"
          >
            <Save size={20} />
            Save Changes
          </button>

          <div className="pt-8 border-t border-white/5">
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/20 mb-4 text-center">Danger Zone</p>
            <button 
              onClick={() => setShowResetConfirm(true)}
              className="w-full py-4 border border-red-500/30 text-red-500 rounded-2xl font-bold uppercase tracking-widest text-xs hover:bg-red-500/10 transition-all"
            >
              Reset Profile & Start Over
            </button>
          </div>
        </div>
      </div>

      {showResetConfirm && (
        <MotivationalModal 
          insight="CRITICAL WARNING: This will permanently DELETE your entire profile, all weight history, all food logs, streaks, and badges. This action is irreversible. You will be returned to the onboarding screen to start a completely fresh journey."
          onAction={resetProfile}
          actionLabel="DELETE EVERYTHING"
          onClose={() => setShowResetConfirm(false)}
        />
      )}
    </div>
  );

  const getFastingStatus = () => {
    if (!profile?.fastingConfig?.enabled || !profile.fastingConfig.startTime) return null;
    
    const start = new Date(profile.fastingConfig.startTime).getTime();
    const now = new Date().getTime();
    const elapsed = now - start;
    
    const [fastHours, eatHours] = (profile.fastingConfig.window || '16:8').split(':').map(Number);
    const fastMs = fastHours * 3600000;
    const totalCycleMs = (fastHours + eatHours) * 3600000;
    
    const cycleElapsed = elapsed % totalCycleMs;
    
    if (cycleElapsed < fastMs) {
      return { status: 'fasting', remaining: fastMs - cycleElapsed };
    } else {
      return { status: 'eating', remaining: totalCycleMs - cycleElapsed };
    }
  };

  const fastingStatus = getFastingStatus();

  return (
    <div className={`min-h-screen transition-colors duration-500 ${settingsData.theme === 'light' ? 'bg-[#f5f5f0] text-[#1a1a1a]' : 'bg-[#0a0502] text-white'} font-sans pb-24`}>
      {/* Fasting/Eating Banner */}
      {fastingStatus && (
        <div className={`w-full py-2 text-center text-[10px] font-black uppercase tracking-[0.3em] transition-colors duration-500 ${
          fastingStatus.status === 'fasting' ? 'bg-red-600 text-white' : 'bg-green-600 text-white'
        }`}>
          {fastingStatus.status} window: {formatTime(fastingStatus.remaining)} remaining
        </div>
      )}

      {/* Header */}
      <header className={`p-6 border-b transition-colors duration-500 sticky top-0 z-50 ${
        settingsData.theme === 'light' ? 'bg-white border-black/5' : 'bg-[#151619] border-white/5'
      }`}>
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-[#ff4e00] rounded-xl flex items-center justify-center font-black italic text-xl text-white">F</div>
            <div>
              <h1 className="text-xl font-black italic text-[#ff4e00] uppercase tracking-tighter flex items-center gap-2">
                My Fuel Coach <span className="text-[10px] not-italic font-bold bg-[#ff4e00]/10 px-1.5 py-0.5 rounded text-[#ff4e00] tracking-normal">v0.80</span>
              </h1>
              <p className={`text-[10px] uppercase tracking-[0.2em] ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>{profile?.nickname}</p>
            </div>
          </div>
          <div className="flex gap-2">
            {isAdmin && (
              <button 
                onClick={() => setView('admin')}
                className={`p-2 rounded-full transition-all hidden md:flex ${settingsData.theme === 'light' ? 'bg-white hover:bg-black/5 border border-black/5' : 'bg-white/5 hover:bg-white/10'}`}
                title="Admin View"
              >
                <Shield size={18} className={settingsData.theme === 'light' ? 'text-black/60' : 'text-white/60'} />
              </button>
            )}
            <button 
              onClick={() => setView('settings')}
              className={`p-2 rounded-full transition-all ${settingsData.theme === 'light' ? 'bg-white hover:bg-black/5 border border-black/5' : 'bg-white/5 hover:bg-white/10'}`}
            >
              <Settings size={18} className={settingsData.theme === 'light' ? 'text-black/60' : 'text-white/60'} />
            </button>
            <button 
              onClick={handleLogoutClick}
              className={`p-2 rounded-full transition-all ${settingsData.theme === 'light' ? 'bg-white hover:bg-black/5 border border-black/5' : 'bg-white/5 hover:bg-white/10'}`}
            >
              <LogOut size={18} className={settingsData.theme === 'light' ? 'text-black/60' : 'text-white/60'} />
            </button>
          </div>
        </div>
      </header>

      <main className="p-6 max-w-7xl mx-auto w-full">
        {/* Sugar Traffic Light */}
        {profile?.sugarConfig?.enabled && (
          <div className={`mb-6 p-4 rounded-2xl border flex items-center justify-between transition-colors duration-500 ${
            settingsData.theme === 'light' ? 'bg-white border-black/5' : 'bg-[#151619] border-white/10'
          }`}>
            <div className="flex items-center gap-4">
              <div className="flex gap-1.5">
                <div className={`w-3 h-3 rounded-full shadow-[0_0_10px_rgba(34,197,94,0.4)] ${totalSugar < profile.sugarConfig.target * 0.7 ? 'bg-green-500' : 'bg-green-500/20'}`} />
                <div className={`w-3 h-3 rounded-full shadow-[0_0_10px_rgba(234,179,8,0.4)] ${totalSugar >= profile.sugarConfig.target * 0.7 && totalSugar < profile.sugarConfig.target ? 'bg-yellow-500' : 'bg-yellow-500/20'}`} />
                <div className={`w-3 h-3 rounded-full shadow-[0_0_10px_rgba(239,68,68,0.4)] ${totalSugar >= profile.sugarConfig.target ? 'bg-red-500' : 'bg-red-500/20'}`} />
              </div>
              <div>
                <p className={`text-[10px] font-bold uppercase tracking-widest ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Added Sugar Totals</p>
                <p className="text-xs font-black italic">
                  {Math.round(totalSugar)}g <span className="text-[10px] not-italic opacity-40">/ {profile.sugarConfig.target}g</span>
                </p>
              </div>
            </div>
            {totalSugar >= profile.sugarConfig.target && profile.sugarConfig.warningEnabled && (
              <div className="flex items-center gap-2 text-red-500 animate-pulse">
                <Shield size={14} />
                <p className="text-[10px] font-bold uppercase tracking-widest">Limit Exceeded</p>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Weight Progress Graph */}
          {profile && (
            <WeightLossGraph 
              weightHistory={profile.weightHistory} 
              goalWeight={profile.goalWeight} 
              startDate={profile.startDate}
              dailyCalorieTarget={profile.dailyCalorieTarget}
              plan={profile.plan}
              theme={settingsData.theme}
              weightUnit={profile.weightUnit || 'kg'}
              className="lg:col-span-8"
            />
          )}

          {/* Fuel Remaining */}
          <div className={`lg:col-span-4 p-6 rounded-3xl border relative overflow-hidden group flex flex-col justify-center transition-colors duration-500 ${
            settingsData.theme === 'light' ? 'bg-white border-black/5' : 'bg-[#151619] border-white/10'
          }`}>
            <div className={`absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity ${settingsData.theme === 'light' ? 'text-black' : 'text-white'}`}>
              <Trophy size={80} />
            </div>
            <div className="relative z-10">
              <p className={`text-xs font-bold uppercase tracking-widest mb-1 ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Fuel Remaining</p>
              <h2 className="text-6xl font-black italic tracking-tighter mb-2">
                {remainingCals} <span className={`text-sm uppercase tracking-widest not-italic ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>kcal</span>
              </h2>
              <div className={`w-full h-2 rounded-full overflow-hidden ${settingsData.theme === 'light' ? 'bg-black/5' : 'bg-white/5'}`}>
                <div 
                  className="bg-[#ff4e00] h-full transition-all duration-1000 ease-out" 
                  style={{ width: `${Math.min(100, (totalCals / (profile?.dailyCalorieTarget || 1)) * 100)}%` }}
                />
              </div>
              <div className={`flex justify-between mt-3 text-[10px] font-bold uppercase tracking-widest ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>
                <span>Consumed: {totalCals}</span>
                <span>Target: {profile?.dailyCalorieTarget}</span>
              </div>
            </div>
          </div>

          {/* Streak Praise */}
          {profile?.streak && profile.streak > 0 && (
            <div className="lg:col-span-12 bg-[#ff4e00]/10 border border-[#ff4e00]/30 p-4 rounded-2xl flex items-center gap-4 animate-in fade-in slide-in-from-top-4 duration-700">
              <div className="bg-[#ff4e00] p-3 rounded-xl shadow-[0_0_20px_rgba(255,78,0,0.4)]">
                <Flame size={24} className="text-white" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#ff4e00]">{profile.streak}-Day Volley Streak!</p>
                <p className="text-sm text-white/80">You're crushing the consistency game, champ.</p>
              </div>
            </div>
          )}

          {/* Macro Chart */}
          <div className={`lg:col-span-4 p-6 rounded-3xl border transition-colors duration-500 ${
            settingsData.theme === 'light' ? 'bg-white border-black/5' : 'bg-[#151619] border-white/10'
          }`}>
            <div className="flex justify-between items-center mb-4">
              <p className={`text-xs font-bold uppercase tracking-widest ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Macro Distribution</p>
              <div className="flex gap-2">
                <span className="text-[8px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#ff4e00]/10 text-[#ff4e00]">Logged</span>
                <span className="text-[8px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/5 text-white/40">vs Goal</span>
              </div>
            </div>
            <MacroChart 
              logged={loggedMacros} 
              goal={goalMacrosGrams} 
              theme={settingsData.theme} 
            />
            <div className="grid grid-cols-3 gap-2 mt-4">
              <div className={`p-3 rounded-xl border text-center ${settingsData.theme === 'light' ? 'bg-black/5 border-black/5' : 'bg-black/40 border-white/5'}`}>
                <p className={`text-[10px] uppercase tracking-widest mb-1 ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Protein</p>
                <p className="text-sm font-bold">{Math.round(totalProtein)}g</p>
                <p className="text-[8px] opacity-40 mt-1">Goal: {Math.round(goalMacrosGrams.protein)}g</p>
              </div>
              <div className={`p-3 rounded-xl border text-center ${settingsData.theme === 'light' ? 'bg-black/5 border-black/5' : 'bg-black/40 border-white/5'}`}>
                <p className={`text-[10px] uppercase tracking-widest mb-1 ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Carbs</p>
                <p className="text-sm font-bold">{Math.round(totalCarbs)}g</p>
                <p className="text-[8px] opacity-40 mt-1">Goal: {Math.round(goalMacrosGrams.carbs)}g</p>
              </div>
              <div className={`p-3 rounded-xl border text-center ${settingsData.theme === 'light' ? 'bg-black/5 border-black/5' : 'bg-black/40 border-white/5'}`}>
                <p className={`text-[10px] uppercase tracking-widest mb-1 ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Fats</p>
                <p className="text-sm font-bold">{Math.round(totalFats)}g</p>
                <p className="text-[8px] opacity-40 mt-1">Goal: {Math.round(goalMacrosGrams.fats)}g</p>
              </div>
            </div>
          </div>

          {/* Fasting Timer */}
          {profile?.fastingConfig?.enabled && (
            <div className={`lg:col-span-4 p-6 rounded-3xl border flex flex-col justify-center transition-colors duration-500 ${
              settingsData.theme === 'light' ? 'bg-white border-black/5' : 'bg-[#151619] border-white/10'
            }`}>
              <div className="flex justify-between items-center mb-4">
                <div className="flex flex-col">
                  <p className={`text-xs font-bold uppercase tracking-widest ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Fasting Protocol</p>
                  <p className="text-[10px] font-black text-[#ff4e00] uppercase tracking-[0.2em] mt-1">{profile.fastingConfig.window || '16:8'} Window</p>
                </div>
                <Timer size={16} className="text-[#ff4e00]" />
              </div>
              {fastingTime !== null ? (
                <div className="text-center py-4">
                  <p className="text-4xl font-mono font-bold tracking-widest mb-4">{formatTime(fastingTime)}</p>
                  <button 
                    onClick={stopFasting}
                    className={`w-full py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all ${
                      settingsData.theme === 'light' ? 'bg-black/5 hover:bg-black/10' : 'bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    Break Fast
                  </button>
                </div>
              ) : (
                <button 
                  onClick={startFasting}
                  className="w-full py-4 bg-[#ff4e00] rounded-xl text-xs font-bold uppercase tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all text-white"
                >
                  Start Fasting Window
                </button>
              )}
            </div>
          )}

          {/* Badges */}
          <div className={`lg:col-span-4 p-6 rounded-3xl border transition-colors duration-500 ${
            settingsData.theme === 'light' ? 'bg-white border-black/5' : 'bg-[#151619] border-white/10'
          }`}>
            <p className={`text-xs font-bold uppercase tracking-widest mb-4 ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Achievements</p>
            <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
              {['The Master', 'Match Point', 'Pro'].map(badge => (
                <div 
                  key={badge}
                  className={`flex-shrink-0 w-24 h-24 rounded-2xl flex flex-col items-center justify-center p-2 text-center transition-all ${
                    profile?.badges?.includes(badge) 
                      ? 'bg-[#ff4e00]/20 border border-[#ff4e00]/40 text-[#ff4e00]' 
                      : settingsData.theme === 'light' ? 'bg-black/5 border-black/5 text-black/20 grayscale' : 'bg-white/5 border border-white/5 text-white/20 grayscale'
                  }`}
                >
                  <Trophy size={24} className="mb-2" />
                  <p className="text-[8px] font-bold uppercase leading-tight">{badge}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Meal Suggestions */}
          <div className="lg:col-span-8">
            {profile && <MealSuggestions profile={profile} />}
          </div>

          {/* Coach Tip */}
          <div className="lg:col-span-4 p-6 bg-gradient-to-br from-[#ff4e00] to-[#f27d26] rounded-3xl shadow-xl shadow-[#ff4e00]/20 flex flex-col justify-center">
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/60 mb-2">Coach Tip of the Day</p>
            <p className="text-sm font-medium leading-relaxed italic">
              "Hydration is key for performance. Add electrolytes to your water to maintain focus during high-intensity workouts."
            </p>
          </div>
        </div>
      </main>

      {/* Weight Prompt Modal */}
      {showWeightPrompt && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-[200] flex items-center justify-center p-4">
          <div className={`w-full max-w-md rounded-[40px] p-8 border transition-colors duration-500 ${
            settingsData.theme === 'light' ? 'bg-white border-black/5' : 'bg-[#151619] border-white/10'
          }`}>
            <div className="flex items-center gap-4 mb-6">
              <div className="w-12 h-12 bg-[#ff4e00] rounded-2xl flex items-center justify-center shadow-lg shadow-[#ff4e00]/20">
                <Trophy className="text-white" size={24} />
              </div>
              <div>
                <h3 className="text-2xl font-black italic uppercase tracking-tighter">Daily Check-in</h3>
                <p className={`text-[10px] font-bold uppercase tracking-widest ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>Log your current weight</p>
              </div>
            </div>

            <div className="space-y-6">
              <div className="flex justify-center">
                <div className="inline-flex bg-black/40 border border-white/10 rounded-xl p-1">
                  <button
                    onClick={() => {
                      if (promptWeightUnit === 'lbs') {
                        setPromptWeightUnit('kg');
                        if (dailyWeight) {
                          setDailyWeight(lbsToKg(parseFloat(dailyWeight)).toFixed(1));
                        }
                      }
                    }}
                    className={`px-6 py-2 text-xs font-bold rounded-lg transition-all ${promptWeightUnit === 'kg' ? 'bg-[#ff4e00] text-white' : 'text-white/40'}`}
                  >
                    KG
                  </button>
                  <button
                    onClick={() => {
                      if (promptWeightUnit === 'kg') {
                        setPromptWeightUnit('lbs');
                        if (dailyWeight) {
                          setDailyWeight(kgToLbs(parseFloat(dailyWeight)).toFixed(1));
                        }
                      }
                    }}
                    className={`px-6 py-2 text-xs font-bold rounded-lg transition-all ${promptWeightUnit === 'lbs' ? 'bg-[#ff4e00] text-white' : 'text-white/40'}`}
                  >
                    LBS
                  </button>
                </div>
              </div>

              <div>
                <label className={`block text-[10px] font-bold uppercase tracking-widest mb-2 ${settingsData.theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>
                  Current Weight ({promptWeightUnit})
                </label>
                <input
                  type="number"
                  step="0.1"
                  autoFocus
                  value={dailyWeight}
                  onChange={(e) => setDailyWeight(e.target.value)}
                  placeholder={profile?.weight?.toString() || "0.0"}
                  className={`w-full border rounded-2xl p-6 text-2xl font-black italic outline-none focus:border-[#ff4e00] transition-all ${
                    settingsData.theme === 'light' ? 'bg-black/5 border-black/5 text-black' : 'bg-black/40 border-white/10 text-white'
                  }`}
                />
              </div>

              <div className="flex flex-col gap-3">
                <button
                  onClick={handleWeightSubmit}
                  disabled={!dailyWeight || loading}
                  className="w-full bg-[#ff4e00] text-white font-black py-5 rounded-2xl uppercase tracking-[0.2em] hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                >
                  {loading ? 'Updating...' : 'Log Weight'}
                </button>
                <button
                  onClick={skipWeightPrompt}
                  className={`w-full py-4 text-[10px] font-bold uppercase tracking-widest opacity-40 hover:opacity-100 transition-opacity`}
                >
                  Log Later Today
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Logging Modal */}
      {isLogging && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-[100] flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#151619] rounded-t-[40px] sm:rounded-[40px] p-8 border border-white/10 animate-in slide-in-from-bottom-full duration-500">
            <div className="w-12 h-1.5 bg-white/10 rounded-full mx-auto mb-8 sm:hidden" />
            <h3 className="text-2xl font-black italic uppercase tracking-tighter mb-6">Log Your Fuel</h3>
            
            {pendingAnalysis ? (
              <div className="space-y-6 animate-in fade-in zoom-in duration-300">
                <div className="relative aspect-square w-full rounded-3xl overflow-hidden border border-white/10">
                  <img 
                    src={pendingAnalysis.imageUrl} 
                    alt="Analyzed food" 
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent flex flex-col justify-end p-6">
                    <p className="text-xs font-bold uppercase tracking-widest text-[#ff4e00] mb-1">Analysis Result</p>
                    <h4 className="text-xl font-black italic uppercase tracking-tighter leading-tight">{pendingAnalysis.description}</h4>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-black/40 border border-white/10 rounded-2xl p-4">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-1">Calories</p>
                    <p className="text-2xl font-black italic">{pendingAnalysis.calories} <span className="text-[10px] not-italic text-white/20">kcal</span></p>
                  </div>
                  <div className="bg-black/40 border border-white/10 rounded-2xl p-4">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-1">Protein</p>
                    <p className="text-2xl font-black italic">{Math.round(pendingAnalysis.protein)} <span className="text-[10px] not-italic text-white/20">g</span></p>
                  </div>
                </div>

                <div className="flex items-center gap-3 px-4">
                  <input 
                    type="checkbox" 
                    id="isFavoritePending"
                    checked={isFavorite}
                    onChange={(e) => setIsFavorite(e.target.checked)}
                    className="w-5 h-5 accent-[#ff4e00] rounded-lg"
                  />
                  <label htmlFor="isFavoritePending" className="text-xs font-bold uppercase tracking-widest text-white/40 cursor-pointer">
                    Save as Favorite
                  </label>
                </div>

                <div className="relative">
                  <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-white/20">
                    <Scale size={18} />
                  </div>
                  <input 
                    type="number" 
                    step="0.1"
                    value={logWeight}
                    onChange={(e) => setLogWeight(e.target.value)}
                    placeholder={`Current Weight (${logModalWeightUnit})`}
                    className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 pl-12 pr-24 focus:border-[#ff4e00] outline-none transition-all"
                  />
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 flex bg-white/5 rounded-lg p-0.5 border border-white/10">
                    <button 
                      onClick={() => {
                        if (logModalWeightUnit === 'lbs') {
                          setLogModalWeightUnit('kg');
                          if (logWeight) {
                            setLogWeight(lbsToKg(parseFloat(logWeight)).toFixed(1));
                          }
                        }
                      }}
                      className={`px-2 py-1 text-[10px] font-bold rounded-md transition-all ${logModalWeightUnit === 'kg' ? 'bg-[#ff4e00] text-white' : 'text-white/40'}`}
                    >
                      KG
                    </button>
                    <button 
                      onClick={() => {
                        if (logModalWeightUnit === 'kg') {
                          setLogModalWeightUnit('lbs');
                          if (logWeight) {
                            setLogWeight(kgToLbs(parseFloat(logWeight)).toFixed(1));
                          }
                        }
                      }}
                      className={`px-2 py-1 text-[10px] font-bold rounded-md transition-all ${logModalWeightUnit === 'lbs' ? 'bg-[#ff4e00] text-white' : 'text-white/40'}`}
                    >
                      LBS
                    </button>
                  </div>
                </div>

                <div className="flex gap-4">
                  <button 
                    onClick={() => setPendingAnalysis(null)}
                    className="flex-1 py-4 border border-white/10 rounded-2xl font-bold uppercase tracking-widest text-xs text-[#ff4e00]"
                  >
                    Retake
                  </button>
                  <button 
                    onClick={handleSavePending}
                    className="flex-[2] py-4 bg-[#ff4e00] rounded-2xl font-bold uppercase tracking-widest"
                  >
                    Confirm & Log
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <label className="relative block group cursor-pointer">
                    <div className="w-full py-8 border-2 border-dashed border-white/10 rounded-3xl flex flex-col items-center justify-center group-hover:border-[#ff4e00]/50 transition-all">
                      <Camera size={24} className="text-white/20 group-hover:text-[#ff4e00] transition-all mb-2" />
                      <p className="text-[10px] font-bold uppercase tracking-widest text-white/40">Take Photo</p>
                    </div>
                    <input type="file" accept="image/*" capture="environment" onChange={handleImageUpload} className="hidden" />
                  </label>
                  <label className="relative block group cursor-pointer">
                    <div className="w-full py-8 border-2 border-dashed border-white/10 rounded-3xl flex flex-col items-center justify-center group-hover:border-[#ff4e00]/50 transition-all">
                      <Image size={24} className="text-white/20 group-hover:text-[#ff4e00] transition-all mb-2" />
                      <p className="text-[10px] font-bold uppercase tracking-widest text-white/40">From Gallery</p>
                    </div>
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                  </label>
                </div>

                <div className="relative">
                  <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-white/20">
                    <Plus size={18} />
                  </div>
                  <input 
                    type="text" 
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="Food Name"
                    className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 pl-12 focus:border-[#ff4e00] outline-none transition-all"
                  />
                  {uniqueFavorites.length > 0 && (
                    <button 
                      onClick={() => setShowFavorites(!showFavorites)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-bold uppercase tracking-widest text-[#ff4e00] hover:text-[#ff6321]"
                    >
                      Favorites
                    </button>
                  )}
                </div>

                {showFavorites && uniqueFavorites.length > 0 && (
                  <div className="bg-black/40 border border-white/10 rounded-2xl p-2 max-h-40 overflow-y-auto space-y-1">
                    {uniqueFavorites.map((fav, idx) => (
                      <button 
                        key={idx}
                        onClick={() => {
                          setManualName(fav.description);
                          setManualCals(fav.calories.toString());
                          setShowFavorites(false);
                        }}
                        className="w-full text-left p-3 hover:bg-white/5 rounded-xl transition-colors flex justify-between items-center"
                      >
                        <span className="text-sm font-medium">{fav.description}</span>
                        <span className="text-xs text-white/40">{fav.calories} kcal</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="relative">
                  <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-white/20">
                    <Flame size={18} />
                  </div>
                  <input 
                    type="number" 
                    value={manualCals}
                    onChange={(e) => setManualCals(e.target.value)}
                    placeholder="Total Calories"
                    className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 pl-12 focus:border-[#ff4e00] outline-none transition-all"
                  />
                </div>

                <div className="relative">
                  <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-white/20">
                    <Plus size={18} className="rotate-45" />
                  </div>
                  <input 
                    type="number" 
                    value={manualSugar}
                    onChange={(e) => setManualSugar(e.target.value)}
                    placeholder="Added Sugar (g)"
                    className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 pl-12 focus:border-[#ff4e00] outline-none transition-all"
                  />
                </div>

                <div className="relative">
                  <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-white/20">
                    <Scale size={18} />
                  </div>
                  <input 
                    type="number" 
                    step="0.1"
                    value={logWeight}
                    onChange={(e) => setLogWeight(e.target.value)}
                    placeholder={`Current Weight (${logModalWeightUnit})`}
                    className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 pl-12 pr-24 focus:border-[#ff4e00] outline-none transition-all"
                  />
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 flex bg-white/5 rounded-lg p-0.5 border border-white/10">
                    <button 
                      onClick={() => {
                        if (logModalWeightUnit === 'lbs') {
                          setLogModalWeightUnit('kg');
                          if (logWeight) {
                            setLogWeight(lbsToKg(parseFloat(logWeight)).toFixed(1));
                          }
                        }
                      }}
                      className={`px-2 py-1 text-[10px] font-bold rounded-md transition-all ${logModalWeightUnit === 'kg' ? 'bg-[#ff4e00] text-white' : 'text-white/40'}`}
                    >
                      KG
                    </button>
                    <button 
                      onClick={() => {
                        if (logModalWeightUnit === 'kg') {
                          setLogModalWeightUnit('lbs');
                          if (logWeight) {
                            setLogWeight(kgToLbs(parseFloat(logWeight)).toFixed(1));
                          }
                        }
                      }}
                      className={`px-2 py-1 text-[10px] font-bold rounded-md transition-all ${logModalWeightUnit === 'lbs' ? 'bg-[#ff4e00] text-white' : 'text-white/40'}`}
                    >
                      LBS
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3 px-4">
                  <input 
                    type="checkbox" 
                    id="isFavorite"
                    checked={isFavorite}
                    onChange={(e) => setIsFavorite(e.target.checked)}
                    className="w-5 h-5 accent-[#ff4e00] rounded-lg"
                  />
                  <label htmlFor="isFavorite" className="text-xs font-bold uppercase tracking-widest text-white/40 cursor-pointer">
                    Save as Favorite
                  </label>
                </div>

                <button 
                  onClick={handleManualLog}
                  disabled={!manualCals || !manualName}
                  className="w-full py-4 bg-[#ff4e00] rounded-2xl font-bold uppercase tracking-widest disabled:opacity-50"
                >
                  Log Entry
                </button>
              <button 
                onClick={() => setIsLogging(false)}
                className="w-full py-4 text-[#ff4e00] font-bold uppercase tracking-widest text-xs"
              >
                Cancel
              </button>
            </div>
            )}
          </div>
        </div>
      )}

      {/* Loading Overlay */}
      {loading && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[200] flex flex-col items-center justify-center">
          <div className="w-12 h-12 border-4 border-[#ff4e00] border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-xs font-bold uppercase tracking-widest text-[#ff4e00] animate-pulse">Analyzing Fuel Composition...</p>
        </div>
      )}

      {/* Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black to-transparent pointer-events-none">
        <div className="max-w-md mx-auto flex flex-col items-center gap-4 pointer-events-auto">
          <button 
            onClick={() => setIsLogging(true)}
            className="w-16 h-16 bg-[#ff4e00] rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(255,78,0,0.5)] hover:scale-110 active:scale-95 transition-all"
          >
            <Plus size={32} className="text-white" />
          </button>
          
          <a 
            href="https://buymeacoffee.com/aosterloh" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-[8px] text-white/10 hover:text-[#ff4e00] transition-colors uppercase tracking-[0.3em] font-bold"
          >
            Support the Developer
          </a>
        </div>
      </nav>

      {view === 'settings' && renderSettings()}
      {view === 'admin' && renderAdmin()}

      {showLogoutInsight && (
        <MotivationalModal 
          insight={logoutInsight} 
          onAction={confirmLogout} 
          actionLabel="Exit App"
          onClose={() => setShowLogoutInsight(false)}
        />
      )}

      {showSugarWarning && (
        <MotivationalModal 
          insight={`ADDED SUGAR LIMIT REACHED: You've hit your daily target of ${profile?.sugarConfig?.target}g. Be mindful of any additional added sugar intake for the rest of the day to stay on track with your ${profile?.plan} plan.`}
          onAction={() => setShowSugarWarning(false)}
          actionLabel="Understood"
          onClose={() => setShowSugarWarning(false)}
        />
      )}
    </div>
  );
};
