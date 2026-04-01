import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Legend, ReferenceArea } from 'recharts';
import { format, addWeeks, parseISO, differenceInWeeks, startOfWeek, isSameWeek } from 'date-fns';

interface WeightLossGraphProps {
  weightHistory: { date: string; weight: number }[];
  goalWeight: number;
  startDate: string;
  dailyCalorieTarget: number;
  plan: 'Sustainable' | 'Aggressive' | 'Performance';
  theme: 'light' | 'dark';
  weightUnit: 'kg' | 'lbs';
  className?: string;
}

export const WeightLossGraph: React.FC<WeightLossGraphProps> = ({ weightHistory, goalWeight, startDate, plan, theme, weightUnit, className }) => {
  const startWeight = weightHistory[0]?.weight || 0;
  const startDt = parseISO(startDate);
  
  const unitFactor = weightUnit === 'kg' ? 1 : 2.20462;

  // Weekly loss rates based on plan
  const rates = {
    Sustainable: 0.5 * unitFactor,
    Aggressive: 1.0 * unitFactor,
    Performance: 0.25 * unitFactor,
  };

  // Calculate how many weeks to show based on the SELECTED plan
  const currentRate = rates[plan];
  const weeksToGoal = startWeight > goalWeight ? Math.ceil((startWeight - goalWeight) / currentRate) : 12;
  const today = new Date();
  const currentWeekIndex = differenceInWeeks(today, startDt);
  const weeksToShow = Math.max(weeksToGoal, currentWeekIndex);

  const chartData = [];
  for (let i = 0; i <= weeksToShow; i++) {
    const weekDt = addWeeks(startDt, i);
    const weekLabel = `Week ${i}`;
    const dateStr = format(weekDt, 'MMM dd, yyyy');
    
    // Find actual weight for this week (latest entry in this week)
    const weekActuals = weightHistory.filter(h => {
      const hDate = parseISO(h.date);
      return isSameWeek(hDate, weekDt);
    });
    const actual = weekActuals.length > 0 ? weekActuals[weekActuals.length - 1].weight : null;

    const sustainable = Math.max(goalWeight, startWeight - (i * rates.Sustainable));
    const aggressive = Math.max(goalWeight, startWeight - (i * rates.Aggressive));
    const performance = Math.max(goalWeight, startWeight - (i * rates.Performance));

    chartData.push({
      week: i,
      weekLabel,
      date: dateStr,
      actual: i <= currentWeekIndex ? actual : null,
      sustainable: parseFloat(sustainable.toFixed(1)),
      aggressive: parseFloat(aggressive.toFixed(1)),
      performance: parseFloat(performance.toFixed(1)),
    });
  }

  const isLight = theme === 'light';

  // Generate alternating week bands with subtle brand colors
  const weekBands = [];
  for (let i = 0; i <= weeksToShow; i++) {
    const isEven = i % 2 === 0;
    const bandColor = isLight 
      ? (isEven ? "#ff4e0008" : "#00000003") 
      : (isEven ? "#ff4e0005" : "#ffffff02");
    
    weekBands.push(
      <ReferenceArea 
        key={i}
        x1={i} 
        x2={i + 1} 
        fill={bandColor}
        stroke="none"
      />
    );
  }

  return (
    <div className={`w-full rounded-3xl p-6 border transition-colors duration-500 flex flex-col ${isLight ? 'bg-white border-black/5' : 'bg-[#151619] border-white/10'} ${className || ''}`}>
      <div className="flex justify-between items-end mb-6">
        <div>
          <p className={`text-[10px] font-bold uppercase tracking-[0.2em] mb-1 ${isLight ? 'text-black/40' : 'text-white/40'}`}>Weight Journey</p>
          <h2 className="text-2xl font-black italic uppercase tracking-tighter">Timeline Analysis</h2>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ff4e00]">Target</p>
          <p className="text-xl font-black italic">{goalWeight}{weightUnit}</p>
        </div>
      </div>

      <div className="h-[400px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart 
            data={chartData} 
            margin={{ top: 10, right: 10, left: -20, bottom: 10 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={isLight ? "#00000010" : "#ffffff05"} vertical={false} />
            <XAxis 
              dataKey="week"
              type="number"
              domain={[0, weeksToShow]}
              stroke={isLight ? "#00000040" : "#ffffff20"} 
              fontSize={10} 
              tickLine={false}
              axisLine={false}
              tickFormatter={(val) => `W${val}`}
            />
            <YAxis 
              type="number"
              domain={[Math.floor(goalWeight - 2), Math.ceil(startWeight + 2)]}
              stroke={isLight ? "#00000040" : "#ffffff20"} 
              fontSize={10} 
              tickLine={false}
              axisLine={false}
              unit={weightUnit}
            />
            <Tooltip 
              contentStyle={{ 
                backgroundColor: isLight ? '#ffffff' : '#151619', 
                border: `1px solid ${isLight ? '#00000010' : '#ffffff10'}`, 
                borderRadius: '16px',
                fontSize: '12px',
                fontFamily: 'inherit',
                color: isLight ? '#000000' : '#ffffff'
              }}
              itemStyle={{ padding: '2px 0' }}
              cursor={{ stroke: isLight ? "#00000010" : "#ffffff10", strokeWidth: 1 }}
              labelFormatter={(val) => {
                const data = chartData.find(d => d.week === val);
                return data ? `${data.weekLabel} (${data.date})` : `Week ${val}`;
              }}
            />
            <Legend 
              verticalAlign="bottom" 
              align="center" 
              iconType="circle"
              wrapperStyle={{ paddingTop: '20px', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '1px' }}
            />
            
            {weekBands}

            <ReferenceLine 
              y={goalWeight} 
              stroke="#ff4e00" 
              strokeDasharray="5 5" 
              label={{ value: 'GOAL', position: 'insideBottomRight', fill: '#ff4e00', fontSize: 10, fontWeight: 'bold' }} 
            />

            {currentWeekIndex >= 0 && currentWeekIndex <= weeksToShow && (
              <ReferenceLine 
                x={currentWeekIndex} 
                stroke={isLight ? "#00000040" : "#ffffff40"} 
                strokeDasharray="3 3"
                label={{ value: 'TODAY', position: 'insideTopLeft', fill: isLight ? '#00000040' : '#ffffff40', fontSize: 8, fontWeight: 'bold' }}
              />
            )}

            {plan === 'Performance' && (
              <Line 
                type="monotone" 
                dataKey="performance" 
                name="Goal Path"
                stroke="#3b82f6" 
                strokeWidth={3} 
                strokeDasharray="3 3"
                dot={false}
                activeDot={false}
              />
            )}
            {plan === 'Sustainable' && (
              <Line 
                type="monotone" 
                dataKey="sustainable" 
                name="Goal Path"
                stroke="#22c55e" 
                strokeWidth={3} 
                strokeDasharray="3 3"
                dot={false}
                activeDot={false}
              />
            )}
            {plan === 'Aggressive' && (
              <Line 
                type="monotone" 
                dataKey="aggressive" 
                name="Goal Path"
                stroke="#ef4444" 
                strokeWidth={3} 
                strokeDasharray="3 3"
                dot={false}
                activeDot={false}
              />
            )}
            <Line 
              type="monotone" 
              dataKey="actual" 
              name={`Actual ${weightUnit.toUpperCase()}`}
              stroke="#ff4e00" 
              strokeWidth={4} 
              dot={{ fill: '#ff4e00', strokeWidth: 0, r: 4 }} 
              activeDot={{ r: 6, stroke: isLight ? '#ffffff' : '#0a0502', strokeWidth: 2 }}
              connectNulls
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-6 flex justify-center">
        {(() => {
          const rate = rates[plan];
          const weeks = Math.ceil((startWeight - goalWeight) / rate);
          const targetDate = addWeeks(startDt, weeks);
          
          return (
            <div className={`p-4 px-8 rounded-2xl border transition-all bg-[#ff4e00]/10 border-[#ff4e00] text-center`}>
              <p className="text-[8px] font-bold uppercase tracking-widest mb-1 text-[#ff4e00]">{plan} Strategy</p>
              <p className="text-xl font-black italic">{weeks} Weeks to Goal</p>
              <p className={`text-[10px] mt-1 ${isLight ? 'text-black/60' : 'text-white/60'}`}>
                Estimated Completion: {format(targetDate, 'MMMM yyyy')}
              </p>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
