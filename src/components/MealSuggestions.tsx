import React from 'react';
import { UserProfile } from '../types';

interface MealSuggestionsProps {
  profile: UserProfile;
}

export const MealSuggestions: React.FC<MealSuggestionsProps> = ({ profile }) => {
  const suggestions = {
    Pescatarian: [
      { name: 'Smoked Trout Salad', desc: 'High protein, healthy fats. Perfect for recovery.' },
      { name: 'Quark with Berries', desc: 'Slow-digesting casein for muscle preservation.' },
      { name: 'Lentil Stew', desc: 'Fiber-rich fuel for long days.' },
      { name: 'Grilled Salmon & Asparagus', desc: 'Omega-3s for joint health.' },
    ],
    Vegetarian: [
      { name: 'Greek Yogurt & Nuts', desc: 'Quick protein fix.' },
      { name: 'Chickpea Curry', desc: 'Complex carbs for sustained energy.' },
    ],
    Vegan: [
      { name: 'Tofu Scramble', desc: 'Clean protein source.' },
      { name: 'Quinoa Bowl', desc: 'Complete amino acid profile.' },
    ],
    None: [
      { name: 'Chicken Breast & Broccoli', desc: 'The high-performance classic.' },
      { name: 'Lean Beef Stir-fry', desc: 'Iron for oxygen transport.' },
    ]
  };

  const list = suggestions[profile.dietaryRestriction as keyof typeof suggestions] || suggestions.None;

  return (
    <div className="bg-[#151619] p-6 rounded-3xl border border-white/10">
      <p className="text-xs font-bold uppercase tracking-widest text-white/40 mb-4">Fuel Recommendations ({profile.dietaryRestriction})</p>
      <div className="space-y-3">
        {list.map((item, i) => (
          <div key={i} className="p-4 bg-black/40 border border-white/5 rounded-xl">
            <p className="text-sm font-bold text-[#ff4e00] uppercase tracking-widest">{item.name}</p>
            <p className="text-[10px] text-white/60 mt-1">{item.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
