import React from 'react';

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  icon?: React.ElementType;
  subValue?: string;
  urgent?: boolean;
  className?: string;
  textClassName?: string;
  labelClassName?: string;
}

export const StatCard: React.FC<StatCardProps> = ({ 
  label, 
  value, 
  icon: Icon, 
  subValue, 
  urgent,
  className,
  textClassName,
  labelClassName
}) => {
  const defaultClassName = urgent ? 'bg-red-50 border-red-100' : 'bg-white border-gray-200';
  const defaultTextClassName = urgent ? 'text-red-700' : 'text-gray-900';
  const defaultLabelClassName = urgent ? 'text-red-600' : 'text-gray-500';

  // Détection de texte long pour ajuster la taille et le wrapping
  const isLongText = typeof value === 'string' && value.length > 30;

  return (
    <div
      className={`p-4 rounded-2xl border ${className || defaultClassName} shadow-lg hover:shadow-xl transition-shadow duration-200 flex flex-col h-full transition-all min-h-[110px]`}
    >
      <div className="flex items-start justify-between mb-2">
        <span className={`text-xs font-bold uppercase tracking-wider ${labelClassName || defaultLabelClassName}`}>{label}</span>
        {Icon && <Icon className={`w-5 h-5 flex-shrink-0 ${labelClassName || defaultLabelClassName}`} />}
      </div>
      <div className="flex-1 flex flex-col justify-center items-center gap-1 w-full">
        <div
          className={`w-full flex flex-col items-center gap-1 text-center ${isLongText ? 'text-base font-semibold whitespace-pre-line' : 'text-2xl font-extrabold'} ${textClassName || defaultTextClassName}`}
          style={{ wordBreak: 'break-word', hyphens: 'auto', lineHeight: isLongText ? '1.4' : '1.1', letterSpacing: isLongText ? '0.01em' : '0' }}
        >
          {value}
        </div>
        {subValue && (
          <p className={`text-xs mt-1 font-medium leading-tight ${labelClassName || defaultLabelClassName}`}>{subValue}</p>
        )}
      </div>
    </div>
  );
};