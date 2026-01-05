
import { useState } from "react";
import MultiPdfUploader from "../../ui/MultiPdfUploader";

interface ImportButtonProps {
  onImportSuccess?: () => void;
}

export function ImportButton({ onImportSuccess }: ImportButtonProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleClose = () => {
    if (!isProcessing) {
      setIsModalOpen(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setIsModalOpen(true)}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-semibold shadow-lg hover:scale-105 hover:shadow-xl transition-all duration-200"
        style={{ fontSize: '1.1rem', letterSpacing: '0.02em' }}
      >
        <svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor" className="mr-2">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
        Ajouter un Appel d'offre
      </button>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-xl w-full p-10 shadow-2xl animate-slide-up border border-indigo-100 relative">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-3xl font-bold text-indigo-700 tracking-tight">Ajouter un Appel d'offre</h3>
              <button
                onClick={handleClose}
                disabled={isProcessing}
                className="p-2 text-indigo-400 hover:text-indigo-700 hover:bg-indigo-50 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="Fermer"
              >
                <svg width="28" height="28" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <MultiPdfUploader 
              onUpload={onImportSuccess} 
              onProcessingChange={setIsProcessing}
            />
            <div className="flex gap-3 pt-6 border-t border-gray-100 mt-8">
              <button
                onClick={handleClose}
                disabled={isProcessing}
                className="flex-1 px-4 py-2 rounded-full bg-gray-100 text-gray-700 font-semibold hover:bg-gray-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isProcessing ? "Traitement en cours..." : "Annuler"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
