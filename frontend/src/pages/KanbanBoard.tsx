import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, Calendar, DollarSign, GripVertical, Sparkles, ArrowLeft } from 'lucide-react';
import { api, AppelOffre, Status } from '../api/client';

const COLUMNS: { id: Status; label: string; gradient: string; bgColor: string }[] = [
  { id: 'Nouveau', label: 'Nouveau', gradient: 'from-gray-400 to-slate-500', bgColor: 'bg-gray-50' },
  { id: 'en_preparation', label: 'En préparation', gradient: 'from-blue-400 to-indigo-500', bgColor: 'bg-blue-50' },
  { id: 'soumis', label: 'Soumis', gradient: 'from-amber-400 to-orange-500', bgColor: 'bg-amber-50' },
  { id: 'en_evaluation', label: 'Attribué', gradient: 'from-purple-400 to-violet-500', bgColor: 'bg-purple-50' },
  { id: 'gagne', label: 'Approuvé', gradient: 'from-emerald-400 to-teal-500', bgColor: 'bg-emerald-50' },
  { id: 'Non Attribué', label: 'Non Attribué', gradient: 'from-red-400 to-rose-500', bgColor: 'bg-red-50' },
  { id: 'abandonne', label: 'Abandonné', gradient: 'from-slate-400 to-gray-500', bgColor: 'bg-slate-50' },
];

