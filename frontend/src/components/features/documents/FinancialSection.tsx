import { Shield, CreditCard, AlertCircle, Wallet, Pencil, Check, X } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../../api/client';

interface FinancialSectionProps {
  data: any;
  aoId?: string;
  onDataUpdate?: (newData: any) => void;
}

export function FinancialSection({ data, aoId, onDataUpdate }: FinancialSectionProps) {
  const conditions = data.conditions_financieres;
  const cautionnementProvisoire = conditions?.cautionnement_provisoire;
  const cautionnementDefinitif = conditions?.cautionnement_definitif;
  const budget = data.informations_generales?.budget_previsionnel || 
                 data.budget_previsionnel || 
                 data.informations_generales?.budget_estimatif || 
                 data.budget_estimatif;

  // États pour l'édition du budget
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [editBudget, setEditBudget] = useState('');
  const [isSavingBudget, setIsSavingBudget] = useState(false);

  // États pour l'édition du cautionnement provisoire
  const [isEditingCaution, setIsEditingCaution] = useState(false);
  const [editCautionMontant, setEditCautionMontant] = useState('');
  const [isSavingCaution, setIsSavingCaution] = useState(false);

  // Handlers pour le budget
  const handleEditBudget = () => {
    let currentBudget = '';
    if (typeof budget === 'number') {
      currentBudget = budget.toString();
    } else if (typeof budget === 'string') {
      currentBudget = budget;
    } else if (budget?.montant) {
      currentBudget = budget.montant.toString();
    }
    setEditBudget(currentBudget);
    setIsEditingBudget(true);
  };

  const handleSaveBudget = async () => {
    if (!aoId || !editBudget) return;
    
    setIsSavingBudget(true);
    try {
      const budgetPath = data.informations_generales?.budget_previsionnel 
        ? 'informations_generales.budget_previsionnel'
        : 'informations_generales.budget_estimatif';
      
      await api.appelsOffres.updateJsonData(aoId, budgetPath, editBudget);
      
      if (onDataUpdate) {
        const fieldName = data.informations_generales?.budget_previsionnel 
          ? 'budget_previsionnel' 
          : 'budget_estimatif';
        onDataUpdate({
          ...data,
          informations_generales: {
            ...data.informations_generales,
            [fieldName]: editBudget
          }
        });
      }
      
      setIsEditingBudget(false);
    } catch (error) {
      console.error('Erreur lors de la sauvegarde du budget:', error);
    } finally {
      setIsSavingBudget(false);
    }
  };

  const handleCancelBudget = () => {
    setIsEditingBudget(false);
    setEditBudget('');
  };

  // Handlers pour le cautionnement provisoire
  const handleEditCaution = () => {
    const currentMontant = cautionnementProvisoire?.montant?.toString() || '';
    setEditCautionMontant(currentMontant);
    setIsEditingCaution(true);
  };

  const handleSaveCaution = async () => {
    if (!aoId) return;
    
    setIsSavingCaution(true);
    try {
      const montant = parseFloat(editCautionMontant) || 0;
      
      await api.appelsOffres.updateJsonData(
        aoId,
        'conditions_financieres.cautionnement_provisoire.montant',
        montant
      );
      
      if (montant > 0) {
        await api.appelsOffres.updateJsonData(
          aoId,
          'conditions_financieres.cautionnement_provisoire.exige',
          true
        );
      }
      
      if (onDataUpdate) {
        onDataUpdate({
          ...data,
          conditions_financieres: {
            ...data.conditions_financieres,
            cautionnement_provisoire: {
              ...data.conditions_financieres?.cautionnement_provisoire,
              montant: montant,
              exige: montant > 0
            }
          }
        });
      }
      
      setIsEditingCaution(false);
    } catch (error) {
      console.error('Erreur lors de la sauvegarde du cautionnement:', error);
    } finally {
      setIsSavingCaution(false);
    }
  };

  const handleCancelCaution = () => {
    setIsEditingCaution(false);
    setEditCautionMontant('');
  };

  // Handle budget as string or object
  const renderBudget = () => {
    if (!budget) return null;
    
    // Handle number
    if (typeof budget === 'number') {
      return (
        <div className="p-5 bg-emerald-50 rounded-xl border border-emerald-100">
          <div className="flex items-center gap-2 mb-2">
            <CreditCard className="h-5 w-5 text-emerald-600" />
            <h4 className="font-medium text-gray-700">Montant estimé</h4>
          </div>
          <p className="text-2xl font-bold text-emerald-700">{budget.toLocaleString('fr-MA')} DH</p>
        </div>
      );
    }
    
    // Handle string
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
      {/* Budget Estimatif */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/20 rounded-lg">
                <Wallet className="h-5 w-5 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Budget Estimatif</h3>
              </div>
            </div>
            {aoId && !isEditingBudget && budget && (
              <button
                onClick={handleEditBudget}
                className="p-2 text-white/80 hover:text-white hover:bg-white/20 rounded-lg transition-colors"
                title="Modifier le budget"
              >
                <Pencil className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
        
        <div className="p-6">
          {/* Formulaire d'édition du budget */}
          {isEditingBudget ? (
            <div className="p-5 bg-emerald-50 rounded-xl border border-emerald-200">
              <div className="flex items-center gap-2 mb-3">
                <CreditCard className="h-5 w-5 text-emerald-600" />
                <h4 className="font-medium text-gray-700">Modifier le budget</h4>
              </div>
              <div className="flex flex-wrap gap-3 items-end">
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Montant (DH)</label>
                  <input
                    type="text"
                    value={editBudget}
                    onChange={(e) => setEditBudget(e.target.value)}
                    placeholder="Ex: 1 500 000 DH"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={handleSaveBudget}
                    disabled={isSavingBudget || !editBudget}
                    className="flex items-center gap-1 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <Check className="h-4 w-4" />
                    {isSavingBudget ? 'Enregistrement...' : 'Enregistrer'}
                  </button>
                  <button
                    onClick={handleCancelBudget}
                    disabled={isSavingBudget}
                    className="flex items-center gap-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
                  >
                    <X className="h-4 w-4" />
                    Annuler
                  </button>
                </div>
              </div>
            </div>
          ) : budget ? (
            renderBudget()
          ) : (
            <div className="p-5 bg-gray-50 rounded-xl border border-gray-200 text-center">
              <p className="text-gray-500 mb-3">Aucun budget défini</p>
              {aoId && (
                <button
                  onClick={handleEditBudget}
                  className="inline-flex items-center gap-2 px-4 py-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                >
                  <Pencil className="h-4 w-4" />
                  Définir le budget
                </button>
              )}
            </div>
          )}
        </div>
      </div>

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
            {isEditingCaution ? (
              <div className="p-5 bg-amber-50 rounded-xl border border-amber-200">
                <div className="flex items-center gap-2 mb-3">
                  <Shield className="h-5 w-5 text-amber-600" />
                  <h4 className="font-semibold text-gray-800">Modifier le Cautionnement Provisoire</h4>
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Montant (DH)</label>
                    <input
                      type="number"
                      value={editCautionMontant}
                      onChange={(e) => setEditCautionMontant(e.target.value)}
                      placeholder="Ex: 100000"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={handleSaveCaution}
                      disabled={isSavingCaution}
                      className="flex items-center gap-1 px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <Check className="h-4 w-4" />
                      {isSavingCaution ? 'Enregistrement...' : 'Enregistrer'}
                    </button>
                    <button
                      onClick={handleCancelCaution}
                      disabled={isSavingCaution}
                      className="flex items-center gap-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
                    >
                      <X className="h-4 w-4" />
                      Annuler
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-5 bg-amber-50 rounded-xl border border-amber-200">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Shield className="h-5 w-5 text-amber-600" />
                    <h4 className="font-semibold text-gray-800">Cautionnement Provisoire</h4>
                  </div>
                  {aoId && (
                    <button
                      onClick={handleEditCaution}
                      className="p-1.5 text-gray-500 hover:text-amber-600 hover:bg-amber-100 rounded-lg transition-colors"
                      title="Modifier"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  )}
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
            )}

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