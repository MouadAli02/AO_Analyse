import { FileText, CreditCard, Users, Clock, AlertTriangle, Phone, FolderOpen } from 'lucide-react';

interface NavigationTabsProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

const tabs = [
  { id: 'envelopes', label: 'Enveloppes', icon: FileText },
  { id: 'documents', label: 'Documents', icon: FolderOpen },
  { id: 'team', label: 'Équipe Projet', icon: Users },
  { id: 'financial', label: 'Financier', icon: CreditCard },
  { id: 'deadlines', label: 'Délais', icon: Clock },
  { id: 'criteria', label: 'Critères', icon: AlertTriangle },
  { id: 'contact', label: 'Contact', icon: Phone },
];

export function NavigationTabs({ activeTab, onTabChange }: NavigationTabsProps) {
  return (
    <div className="mb-6">
      <nav className="flex overflow-x-auto border-b border-gray-200 bg-white rounded-t-lg">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                isActive
                  ? 'text-blue-600 border-blue-600 bg-blue-50/50'
                  : 'text-gray-500 border-transparent hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}