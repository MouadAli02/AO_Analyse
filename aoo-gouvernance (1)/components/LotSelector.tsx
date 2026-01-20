import React from 'react';
import { Layers, Check, Square, CheckSquare } from 'lucide-react';
import { Lot } from '../types';

interface LotSelectorProps {
  lots: Lot[];
  selectedIndices: number[];
  onToggle: (index: number) => void;
}

export const LotSelector: React.FC<LotSelectorProps> = ({ lots, selectedIndices, onToggle }) => {
  if (lots.length <= 1) return null;

  return (
    <div className="mb-8">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-gray-700 font-medium">
            <Layers className="w-5 h-5 text-blue-600" />
            <span>Sélection des Lots ({selectedIndices.length})</span>
        </div>
        <span className="text-xs text-gray-400">Sélectionnez plusieurs lots pour cumuler les requis</span>
      </div>
      
      <div className="flex flex-wrap gap-3">
        {lots.map((lot, idx) => {
          const isSelected = selectedIndices.includes(idx);
          return (
            <button
              key={lot.numero_lot}
              onClick={() => onToggle(idx)}
              className={`
                relative group flex items-start gap-3 p-4 rounded-xl border-2 transition-all text-left w-full sm:w-auto min-w-[240px]
                ${isSelected 
                  ? 'border-blue-600 bg-blue-50/50 shadow-md ring-1 ring-blue-600' 
                  : 'border-gray-200 bg-white hover:border-blue-300 hover:shadow-sm'
                }
              `}
            >
              <div className={`
                w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm shrink-0 transition-colors
                ${isSelected ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-500 group-hover:bg-blue-100 group-hover:text-blue-600'}
              `}>
                {lot.numero_lot}
              </div>
              <div className="flex-1">
                 <h4 className={`font-bold text-sm ${isSelected ? 'text-blue-900' : 'text-gray-900'}`}>
                   {lot.intitule_lot || 'Sans titre'}
                 </h4>
                 <p className="text-xs text-gray-500 mt-1 line-clamp-2 max-w-[200px]">
                   {lot.objet_specifique || 'Pas de description'}
                 </p>
                 <div className="mt-2 text-xs font-mono font-medium text-gray-500">
                    Budget: {lot.budget_previsionnel?.toLocaleString() || 'N/A'} MAD
                 </div>
              </div>
              <div className={`absolute top-3 right-3 transition-colors ${isSelected ? 'text-blue-600' : 'text-gray-300 group-hover:text-blue-400'}`}>
                {isSelected ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5" />}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};