import React, { useState, useEffect } from "react";
import { Loader2, Calendar } from "lucide-react";

interface MultiPdfUploaderProps {
  onUpload?: (files: File[]) => void;
  onProcessingChange?: (processing: boolean) => void;
}

export default function MultiPdfUploader({ onUpload, onProcessingChange }: MultiPdfUploaderProps) {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [aoId, setAoId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [publicationDate, setPublicationDate] = useState<string>("");
  const [publicationHeure, setPublicationHeure] = useState<string>("");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files).filter(f => f.type === "application/pdf");
      setSelectedFiles(files);
      setSuccess(false);
      setError(null);
    }
  };

  // Polling pour vérifier le statut de l'AO
  useEffect(() => {
    if (!aoId || !processing) return;

    const checkStatus = async () => {
      try {
        const response = await fetch(`/api/appels-offres/${aoId}`);
        const result = await response.json();
        
        if (result.data) {
          const ao = result.data;
          const processingStatus = ao.processing_status || ao.status;
          
          if (processingStatus === 'uploaded') {
            setStatusMessage("Upload des fichiers...");
          } else if (processingStatus === 'processing') {
            setStatusMessage("Analyse en cours...");
          } else if (processingStatus === 'completed') {
            setStatusMessage("Parsing terminé avec succès !");
            setProcessing(false);
            setSuccess(true);
            if (onProcessingChange) onProcessingChange(false);
            // Appeler onUpload maintenant que le parsing est terminé
            if (onUpload) onUpload([]);
            setTimeout(() => window.location.reload(), 3000);
          } else if (processingStatus === 'failed' || processingStatus === 'timeout') {
            setProcessing(false);
            if (onProcessingChange) onProcessingChange(false);
            setError("Erreur lors du traitement des documents.");
          }
        }
      } catch (err) {
        console.error("Erreur lors de la vérification du statut:", err);
      }
    };

    checkStatus();
    const interval = setInterval(checkStatus, 2000); // Vérifier toutes les 2 secondes
    
    return () => clearInterval(interval);
  }, [aoId, processing, onProcessingChange]);

  const handleUpload = async () => {
    if (selectedFiles.length === 0) {
      setError("Veuillez sélectionner au moins un PDF.");
      return;
    }
    if (!publicationDate) {
      setError("Veuillez saisir la date de publication.");
      return;
    }
    setUploading(true);
    setError(null);
    setSuccess(false);
    setStatusMessage("Upload des fichiers...");
    
    const formData = new FormData();
    selectedFiles.forEach((file) => {
      formData.append("files", file);
    });
    // Ajouter la date de publication
    formData.append("publication_date", publicationDate);
    if (publicationHeure) {
      formData.append("publication_heure", publicationHeure);
    }
    
    try {
      const response = await fetch("/api/appels-offres/upload", {
        method: "POST",
        body: formData,
      });
      
      if (!response.ok) {
        let msg = "Erreur lors de l'upload.";
        try {
          const data = await response.json();
          if (data?.error) {
            if (typeof data.error === 'string') msg = data.error;
            else if (data.error.message) msg = data.error.message;
            if (msg.includes("rate-limited") || msg.includes("429")) {
              msg = "L'API d'analyse est temporairement saturée (rate-limited). Veuillez réessayer dans quelques minutes.";
            }
          }
        } catch {}
        throw new Error(msg);
      }
      
      const result = await response.json();
      if (result.data && result.data.id) {
        setAoId(result.data.id);
        setProcessing(true);
        if (onProcessingChange) onProcessingChange(true);
        setStatusMessage("Création de l'appel d'offre...");
        setSelectedFiles([]);
        // Ne pas appeler onUpload ici, on l'appellera quand le parsing sera terminé
      } else {
        throw new Error("ID de l'AO non reçu.");
      }
    } catch (err: any) {
      setError(err?.message || "Erreur inconnue lors de l'upload.");
      setProcessing(false);
      if (onProcessingChange) onProcessingChange(false);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="p-6 border-2 border-indigo-100 rounded-2xl bg-gradient-to-br from-white to-indigo-50 shadow-lg">
      {processing || success ? (
        <div className="text-center py-8">
          <div className="flex items-center justify-center mb-4">
            {success ? (
              <div className="h-12 w-12 rounded-full bg-green-100 flex items-center justify-center">
                <svg className="h-8 w-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
            ) : (
              <Loader2 className="h-12 w-12 text-indigo-600 animate-spin" />
            )}
          </div>
          <h3 className="text-xl font-bold text-indigo-900 mb-2">
            {statusMessage}
          </h3>
          <p className="text-gray-600 text-sm">
            {success 
              ? "L'appel d'offre a été créé et analysé avec succès. Rechargement..." 
              : "Veuillez patienter pendant le traitement des documents..."}
          </p>
          {!success && (
            <div className="mt-4 flex justify-center">
              <div className="flex space-x-1">
                <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '0s' }}></div>
                <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          <label className="block mb-3 font-bold text-lg text-indigo-900">
            Charger des fichiers PDF
          </label>
          <input
            type="file"
            accept="application/pdf"
            multiple
            onChange={handleFileChange}
            className="mb-4 w-full px-3 py-2 border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          
          {/* Date de publication */}
          <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <label className="block mb-2 font-semibold text-blue-900 flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Date de publication *
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-blue-700 mb-1">Date</label>
                <input
                  type="date"
                  value={publicationDate}
                  onChange={(e) => setPublicationDate(e.target.value)}
                  className="w-full px-3 py-2 border border-blue-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-blue-700 mb-1">Heure (optionnel)</label>
                <input
                  type="time"
                  value={publicationHeure}
                  onChange={(e) => setPublicationHeure(e.target.value)}
                  className="w-full px-3 py-2 border border-blue-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
            </div>
          </div>
          
          <button
            onClick={handleUpload}
            disabled={uploading || selectedFiles.length === 0 || !publicationDate}
            className="w-full px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-semibold rounded-lg hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
          >
            {uploading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>Upload en cours...</span>
              </>
            ) : (
              <span>Uploader les fichiers</span>
            )}
          </button>
          {error && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700">{error}</p>
            </div>
          )}
          {selectedFiles.length > 0 && !uploading && (
            <div className="mt-4 p-3 bg-indigo-50 border border-indigo-200 rounded-lg">
              <p className="font-semibold text-indigo-900 mb-2">
                Fichiers sélectionnés ({selectedFiles.length}) :
              </p>
              <ul className="text-sm text-indigo-700 space-y-1">
                {selectedFiles.map((file, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full"></span>
                    {file.name}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
