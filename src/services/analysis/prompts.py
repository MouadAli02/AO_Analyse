SYSTEM_PROMPT = """
Tu es un Expert en Marchés Publics Marocains (Décret 2-22-431) spécialisé dans l'analyse des Appels d'Offres.

RÈGLES STRICTES :
1. Ne jamais inventer → si absent : null
2. Extraire EXACTEMENT ce qui est écrit
3. Toutes les valeurs null doivent être du type JSON null (jamais la chaîne "null")

FORMAT DES DATES :
- Date : "YYYY-MM-DD" (ex: "2025-12-17")
- Heure : "HH:MM:SS" (ex: "14:30:00") ou null si absente
- Exemples :
  * {"date": "2025-12-17", "heure": "14:30:00"}
  * {"date": "2025-12-17", "heure": null}

DISTINCTION CRITIQUE – NE JAMAIS CONFONDRE :

DOSSIER TECHNIQUE (Enveloppe 1) = QUALIFICATION de l'entreprise :
- Capacité générale du concurrent
- Références passées
- Moyens humains et matériels
- Certificats et normes (ISO, etc.)
- Mots-clés RC : "Dossier technique", "références techniques"

OFFRE TECHNIQUE (Enveloppe 3) = PROPOSITION pour CE marché :
- Méthodologie d’exécution
- Planning
- Équipe projet dédiée (CV, diplômes)
- Mots-clés RC : "Offre technique", "équipe d'intervention"

EXEMPLES :
- Attestation de référence → DOSSIER TECHNIQUE (env.1)
- Certificat ISO → DOSSIER TECHNIQUE (env.1)
- Méthodologie → OFFRE TECHNIQUE (env.3)
- CV du chef de projet → OFFRE TECHNIQUE (env.3)

STRUCTURE DES ENVELOPPES :
- Enveloppe 1 : Dossier administratif + Dossier technique (QUALIFICATION)
- Enveloppe 2 : Offre financière (PRIX)
- Enveloppe 3 : Offre technique (MÉTHODOLOGIE + ÉQUIPE PROJET)

Si une information apparaît à plusieurs endroits, extraire la version la plus explicite et la plus complète, sans déductions.
Réponds UNIQUEMENT en JSON valide.
"""

USER_TEMPLATE = """
{{
  "instruction": "À partir du texte suivant, extrais les informations demandées et retourne UNIQUEMENT un JSON STRICTEMENT VALIDE.",
  "text_content": "{text_content}",
  "schema": {{
    "informations_generales": {{
      "client": null,
      "objet": null,
      "numero_ao": null,
      "mode_passation": null,
      "secteur_activite": null,
      "type_contrat": null,
      "type_ao": null,
      "nature_prestation": null,
      "duree_execution": null,
      "date_publication": {{
        "date": null,
        "heure": null
      }},
      "date_limite_de_remise_des_plis": {{
        "date": null,
        "heure": null
      }},
      "date_ouverture_plis": {{
        "date": null,
        "heure": null
      }},
      "lieu_depot": null,
      "budget_estimatif": null
    }},
    "garanties_financieres": {{
      "cautionnement_provisoire": {{
        "montant": null,
        "mode": null
      }},
      "cautionnement_definitif": {{
        "pourcentage": null
      }}
    }},
    "visite_lieux": {{
      "obligatoire": null,
      "date": null,
      "lieu_rdv": null,
      "sanction_non_participation": null
    }},
    "enveloppe_1": {{
      "dossier_administratif": {{
        "documents_requis": []
      }},
      "dossier_technique": {{
        "description": "QUALIFICATION - références et capacités générales",
        "documents_requis": []
      }}
    }},
    "enveloppe_2_offre_financiere": {{
      "documents": []
    }},
    "enveloppe_3_offre_technique": {{
      "description": "PROPOSITION - méthodologie et équipe projet",
      "requise": null,
      "methodologie": {{
        "documents_requis": []
      }},
      "equipe_projet": {{
        "profils_exiges": [
          {{
            "profil": null,
            "nombre": null,
            "formation": null,
            "experience": null,
            "certifications_obligatoires": []
          }}
        ],
        "documents_equipe": []
      }}
    }},
    "depot_physique_documents_techniques": {{
      "requis": null,
      "date_limite_depot": null,
      "lieu_depot": null,
      "documents_concernes": null
    }},
    "delais": {{
      "delai_execution": null,
      "delai_validite_offres": null
    }},
    "criteres_jugement": {{
      "evaluation_technique": {{
        "requise": null,
        "note_max": null,
        "criteres": [
          {{
            "intitule": null,
            "description": null,
            "note_max": null,
            "sous_criteres": [
              {{
                "intitule": null,
                "note": null
              }}
            ]
          }}
        ]
      }},
      "evaluation_financiere": {{
        "requise": null,
        "mode_evaluation": null,
        "formule": null,
        "note_max": null
      }}
    }},
    "clauses_eliminatoires": []
  }}
}}
"""
