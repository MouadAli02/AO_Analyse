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

  const parseCurrency = (v: any): number => {
    if (v === null || v === undefined || v === '') return 0;
    if (typeof v === 'number') return v;
    if (typeof v === 'string') {
      const text = v.trim();
      const numberPattern = /\d{1,3}(?:[ \.,]\d{3})*(?:[\.,]\d+)?/g;
      const matches = text.match(numberPattern);
      if (!matches) return 0;
      let sum = 0;
      for (const m of matches) {
        let s = m.replace(/ /g, '');
        if (s.indexOf('.') !== -1 && s.indexOf(',') !== -1) {
          const lastDot = s.lastIndexOf('.');
          const lastComma = s.lastIndexOf(',');
          if (lastComma > lastDot) {
            s = s.replace(/\./g, '').replace(',', '.');
          } else {
            s = s.replace(/,/g, '');
          }
        } else if (s.indexOf(',') !== -1) {
          s = s.replace(/\./g, '').replace(',', '.');
        } else {
          s = s.replace(/\./g, '');
        }
        const n = parseFloat(s);
        if (!isNaN(n)) sum += n;
      }
      return sum;
    }
    return 0;
  };

  const formatBudget = (val: any) => {
    const n = parseCurrency(val);
    if (!n) return 'N/A';
    return n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' DH TTC';
  };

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
                  Budget: {formatBudget(lot.budget_previsionnel)}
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