import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, Loader2 } from 'lucide-react';
import { api, AppelOffre } from '../api/client';
import { TenderHeader } from '../components/features/tenders/TenderHeader';
import { NavigationTabs } from '../components/features/tenders/NavigationTabs';
import { EnvelopesSection } from '../components/features/documents/EnvelopesSection';
import { OriginalDocumentsSection } from '../components/features/documents/OriginalDocumentsSection';
import { TeamSection } from '../components/features/tenders/TeamSection';
import { FinancialSection } from '../components/features/documents/FinancialSection';
import { DeadlinesSection } from '../components/features/tenders/DeadlinesSection';
import { CriteriaSection } from '../components/features/documents/CriteriaSection';
import { ContactSection } from '../components/features/tenders/ContactSection';

export function TenderDetailView() {
  const { numeroAo } = useParams<{ numeroAo: string }>();
  const navigate = useNavigate();
  const [ao, setAo] = useState<AppelOffre | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('envelopes');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [tenderData, setTenderData] = useState<any>(null);

  useEffect(() => {
    if (numeroAo) {
      fetchAO(decodeURIComponent(numeroAo));
    }
  }, [numeroAo]);

  const fetchAO = async (aoNumero: string) => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchError } = await api.appelsOffres.getByNumero(aoNumero);

      if (fetchError) throw fetchError;
      if (!data) throw new Error('Appel d\'offres non trouvé');
      
      setAo(data);
      setTenderData(data.json_data || data.jsonData);
    } catch (err: any) {
      console.error('Erreur lors du chargement:', err);
      setError(err.message || 'Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  };

  const handleDataUpdate = async (newData: any) => {
    setTenderData(newData);
    setHasUnsavedChanges(true);
    
    // Sauvegarde automatique
    if (ao) {
      setSaving(true);
      try {
        const { error: updateError } = await api.appelsOffres.update(ao.id, {
          json_data: newData
        });

        if (updateError) throw updateError;
        setHasUnsavedChanges(false);
      } catch (err: any) {
        console.error('Erreur lors de la sauvegarde:', err);
        // On garde hasUnsavedChanges à true en cas d'erreur
      } finally {
        setSaving(false);
      }
    }
  };

  const handleBack = () => {
    navigate('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 text-blue-600 animate-spin mx-auto mb-3" />
          <p className="text-gray-500">Chargement...</p>
        </div>
      </div>
    );
  }

  if (error || !ao) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <button
            onClick={handleBack}
            className="mb-6 inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 font-medium transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour au tableau de bord
          </button>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
            <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-gray-800 mb-2">Erreur</h2>
            <p className="text-gray-600">{error || 'Appel d\'offres non trouvé'}</p>
          </div>
        </div>
      </div>
    );
  }

  // Check if data is valid
  if (!tenderData || typeof tenderData !== 'object') {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <button
            onClick={handleBack}
            className="mb-6 inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 font-medium transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour au tableau de bord
          </button>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
            <AlertTriangle className="h-12 w-12 text-amber-500 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-gray-800 mb-2">Données invalides</h2>
            <p className="text-gray-600">Les données de cet appel d'offres sont manquantes ou invalides.</p>
          </div>
        </div>
      </div>
    );
  }

  const renderActiveSection = () => {
    // Extraire le numéro de lot si les données sont allotis
    const isAlloti = tenderData?.informations_generales?.alloti || tenderData?.lots?.length > 0;
    const lotNumber = isAlloti && tenderData?.lots?.[0]?.numero_lot ? tenderData.lots[0].numero_lot : 1;
    
    switch (activeTab) {
      case 'envelopes':
        return <EnvelopesSection data={tenderData} aoId={ao?.id} onDataUpdate={handleDataUpdate} lotNumber={lotNumber} />;
      case 'documents':
        return ao?.id ? <OriginalDocumentsSection aoId={ao.id} /> : null;
      case 'team':
        return <TeamSection data={tenderData} />;
      case 'financial':
        return <FinancialSection data={tenderData} aoId={ao?.id} onDataUpdate={handleDataUpdate} />;
      case 'deadlines':
        return <DeadlinesSection data={tenderData} publicationDate={ao?.publication_date} publicationHeure={ao?.publication_heure} aoId={ao?.id} onDataUpdate={handleDataUpdate} />;
      case 'criteria':
        return <CriteriaSection data={tenderData} />;
      case 'contact':
        return <ContactSection data={tenderData} />;
      default:
        return <EnvelopesSection data={tenderData} aoId={ao?.id} onDataUpdate={handleDataUpdate} lotNumber={lotNumber} />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={handleBack}
            className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 font-medium transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour au tableau de bord
          </button>
          
          {/* Indicateur de sauvegarde */}
          {saving && (
            <div className="flex items-center gap-2 text-blue-600">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-sm">Sauvegarde...</span>
            </div>
          )}
          {!saving && hasUnsavedChanges && (
            <div className="flex items-center gap-2 text-amber-600">
              <span className="text-sm">Modifications non sauvegardées</span>
            </div>
          )}
        </div>

        <TenderHeader data={tenderData} />

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden animate-fadeIn">
          <NavigationTabs activeTab={activeTab} onTabChange={setActiveTab} />
          <div className="p-6" key={activeTab}>
            {renderActiveSection()}
          </div>
        </div>
      </div>
    </div>
  );
}