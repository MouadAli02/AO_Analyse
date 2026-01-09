import { MapPin, Globe, Building, Info, Calendar, Clock } from 'lucide-react';

interface ContactSectionProps {
  data: any;
}

export function ContactSection({ data }: ContactSectionProps) {
  const info = data.informations_generales;
  const visite = data.visite_lieux;
  const depot = data.documentation_technique_depot_physique;

  return (
    <div className="space-y-6">
      {/* Informations générales */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-lg">
              <Building className="h-5 w-5 text-white" />
            </div>
            <h3 className="text-lg font-bold text-white">CLIENT</h3>
          </div>
        </div>
        
        <div className="p-6">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="p-4 bg-blue-50 rounded-lg border border-blue-100">
              <div className="flex items-center gap-2 mb-2">
                <Building className="h-4 w-4 text-blue-600" />
                <span className="text-xs text-gray-500 uppercase tracking-wide">Organisme</span>
              </div>
              <p className="font-semibold text-gray-800">{info?.client || 'Non spécifié'}</p>
            </div>
            
            <div className="p-4 bg-indigo-50 rounded-lg border border-indigo-100">
              <div className="flex items-center gap-2 mb-2">
                <MapPin className="h-4 w-4 text-indigo-600" />
                <span className="text-xs text-gray-500 uppercase tracking-wide">Lieu de dépôt</span>
              </div>
              <p className="font-semibold text-gray-800">{depot?.lieu_depot || 'Non spécifié'}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Visite des lieux */}
      {visite && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="bg-gradient-to-r from-purple-600 to-violet-600 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/20 rounded-lg">
                <MapPin className="h-5 w-5 text-white" />
              </div>
              <h3 className="text-lg font-bold text-white">Visite des Lieux</h3>
            </div>
          </div>
          
          <div className="p-6">
            <div className="grid md:grid-cols-2 gap-4">
              <div className="p-4 bg-purple-50 rounded-lg border border-purple-100">
                <div className="flex items-center gap-2 mb-2">
                  <Info className="h-4 w-4 text-purple-600" />
                  <span className="text-xs text-gray-500 uppercase tracking-wide">Obligatoire</span>
                </div>
                <p className="font-semibold text-gray-800">
                  {visite.obligatoire ? 'Oui' : 'Non'}
                </p>
              </div>

              {visite.date && (
                <div className="p-4 bg-violet-50 rounded-lg border border-violet-100">
                  <div className="flex items-center gap-2 mb-2">
                    <Calendar className="h-4 w-4 text-violet-600" />
                    <span className="text-xs text-gray-500 uppercase tracking-wide">Date</span>
                  </div>
                  <p className="font-semibold text-gray-800">{visite.date}</p>
                </div>
              )}

              {visite.lieu_rdv && (
                <div className="p-4 bg-fuchsia-50 rounded-lg border border-fuchsia-100 md:col-span-2">
                  <div className="flex items-center gap-2 mb-2">
                    <MapPin className="h-4 w-4 text-fuchsia-600" />
                    <span className="text-xs text-gray-500 uppercase tracking-wide">Lieu de rendez-vous</span>
                  </div>
                  <p className="font-semibold text-gray-800">{visite.lieu_rdv}</p>
                </div>
              )}
            </div>

            {visite.sanction_non_participation && (
              <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-start gap-2">
                  <Info className="h-4 w-4 text-red-600 mt-0.5" />
                  <p className="text-sm text-red-800">{visite.sanction_non_participation}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Informations complémentaires */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="bg-gradient-to-r from-teal-600 to-emerald-600 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-lg">
              <Info className="h-5 w-5 text-white" />
            </div>
            <h3 className="text-lg font-bold text-white">Informations Complémentaires</h3>
          </div>
        </div>
        
        <div className="p-6">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="p-4 bg-teal-50 rounded-lg border border-teal-100">
              <div className="flex items-center gap-2 mb-2">
                <Globe className="h-4 w-4 text-teal-600" />
                <span className="text-xs text-gray-500 uppercase tracking-wide">Type d'AO</span>
              </div>
              <p className="font-semibold text-gray-800">{info?.type_ao || 'Non spécifié'}</p>
            </div>

            <div className="p-4 bg-emerald-50 rounded-lg border border-emerald-100">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="h-4 w-4 text-emerald-600" />
                <span className="text-xs text-gray-500 uppercase tracking-wide">Numéro AO</span>
              </div>
              <p className="font-semibold text-gray-800">{info?.numero_ao || 'Non spécifié'}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}