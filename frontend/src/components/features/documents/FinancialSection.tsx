import { Shield, CreditCard, AlertCircle, Wallet } from 'lucide-react';

interface FinancialSectionProps {
  data: any;
}

export function FinancialSection({ data }: FinancialSectionProps) {
  const conditions = data.conditions_financieres;
  const cautionnementProvisoire = conditions?.cautionnement_provisoire;
  const cautionnementDefinitif = conditions?.cautionnement_definitif;
  const budget = data.informations_generales?.budget_estimatif;

  // Handle budget as string or object
  const renderBudget = () => {
    if (!budget) return null;
    
    if (typeof budget === 'string') {
      return (
        <div className="p-5 bg-emerald-50 rounded-xl border border-emerald-100">
          <div className="flex items-center gap-2 mb-2">
            <CreditCard className="h-5 w-5 text-emerald-600" />
            <h4 className="font-medium text-gray-700">Montant estimé</h4>
          </div>
          <p className="text-2xl font-bold text-emerald-700">{budget}</p>
        </div>
      );
    }

    // Budget is an object
    return (
      <div className="grid md:grid-cols-2 gap-4">
        {budget.acquisition && (
          <div className="p-5 bg-emerald-50 rounded-xl border border-emerald-100">
            <div className="flex items-center gap-2 mb-2">
              <CreditCard className="h-5 w-5 text-emerald-600" />
              <h4 className="font-medium text-gray-700">Acquisition</h4>
            </div>
            <p className="text-2xl font-bold text-emerald-700">{budget.acquisition}</p>
          </div>
        )}
        {budget.maintenance && (
          <div className="p-5 bg-teal-50 rounded-xl border border-teal-100">
            <div className="flex items-center gap-2 mb-2">
              <CreditCard className="h-5 w-5 text-teal-600" />
              <h4 className="font-medium text-gray-700">Maintenance</h4>
            </div>
            <p className="text-2xl font-bold text-teal-700">{budget.maintenance}</p>
          </div>
        )}
        {budget.montant && (
          <div className="p-5 bg-emerald-50 rounded-xl border border-emerald-100 md:col-span-2">
            <div className="flex items-center gap-2 mb-2">
              <CreditCard className="h-5 w-5 text-emerald-600" />
              <h4 className="font-medium text-gray-700">Montant estimé</h4>
            </div>
            <p className="text-2xl font-bold text-emerald-700">{budget.montant}</p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-8">
      {/* Cautionnements */}
      {conditions && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/20 rounded-lg">
                <Shield className="h-5 w-5 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Garanties Financières</h3>
              </div>
            </div>
          </div>
          
          <div className="p-6 space-y-4">
            {cautionnementProvisoire?.exige && (
              <div className="p-5 bg-blue-50 rounded-xl border border-blue-100">
                <div className="flex items-center gap-2 mb-2">
                  <Shield className="h-5 w-5 text-blue-600" />
                  <h4 className="font-medium text-gray-700">Cautionnement Provisoire</h4>
                </div>
                {cautionnementProvisoire.montant && (
                  <p className="text-2xl font-bold text-blue-700">
                    {cautionnementProvisoire.montant.toLocaleString('fr-MA')} DH
                  </p>
                )}
              </div>
            )}
            
            {cautionnementDefinitif?.exige && (
              <div className="p-5 bg-indigo-50 rounded-xl border border-indigo-100">
                <div className="flex items-center gap-2 mb-2">
                  <Shield className="h-5 w-5 text-indigo-600" />
                  <h4 className="font-medium text-gray-700">Cautionnement Définitif</h4>
                </div>
                {cautionnementDefinitif.pourcentage && (
                  <p className="text-2xl font-bold text-indigo-700">
                    {cautionnementDefinitif.pourcentage}%
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      
      {/* Budget */}
      {budget && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/20 rounded-lg">
                <Wallet className="h-5 w-5 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Budget Estimatif</h3>
              </div>
            </div>
          </div>
          
          <div className="p-6">
            {renderBudget()}
          </div>
        </div>
      )}

      {/* Garanties Financières */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-lg">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Garanties Financières</h3>
            </div>
          </div>
        </div>
        
        <div className="p-6">
          <div className="grid md:grid-cols-2 gap-4">
            {/* Cautionnement Provisoire */}
            <div className="p-5 bg-amber-50 rounded-xl border border-amber-200">
              <div className="flex items-center gap-2 mb-3">
                <Shield className="h-5 w-5 text-amber-600" />
                <h4 className="font-semibold text-gray-800">Cautionnement Provisoire</h4>
              </div>
              <p className="text-2xl font-bold text-amber-600 mb-2">
                {cautionnementProvisoire?.montant ? `${cautionnementProvisoire.montant.toLocaleString('fr-MA')} DH` : 'Non spécifié'}
              </p>
              {cautionnementProvisoire?.exige !== undefined && (
                <p className="text-sm text-gray-600">
                  <span className="font-medium">Requis:</span> {cautionnementProvisoire.exige ? 'Oui' : 'Non'}
                </p>
              )}
            </div>

            {/* Cautionnement Définitif */}
            <div className="p-5 bg-blue-50 rounded-xl border border-blue-200">
              <div className="flex items-center gap-2 mb-3">
                <Shield className="h-5 w-5 text-blue-600" />
                <h4 className="font-semibold text-gray-800">Cautionnement Définitif</h4>
              </div>
              <p className="text-2xl font-bold text-blue-600">
                {cautionnementDefinitif?.pourcentage ? `${cautionnementDefinitif.pourcentage}%` : 'Non spécifié'}
              </p>
            </div>
          </div>

          <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-yellow-600 mt-0.5" />
              <p className="text-sm text-yellow-800">
                Le cautionnement provisoire doit être déposé via le portail des marchés publics.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}