

import { AOData } from './types';

export const mockAOs: AOData[] = [
  {
    "id": "ao_001",
    "informations_generales": {
      "client": "Fédération Royale Marocaine de Football (FRMF)",
      "maitre_ouvrage_delegue": "Agence Nationale des Équipements Publics (ANEP)",
      "numero_ao": "NP29/INF/2025/CMGF",
      "objet": "Travaux de construction et d'équipement du centre de formation régional de football à Settat",
      "mode_passation": "Appel d'offres ouvert",
      "type_ao": "International",
      "secteur_activite": "BTP / Construction",
      "alloti": true,
      "nbre_lots": 2,
      "dates": {
        "publication": { "date": "2025-01-10", "heure": "10:00:00" },
        "ouverture_plis": { "date": "2026-02-06", "heure": "11:00:00" }
      }
    },
    "suivi_interne": {
      "status_metier": "en_cours",
      "progression": 45,
      "responsable": "Ahmed Benani",
      "priorite": "haute"
    },
    "modalites_depot": {
      "mode_soumission": "Électronique",
      "plateforme": "Portail des Marchés Publics (PMP)",
    },
    "documents_source": [
      { "nom": "Cahier des Prescriptions Spéciales (CPS)", "type": "PDF", "date_upload": "2025-01-10", "taille": "2.4 MB" },
      { "nom": "Règlement de Consultation (RC)", "type": "PDF", "date_upload": "2025-01-10", "taille": "1.1 MB" },
      { "nom": "Avis d'appel d'offres (Arabe/Français)", "type": "PDF", "date_upload": "2025-01-10", "taille": "0.5 MB" }
    ],
    "lots": [
      {
        "id": "lot_1",
        "numero_lot": 1,
        "intitule_lot": "Gros Œuvre & Étanchéité",
        "objet_specifique": "Construction des structures principales et étanchéité des toitures",
        "budget_previsionnel": 12500000,
        "delais": {
           "delai_execution": "12 mois",
           "delai_validite_offres": "90 jours"
        },
        "conditions_financieres": {
          "cautionnement_provisoire": {
            "exige": true,
            "montant": 150000
          },
          "cautionnement_definitif": {
            "exige": true,
            "pourcentage": 3
          }
        },
        "enveloppe_1": {
          "dossier_administratif": {
            "documents_requis": [
              { "id": "req_global_1", "scope": "GLOBAL", "document": "Déclaration sur l'honneur", "exigence_descriptive": "Signée et cachetée", "applicabilite": "Commun", "eliminatoire": true, "reference": "Art. 4" },
              { "id": "req_lot1_1", "scope": "LOT", "document": "Cautionnement provisoire", "exigence_descriptive": "Original ou attestation", "applicabilite": "Lot 1", "eliminatoire": true, "reference": "Art. 5" },
              { "id": "req_global_2", "scope": "GLOBAL", "document": "Pouvoirs conférés", "exigence_descriptive": "En cas de groupement", "applicabilite": "Commun", "eliminatoire": false, "reference": "Art. 4" }
            ]
          },
          "dossier_technique_qualification_env1": {
            "documents_requis": [
              { "id": "req_lot1_2", "scope": "LOT", "document": "Certificat de qualification et classification", "exigence_descriptive": "Secteur B, Classe 1", "applicabilite": "Lot 1", "eliminatoire": true, "reference": "Règlement Consultation" },
              { "id": "req_global_3", "scope": "GLOBAL", "document": "Attestations de référence", "exigence_descriptive": "Au moins 2 attestations similaires", "applicabilite": "Commun", "eliminatoire": false, "reference": null }
            ]
          }
        },
        "enveloppe_2": {
          "offre_financiere": {
            "documents_requis": [
              { "id": "req_lot1_3", "scope": "LOT", "document": "Acte d'engagement", "exigence_descriptive": "Montant en chiffres et lettres", "applicabilite": "Lot 1", "eliminatoire": true, "reference": "Modèle A" },
              { "id": "req_lot1_4", "scope": "LOT", "document": "Bordereau des prix - Détail estimatif", "exigence_descriptive": "Format Excel + PDF", "applicabilite": "Lot 1", "eliminatoire": true, "reference": "Modèle B" }
            ]
          }
        },
        "enveloppe_3": {
          "offre_technique": {
            "documents_requis": [
              { "id": "req_global_4", "scope": "GLOBAL", "document": "Mémoire technique", "exigence_descriptive": "Note méthodologique détaillée", "applicabilite": "Commun", "eliminatoire": false, "reference": "Chapitre III" },
              { "id": "req_lot1_5", "scope": "LOT", "document": "Planning d'exécution", "exigence_descriptive": "Diagramme de Gantt", "applicabilite": "Lot 1", "eliminatoire": false, "reference": null }
            ]
          },
          "equipe_projet": {
            "profils_exiges": [
              {
                "profil": "Directeur de Projet",
                "nombre": 1,
                "formation": "Ingénieur Génie Civil",
                "experience": "10 ans",
                "certifications_obligatoires": ["PMP souhaité"]
              },
              {
                "profil": "Chef de Chantier",
                "nombre": 2,
                "formation": "Technicien Spécialisé",
                "experience": "5 ans",
                "certifications_obligatoires": []
              }
            ]
          }
        },
        "documentation_technique_depot_physique": {
          "requis": true,
          "documents_concernes": [
            { "nom": "Échantillons de carrelage", "exigence_descriptive": "3 variantes", "reference": "C.P.S" }
          ],
          "lieu_depot": "Siège FRMF, Rabat",
          "date_limite_depot": "2026-02-05"
        },
        "visite_lieux": {
          "obligatoire": true,
          "date": "2025-01-20",
          "lieu_rdv": "Site du projet, Settat",
          "sanction_non_participation": "Éliminatoire",
          "documents_requis": []
        },
        "criteres_jugement": {
          "evaluation_technique": {
            "requise": true,
            "note_max": 100,
            "criteres": [
              { "intitule": "Expérience de l'entreprise", "note_max": 40 },
              { "intitule": "Moyens humains", "note_max": 30 },
              { "intitule": "Méthodologie", "note_max": 30 }
            ]
          }
        }
      },
      {
        "id": "lot_2",
        "numero_lot": 2,
        "intitule_lot": "Électricité & Fluides",
        "objet_specifique": "Installation électrique MT/BT et plomberie sanitaire",
        "budget_previsionnel": 8200000,
        "delais": {
           "delai_execution": "10 mois",
           "delai_validite_offres": "90 jours"
        },
        "conditions_financieres": {
          "cautionnement_provisoire": {
            "exige": true,
            "montant": 90000
          },
          "cautionnement_definitif": {
            "exige": true,
            "pourcentage": 3
          }
        },
        "enveloppe_1": {
          "dossier_administratif": {
            "documents_requis": [
              { "id": "req_global_1", "scope": "GLOBAL", "document": "Déclaration sur l'honneur", "exigence_descriptive": "Signée et cachetée", "applicabilite": "Commun", "eliminatoire": true, "reference": "Art. 4" },
              { "id": "req_lot2_1", "scope": "LOT", "document": "Cautionnement provisoire", "exigence_descriptive": "Original ou attestation", "applicabilite": "Lot 2", "eliminatoire": true, "reference": "Art. 5" }
            ]
          },
          "dossier_technique_qualification_env1": {
            "documents_requis": [
              { "id": "req_lot2_2", "scope": "LOT", "document": "Certificat qualification Électricité", "exigence_descriptive": "Secteur D, Classe 3", "applicabilite": "Lot 2", "eliminatoire": true, "reference": null }
            ]
          }
        },
        "enveloppe_2": {
          "offre_financiere": {
            "documents_requis": [
              { "id": "req_lot2_3", "scope": "LOT", "document": "Acte d'engagement", "exigence_descriptive": "Montant en chiffres et lettres", "applicabilite": "Lot 2", "eliminatoire": true, "reference": "Modèle A" },
              { "id": "req_lot2_4", "scope": "LOT", "document": "Bordereau des prix", "exigence_descriptive": "Format Excel", "applicabilite": "Lot 2", "eliminatoire": true, "reference": "Modèle B" }
            ]
          }
        },
        "enveloppe_3": {
          "offre_technique": {
            "documents_requis": [
              { "id": "req_lot2_5", "scope": "LOT", "document": "Mémoire technique électricité", "exigence_descriptive": "Schémas unifilaires", "applicabilite": "Lot 2", "eliminatoire": false, "reference": null }
            ]
          },
          "equipe_projet": {
            "profils_exiges": [
              {
                "profil": "Ingénieur Électricien",
                "nombre": 1,
                "formation": "Ingénieur d'état",
                "experience": "5 ans",
                "certifications_obligatoires": []
              }
            ]
          }
        },
        "documentation_technique_depot_physique": {
          "requis": false,
          "documents_concernes": [],
          "lieu_depot": null,
          "date_limite_depot": null
        },
        "visite_lieux": {
          "obligatoire": false,
          "date": null,
          "lieu_rdv": null,
          "sanction_non_participation": null,
          "documents_requis": []
        },
        "criteres_jugement": {
          "evaluation_technique": {
            "requise": true,
            "note_max": 60,
            "criteres": [
               { "intitule": "Note technique globale", "note_max": 60 }
            ]
          }
        }
      }
    ],
    "risques_eliminatoires_explicites": [
       { "risque": "Absence du cautionnement provisoire original", "reference_rc": "Article 8" },
       { "risque": "Offre financière non signée", "reference_rc": "Article 12" }
    ]
  }
];
