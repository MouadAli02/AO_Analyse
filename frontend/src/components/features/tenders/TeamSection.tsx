import { Users, GraduationCap, Award, FileText, Briefcase, BadgeCheck } from 'lucide-react';

interface TeamSectionProps {
  data: any;
}

export function TeamSection({ data }: TeamSectionProps) {
  const equipe = data.enveloppe_3?.equipe_projet;
  const profils = equipe?.profils_exiges || [];
  const documents = equipe?.documents_equipe || [];

  if (!equipe || (profils.length === 0 && documents.length === 0)) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
        <Users className="h-12 w-12 text-gray-300 mx-auto mb-3" />
        <h3 className="text-lg font-semibold text-gray-700 mb-2">Équipe Projet</h3>
        <p className="text-gray-500">Aucune information sur l'équipe projet requise.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-lg">
              <Users className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Équipe Projet Requise</h3>
            </div>
          </div>
        </div>
        
        <div className="p-6">
          {profils.length > 0 ? (
            <div className="space-y-4">
              {profils.map((profil: any, index: number) => {
                // Handle both string and object formats
                const isString = typeof profil === 'string';
                const profilNom = isString ? profil : (profil.profil || profil.role || profil.nom || `Profil ${index + 1}`);
                const nombre = !isString ? profil.nombre : null;
                const formation = !isString ? profil.formation : null;
                const experience = !isString ? profil.experience : null;
                const certifications = !isString ? profil.certifications_obligatoires : null;

                return (
                  <div key={index} className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="flex items-start gap-3">
                      <div className="p-2 bg-blue-100 rounded-lg">
                        <Users className="h-5 w-5 text-blue-600" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="font-semibold text-gray-800">{profilNom}</h4>
                          {nombre && (
                            <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs font-bold rounded">
                              x{nombre}
                            </span>
                          )}
                        </div>
                        {formation && (
                          <div className="flex items-center gap-2 text-sm text-gray-600 mb-1">
                            <GraduationCap className="h-4 w-4" />
                            <span>{formation}</span>
                          </div>
                        )}
                        {experience && (
                          <div className="flex items-center gap-2 text-sm text-gray-600 mb-1">
                            <Briefcase className="h-4 w-4" />
                            <span>{experience}</span>
                          </div>
                        )}
                        {certifications && certifications.length > 0 && (
                          <div className="mt-2">
                            <div className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-1">
                              <BadgeCheck className="h-4 w-4" />
                              <span>Certifications obligatoires:</span>
                            </div>
                            <div className="flex flex-wrap gap-1 ml-6">
                              {certifications.map((cert: string, i: number) => (
                                <span key={i} className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded">
                                  {cert}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        {!isString && profil.nombre && (
                          <span className="text-sm text-gray-500">{profil.nombre} requis</span>
                        )}
                        
                        {!isString && (
                          <div className="mt-3 grid sm:grid-cols-2 gap-3">
                            {profil.diplome_requis && (
                              <div className="flex items-start gap-2">
                                <GraduationCap className="h-4 w-4 text-teal-600 mt-0.5" />
                                <div>
                                  <p className="text-xs text-gray-500">Diplôme</p>
                                  <p className="text-sm text-gray-700">{profil.diplome_requis}</p>
                                </div>
                              </div>
                            )}
                            {profil.experience_globale && (
                              <div className="flex items-start gap-2">
                                <Briefcase className="h-4 w-4 text-amber-600 mt-0.5" />
                                <div>
                                  <p className="text-xs text-gray-500">Expérience</p>
                                  <p className="text-sm text-gray-700">{profil.experience_globale}</p>
                                </div>
                              </div>
                            )}
                            {profil.experience_specifique && (
                              <div className="flex items-start gap-2">
                                <Award className="h-4 w-4 text-green-600 mt-0.5" />
                                <div>
                                  <p className="text-xs text-gray-500">Exp. spécifique</p>
                                  <p className="text-sm text-gray-700">{profil.experience_specifique}</p>
                                </div>
                              </div>
                            )}
                            {profil.certifications_requises?.length > 0 && (
                              <div className="flex items-start gap-2 sm:col-span-2">
                                <BadgeCheck className="h-4 w-4 text-purple-600 mt-0.5" />
                                <div>
                                  <p className="text-xs text-gray-500">Certifications</p>
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {profil.certifications_requises.map((cert: string, i: number) => (
                                      <span key={i} className="px-2 py-0.5 bg-purple-100 text-purple-700 text-xs rounded">
                                        {cert}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-4">Aucun profil spécifique requis</p>
          )}

          {/* Documents équipe */}
          {documents.length > 0 && (
            <div className="mt-6 pt-6 border-t border-gray-200">
              <h4 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                <FileText className="h-5 w-5 text-blue-600" />
                Documents requis pour l'équipe
              </h4>
              <div className="grid sm:grid-cols-2 gap-2">
                {documents.map((doc: any, index: number) => (
                  <div key={index} className="p-3 bg-blue-50 rounded-lg border border-blue-100 flex items-center gap-2">
                    <FileText className="h-4 w-4 text-blue-500" />
                    <span className="text-sm text-gray-700">{typeof doc === 'string' ? doc : doc.nom}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}