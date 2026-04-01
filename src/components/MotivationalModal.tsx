import React from 'react';
import { Flame } from 'lucide-react';

interface MotivationalModalProps {
  insight: string;
  onClose: () => void;
  onAction?: () => void;
  actionLabel?: string;
}

export const MotivationalModal: React.FC<MotivationalModalProps> = ({ insight, onClose, onAction, actionLabel }) => (
  <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-[300] flex items-center justify-center p-6">
    <div className="max-w-md w-full bg-[#151619] p-8 rounded-[40px] border border-white/10 text-center space-y-6 shadow-2xl">
      <div className="bg-[#ff4e00]/20 w-16 h-16 rounded-full flex items-center justify-center mx-auto">
        <Flame className="text-[#ff4e00]" size={32} />
      </div>
      <h3 className="text-2xl font-black italic uppercase tracking-tighter text-[#ff4e00]">Coach Insight</h3>
      <p className="text-lg text-white/80 leading-relaxed italic">"{insight}"</p>
      {onAction ? (
        <button 
          onClick={onAction}
          className="w-full py-4 bg-[#ff4e00] rounded-2xl font-bold uppercase tracking-widest"
        >
          {actionLabel}
        </button>
      ) : (
        <button 
          onClick={onClose}
          className="w-full py-4 bg-[#ff4e00]/10 hover:bg-[#ff4e00]/20 rounded-2xl font-bold uppercase tracking-widest text-[#ff4e00] transition-all"
        >
          Dismiss
        </button>
      )}
    </div>
  </div>
);