export function KanbanBoard() {
  const navigate = useNavigate();
  const [appelOffres, setAppelOffres] = useState<AppelOffre[]>([]);
  const [loading, setLoading] = useState(true);
  const [draggedCard, setDraggedCard] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);

  useEffect(() => {
    fetchAppelOffres();
  }, []);

  const fetchAppelOffres = async () => {
    try {
      const { data, error } = await api.appelsOffres.getAll();

      if (error) throw error;
      setAppelOffres(data || []);
    } catch (error) {
      console.error('Erreur lors du chargement des AO:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDragStart = (e: React.DragEvent, aoId: string) => {
    setDraggedCard(aoId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, columnId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverColumn(columnId);
  };

  const handleDragLeave = () => {
    setDragOverColumn(null);
  };

  const handleDrop = async (e: React.DragEvent, newStatus: Status) => {
    e.preventDefault();
    setDragOverColumn(null);

    if (!draggedCard) return;

    try {
      const { error } = await api.appelsOffres.updateStatus(draggedCard, newStatus);

      if (error) throw error;

      setAppelOffres(appelOffres.map(ao =>
        ao.id === draggedCard ? { ...ao, status: newStatus } : ao
      ));
    } catch (error) {
      console.error('Erreur lors de la mise à jour:', error);
    } finally {
      setDraggedCard(null);
    }
  };

  const getAOsByStatus = (status: Status) => {
    return appelOffres.filter(ao => ao.status === status);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center animate-fade-in">
          <div className="relative">
            <div className="w-16 h-16 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mx-auto"></div>
          </div>
          <p className="text-gray-600 mt-6 font-medium">Chargement du tableau kanban...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-[1600px] mx-auto px-2 sm:px-4 lg:px-6 py-6">
        {/* Header */}
        <div className="mb-8 animate-slide-up">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <Sparkles className="h-6 w-6 text-indigo-500 animate-pulse-soft" />
                <h1 className="text-4xl font-bold text-gradient-primary">Tableau Kanban</h1>
              </div>
              <p className="text-gray-500 text-lg">Suivez l'avancement de vos appels d'offres en temps réel</p>
            </div>
            <button
              onClick={() => navigate('/')}
              className="btn-primary inline-flex items-center gap-2 group"
            >
              <ArrowLeft className="h-5 w-5 group-hover:-translate-x-1 transition-transform" />
              Vue Tableau
            </button>
          </div>

          <div className="mt-6 p-4 bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-100 rounded-2xl">
            <p className="text-sm text-indigo-700 flex items-center gap-2">
              <span className="w-2 h-2 bg-indigo-500 rounded-full animate-pulse"></span>
              💡 Glissez-déposez les cartes entre les colonnes pour changer leur statut
            </p>
          </div>
        </div>

        {/* Kanban Board */}
        <div className="overflow-x-auto pb-4">
          <div className="flex gap-4 min-w-full" style={{ minWidth: 'max-content' }}>
            {COLUMNS.map((column, colIndex) => {
            const columnAOs = getAOsByStatus(column.id);
            const isDropTarget = dragOverColumn === column.id;

            return (
              <div
                key={column.id}
                className="kanban-column flex flex-col animate-slide-up border-2 border-indigo-100 rounded-xl shadow-md bg-white w-64 flex-shrink-0"
                style={{ animationDelay: `${colIndex * 0.1}s` }}
              >
                {/* Column Header */}
                <div className={`bg-gradient-to-r ${column.gradient} rounded-t-xl p-2 lg:p-3 text-white border-b-2 border-indigo-200`}>
                  <div className="flex flex-col gap-1">
                    <h3 className="font-bold text-xs lg:text-sm tracking-wide uppercase drop-shadow-sm truncate">{column.label}</h3>
                    <span className="w-6 h-6 lg:w-7 lg:h-7 bg-white/30 backdrop-blur-sm rounded-full flex items-center justify-center text-xs lg:text-sm font-bold border border-white/40">
                      {columnAOs.length}
                    </span>
                  </div>
                </div>

                {/* Column Body */}
                <div
                  className={`flex-1 ${column.bgColor} rounded-b-xl p-2 lg:p-3 min-h-[350px] transition-all duration-300 ${
                    isDropTarget ? 'ring-2 ring-indigo-400 ring-offset-2 bg-indigo-50' : ''
                  }`}
                  onDragOver={(e) => handleDragOver(e, column.id)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDrop(e, column.id)}
                >
                  <div className="space-y-2">

                    {columnAOs.map((ao, index) => (
                      <div
                        key={ao.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, ao.id)}
                        className={`kanban-card animate-slide-in p-2 lg:p-3 ${
                          draggedCard === ao.id ? 'opacity-50 scale-95 rotate-2' : ''
                        }`}
                        style={{ animationDelay: `${index * 0.05}s` }}
                      >
                        {/* Numéro AO en badge */}
                        {ao.numero_ao && (
                          <div className="flex items-center justify-between mb-1">
                            <span className="inline-block bg-indigo-100 text-indigo-700 text-[11px] font-bold rounded px-2 py-0.5 border border-indigo-200">
                              N° {ao.numero_ao}
                            </span>
                            <GripVertical className="h-4 w-4 text-gray-300 flex-shrink-0" />
                          </div>
                        )}
                        {!ao.numero_ao && (
                          <div className="flex items-center justify-end mb-1">
                            <GripVertical className="h-4 w-4 text-gray-300 flex-shrink-0" />
                          </div>
                        )}

                        <div className="flex items-start justify-between mb-2">
                          <h4 className="font-semibold text-gray-900 text-xs lg:text-sm line-clamp-2 flex-1">
                            {ao.title}
                          </h4>
                          <button
                            onClick={() => navigate(`/ao/${encodeURIComponent(ao.numero_ao || ao.id)}`)}
                            className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all hover:scale-110 ml-2"
                            title="Voir les détails"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {ao.client && (
                          <p className="text-xs text-gray-600 mb-2 line-clamp-1 font-medium">
                            {ao.client}
                          </p>
                        )}

                        <div className="space-y-1.5 border-t border-gray-100 pt-2">
                          {ao.date_limite_depot && (
                            <div className="flex items-center gap-1.5 text-xs text-gray-500">
                              <Calendar className="h-3 w-3 text-red-400 flex-shrink-0" />
                              <span className="truncate text-[10px] lg:text-xs">{ao.date_limite_depot}</span>
                            </div>
                          )}

                          {ao.budget && (
                            <div className="flex items-center gap-1.5 text-xs text-gray-500">
                              <DollarSign className="h-3 w-3 text-emerald-400 flex-shrink-0" />
                              <span className="truncate font-medium text-[10px] lg:text-xs">{ao.budget}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}

                    {columnAOs.length === 0 && (
                      <div className="text-center py-8 text-gray-400">
                        <p className="text-xs">Aucun AO</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
