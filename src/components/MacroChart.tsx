import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

interface MacroChartProps {
  logged: { protein: number; carbs: number; fats: number };
  goal: { protein: number; carbs: number; fats: number };
  theme?: 'light' | 'dark';
}

export const MacroChart: React.FC<MacroChartProps> = ({ logged, goal, theme = 'dark' }) => {
  const macros = [
    { 
      name: 'Protein', 
      value: logged.protein, 
      target: goal.protein, 
      color: '#4285F4', // Google Blue
      bg: '#4285F420'
    },
    { 
      name: 'Carbs', 
      value: logged.carbs, 
      target: goal.carbs, 
      color: '#EA4335', // Google Red
      bg: '#EA433520'
    },
    { 
      name: 'Fats', 
      value: logged.fats, 
      target: goal.fats, 
      color: '#FBBC05', // Google Yellow
      bg: '#FBBC0520'
    },
  ];

  return (
    <div className="w-full space-y-4 py-2">
      {macros.map((macro) => {
        const percentage = Math.min(Math.round((macro.value / macro.target) * 100), 100);
        const displayPercentage = Math.round((macro.value / macro.target) * 100);
        
        return (
          <div key={macro.name} className="space-y-1">
            <div className="flex justify-between items-end">
              <span className={`text-[10px] font-bold uppercase tracking-widest ${theme === 'light' ? 'text-black/60' : 'text-white/60'}`}>
                {macro.name}
              </span>
              <span className={`text-[10px] font-bold ${theme === 'light' ? 'text-black/40' : 'text-white/40'}`}>
                {Math.round(macro.value)}g / {Math.round(macro.target)}g
              </span>
            </div>
            <div className={`relative h-6 w-full rounded-full overflow-hidden ${theme === 'light' ? 'bg-black/5' : 'bg-white/5'}`}>
              {/* Background/Target Bar */}
              <div className="absolute inset-0 w-full h-full opacity-10" style={{ backgroundColor: macro.color }} />
              
              {/* Progress Bar */}
              <div 
                className="h-full transition-all duration-1000 ease-out flex items-center justify-end px-3"
                style={{ 
                  width: `${percentage}%`, 
                  backgroundColor: macro.color,
                  boxShadow: `0 0 15px ${macro.color}40`
                }}
              >
                {percentage > 15 && (
                  <span className="text-[10px] font-black text-white drop-shadow-md">
                    {displayPercentage}%
                  </span>
                )}
              </div>
              
              {/* Percentage Overlay for small values */}
              {percentage <= 15 && (
                <div className="absolute inset-y-0 left-[calc(percentage+8px)] flex items-center px-3" style={{ left: `${percentage}%` }}>
                  <span className={`text-[10px] font-black ${theme === 'light' ? 'text-black/60' : 'text-white/60'}`}>
                    {displayPercentage}%
                  </span>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
