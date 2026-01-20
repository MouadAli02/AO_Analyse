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
  
  return (
    <div className={`p-4 rounded-xl border ${className || defaultClassName} shadow-sm flex flex-col justify-between h-full transition-all min-h-[100px]`}>
      <div className="flex items-start justify-between mb-2">
        <span className={`text-xs font-semibold uppercase tracking-wider ${labelClassName || defaultLabelClassName}`}>
          {label}
        </span>
        {Icon && <Icon className={`w-4 h-4 flex-shrink-0 ${labelClassName || defaultLabelClassName}`} />}
      </div>
      <div className="flex-1 flex flex-col justify-end">
        <div className={`text-base font-bold leading-tight ${textClassName || defaultTextClassName}`} style={{ wordWrap: 'break-word', overflowWrap: 'break-word' }}>
          {value}
        </div>
        {subValue && (
          <p className={`text-xs mt-1.5 font-medium leading-tight ${labelClassName || defaultLabelClassName}`}>{subValue}</p>
        )}
      </div>
    </div>
  );
};