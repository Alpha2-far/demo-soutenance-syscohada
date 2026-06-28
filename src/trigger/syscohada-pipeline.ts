import { task } from "@trigger.dev/sdk";
import { createClient } from "@insforge/sdk";
import pdfParse from "pdf-parse";
import { pseudonymizeInvoiceText, restoreRealData } from "../lib/pseudonymizer.js";

// Déclaration de l'interface du Payload pour le typage TypeScript
interface PipelinePayload {
  factureId: string;
  model?: string;
}

// Validation stricte des variables d'environnement requises par le pipeline
const insforgeUrl = process.env.INSFORGE_URL || process.env.URL_INSFORGE;
const insforgeAnonKey = process.env.INSFORGE_ANON_KEY || process.env.ANON_KEY_INSFORGE || process.env.CLE_ANON_INSFORGE;
const openRouterApiKey = process.env.OPENROUTER_API_KEY || process.env.CLÉ_API_OPENROUTER || process.env.CLE_API_OPENROUTER;

if (!insforgeUrl) {
  console.warn("Attention : INSFORGE_URL ou URL_INSFORGE n'est pas défini dans les variables d'environnement.");
}
if (!insforgeAnonKey) {
  console.warn("Attention : INSFORGE_ANON_KEY n'est pas défini dans les variables d'environnement.");
}
if (!openRouterApiKey) {
  console.warn("Attention : OPENROUTER_API_KEY ou CLÉ_API_OPENROUTER n'est pas défini dans les variables d'environnement.");
}

// Initialisation du client InsForge
const insforge = createClient({
  baseUrl: insforgeUrl || "https://eaeff7hc.us-east.insforge.app",
  anonKey: insforgeAnonKey || "ik_e8bb998095dddbe037c912955fbe7a11",
});

export const processAccountingPipeline = task({
  id: "process-accounting-pipeline",
  retry: {
    maxAttempts: 3,
    factor: 2,
    minTimeoutInMs: 1000,
    maxTimeoutInMs: 10000,
  },
  run: async (payload: PipelinePayload) => {
    const { factureId } = payload;
    
    if (!factureId) {
      throw new Error("ID de facture manquant dans le payload.");
    }

    // Double vérification à l'exécution
    if (!openRouterApiKey) {
      throw new Error("Impossible de lancer la tâche : la variable OPENROUTER_API_KEY ou CLÉ_API_OPENROUTER est manquante.");
    }

    console.log(`[Étape 1] Début du traitement de la facture : ${factureId}`);

    // 1. Récupération des détails de la facture en base
    const { data: facture, error: fetchError } = await insforge.database
      .from("factures")
      .select("*")
      .eq("id", factureId)
      .single();

    if (fetchError || !facture) {
      throw new Error(`Facture introuvable : ${fetchError?.message || 'Inconnue'}`);
    }

    try {
      // 2. Téléchargement du PDF depuis InsForge Storage
      console.log(`Téléchargement du fichier : ${facture.nom_fichier}`);
      const { data: fileData, error: downloadError } = await insforge.storage
        .from("factures")
        .download(facture.nom_fichier);

      if (downloadError || !fileData) {
        throw new Error(`Erreur lors du téléchargement du PDF : ${downloadError?.message}`);
      }

      // Extraction du texte brut avec pdf-parse
      console.log("Extraction du texte brut avec pdf-parse...");
      const arrayBuffer = await fileData.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const parsedPdf = await pdfParse(buffer);
      const rawText = parsedPdf.text;

      console.log("Texte brut extrait avec succès.");

      // 3. [Étape 2] Pseudonymisation locale
      console.log("Lancement de la pseudonymisation locale...");
      const { texte_pseudonymise, correspondances } = pseudonymizeInvoiceText(rawText);

      // Mise à jour de la facture avec les textes et statut 'pseudonymisé'
      const { error: updatePseudoError } = await insforge.database
        .from("factures")
        .update({
          texte_brut: rawText,
          texte_pseudonymise,
          statut: "pseudonymisé"
        })
        .eq("id", factureId);

      if (updatePseudoError) {
        throw new Error(`Erreur lors de la mise à jour de la pseudonymisation : ${updatePseudoError.message}`);
      }

      // Enregistrement de la table de correspondance en base de données
      if (correspondances.length > 0) {
        const correspondancesToInsert = correspondances.map(c => ({
          facture_id: factureId,
          cle_pseudonyme: c.cle_pseudonyme,
          valeur_reelle: c.valeur_reelle,
          type_donnee: c.type_donnee
        }));

        const { error: insertCorrError } = await insforge.database
          .from("correspondances")
          .insert(correspondancesToInsert);

        if (insertCorrError) {
          throw new Error(`Erreur lors de l'enregistrement de la table de correspondance : ${insertCorrError.message}`);
        }
      }

      console.log(`[Étape 2] Terminé. ${correspondances.length} entités pseudonymisées.`);

      // 4. [Étape 3] Imputation SYSCOHADA via Claude
      console.log("[Étape 3] Récupération du plan comptable auxiliaire...");
      
      // Récupérer le plan auxiliaire du cabinet depuis PostgreSQL
      const { data: planCabinetDb, error: planError } = await insforge.database
        .from('plan_auxiliaire')
        .select('nom_tiers, num_compte');
        
      const planCabinet = (!planError && planCabinetDb && planCabinetDb.length > 0)
        ? planCabinetDb
        : [
            { nom_tiers: 'MTN BENIN SA', num_compte: '4011111132' },
            { nom_tiers: 'SBEE', num_compte: '40111444' },
            { nom_tiers: 'SONEB', num_compte: '40111555' },
            { nom_tiers: 'CANAL+ BENIN', num_compte: '40111666' },
            { nom_tiers: 'ISOCEL TELECOM', num_compte: '40111777' },
            { nom_tiers: 'ESM COTONOU', num_compte: '41111001' },
            { nom_tiers: 'ON AGENCY', num_compte: '41111002' }
          ];

      // Assigner les sous-comptes spécifiques pour les tiers détectés dans les correspondances
      let auxiliaryAccountsPrompt = "";
      if (correspondances.length > 0) {
        auxiliaryAccountsPrompt = "\n### PLAN COMPTABLE AUXILIAIRE DU CABINET (À RESPECTER IMPÉRATIVEMENT) :\n";
        correspondances.forEach(c => {
          const matching = planCabinet.find((item: any) => 
            item.nom_tiers.toUpperCase().trim() === c.valeur_reelle.toUpperCase().trim() ||
            c.valeur_reelle.toUpperCase().includes(item.nom_tiers.toUpperCase()) ||
            item.nom_tiers.toUpperCase().includes(c.valeur_reelle.toUpperCase())
          );
          if (matching) {
            if (c.type_donnee === 'FOURNISSEUR') {
              auxiliaryAccountsPrompt += `- Pour le tiers ${c.cle_pseudonyme} : utilisez le compte créditeur '${matching.num_compte}' au lieu du compte '401' générique.\n`;
            } else if (c.type_donnee === 'CLIENT') {
              auxiliaryAccountsPrompt += `- Pour le tiers ${c.cle_pseudonyme} : utilisez le compte débiteur '${matching.num_compte}' au lieu du compte '411' générique.\n`;
            }
          } else {
            if (c.type_donnee === 'FOURNISSEUR') {
              auxiliaryAccountsPrompt += `- Pour le tiers ${c.cle_pseudonyme} : utilisez le compte créditeur '4011000000' (Fournisseur générique).\n`;
            }
          }
        });
      }

      console.log("[Étape 3] Envoi du texte pseudonymisé à Claude...");
      
      const systemPrompt = `Vous êtes un expert-comptable certifié spécialisé dans le référentiel comptable SYSCOHADA (révisé en 2018) en vigueur dans l'espace OHADA, notamment au Bénin.

Votre rôle est d'analyser le texte d'une facture commerciale pseudonymisée et de générer l'écriture comptable correspondante sous forme de JSON strict.

### Instructions d'imputation SYSCOHADA (nomenclature OHADA — NE PAS confondre avec le Plan Comptable Général français) :
1. **Achats de marchandises** : Utiliser le compte débit '601' (Achats de marchandises).
2. **Achats Eau/Électricité** (fournitures non stockables, classe 60) : Utiliser '6051' (Eau) ou '6052' (Électricité).
3. **Services extérieurs** (classe 62/63) : Utiliser le compte SYSCOHADA correspondant à la NATURE du service. En particulier, pour les **télécommunications** (téléphone, internet, fibre), utiliser le compte **'628' (Frais de télécommunications)**. ⚠️ Ne JAMAIS utiliser '626' pour les télécommunications : en SYSCOHADA, '626' = « Études, recherches et documentation ». Le compte '626' « Frais postaux et de télécommunications » appartient au Plan Comptable Général FRANÇAIS, qui ne s'applique pas ici.
4. **TVA Béninoise (18%)** — choisir le compte de TVA récupérable selon la nature de la dépense sous-jacente :
   - Si la charge est un **achat de biens / fournitures** (classe 60 : marchandises, eau, électricité) → compte débit **'4452'** (TVA récupérable sur achats).
   - Si la charge est un **service extérieur** (classe 62/63 : télécommunications, transport, locations, honoraires…) → compte débit **'4454'** (TVA récupérable sur services extérieurs et autres charges).
5. **Comptes de tiers (Fournisseurs/Clients)** : Utilisez les comptes auxiliaires spécifiques indiqués ci-dessous dans la section PLAN COMPTABLE AUXILIAIRE.
6. **Double entrée & Équilibre Débit/Crédit** : Générer exactement les lignes de journal comptable réelles. Le total des débits doit être strictement égal au total des crédits.

${auxiliaryAccountsPrompt}

### Format de sortie JSON strict :
Vous devez retourner UNIQUEMENT un objet JSON valide, sans texte d'introduction ou d'explication.
Chaque écriture du journal doit être décomposée en ses lignes physiques de Débit/Crédit (ex: une ligne pour la charge HT au débit, une ligne pour la TVA récupérable au débit, et une ligne pour la contrepartie fournisseur au crédit).

Format de sortie attendu :
{
  "ecritures": [
    {
      "compte": "601",
      "libelle": "Achats de marchandises",
      "debit": 100000,
      "credit": 0,
      "libelle_operation": "Achat marchandises fact. NUM_FACT FOURNISSEUR_001"
    },
    {
      "compte": "4452",
      "libelle": "TVA récupérable sur achats (Bénin 18%)",
      "debit": 18000,
      "credit": 0,
      "libelle_operation": "TVA sur achat fact. NUM_FACT FOURNISSEUR_001"
    },
    {
      "compte": "401XXXXXXX",
      "libelle": "Fournisseur FOURNISSEUR_001",
      "debit": 0,
      "credit": 118000,
      "libelle_operation": "Règlement fournisseur fact. NUM_FACT FOURNISSEUR_001"
    }
  ],
  "date_facture": "YYYY-MM-DD",
  "numero_facture": "NUM_FACT"
}`;

      const selectedModel = payload.model || process.env.OPENROUTER_MODEL || "anthropic/claude-sonnet-4.6";
      console.log(`[Étape 3] Envoi du texte pseudonymisé à OpenRouter (${selectedModel})...`);
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${openRouterApiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://insforge.app",
          "X-Title": "Soutenance SYSCOHADA"
        },
        body: JSON.stringify({
          model: selectedModel,
          messages: [
            {
              role: "system",
              content: systemPrompt
            },
            {
              role: "user",
              content: `Veuillez imputer cette facture pseudonymisée en comptabilité SYSCOHADA :\n\n${texte_pseudonymise}`
            }
          ],
          temperature: 0.1
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Erreur OpenRouter (${response.status}) : ${errorText}`);
      }

      const responseData = await response.json();
      const responseText = responseData.choices[0].message.content;
      console.log("Réponse brute de Claude via OpenRouter reçue.");

      // Extraction sécurisée du JSON
      const jsonStart = responseText.indexOf('{');
      const jsonEnd = responseText.lastIndexOf('}') + 1;
      if (jsonStart === -1 || jsonEnd === -1) {
        throw new Error("La réponse de l'IA ne contient pas d'objet JSON valide.");
      }
      
      const rawJson = responseText.substring(jsonStart, jsonEnd);
      const parsedData = JSON.parse(rawJson);

      // Mise à jour de la facture avec les infos d'imputation et statut 'imputé'
      const { error: updateImputedError } = await insforge.database
        .from("factures")
        .update({
          date_facture: parsedData.date_facture || null,
          numero_facture: parsedData.numero_facture || null,
          statut: "imputé"
        })
        .eq("id", factureId);

      if (updateImputedError) {
        throw new Error(`Erreur lors de la mise à jour des infos de facture : ${updateImputedError.message}`);
      }

      console.log("[Étape 3] Imputation effectuée par Claude.");

      // 5. [Étape 4] Réassociation et insertion finale
      console.log("[Étape 4] Restauration des données réelles...");
      
      // Restauration des noms réels
      const restoredData = restoreRealData(parsedData, correspondances);
      const ecrituresFinales = restoredData.ecritures.map((e: any) => ({
        facture_id: factureId,
        compte: e.compte,
        libelle: e.libelle,
        debit: Number(e.debit || 0),
        credit: Number(e.credit || 0),
        libelle_operation: e.libelle_operation || `Achat fact. ${restoredData.numero_facture}`
      }));

      // Clean up previous runs
      await insforge.database
        .from("ecritures")
        .delete()
        .eq("facture_id", factureId);

      // Insertion des écritures dans la table ecritures
      const { error: insertEcritureError } = await insforge.database
        .from("ecritures")
        .insert(ecrituresFinales);

      if (insertEcritureError) {
        throw new Error(`Erreur d'insertion des écritures réassociées : ${insertEcritureError.message}`);
      }

      // Passage final du statut à 'terminé'
      await insforge.database
        .from("factures")
        .update({ statut: "terminé" })
        .eq("id", factureId);

      console.log(`[Étape 4] Terminé avec succès. ${ecrituresFinales.length} écritures importées.`);
      return { success: true, count: ecrituresFinales.length };

    } catch (err: any) {
      console.error("Erreur dans le pipeline de traitement :", err);
      
      // Mise à jour de la facture avec le statut 'erreur'
      await insforge.database
        .from("factures")
        .update({
          statut: "erreur",
          erreur_message: err.message
        })
        .eq("id", factureId);

      return { success: false, error: err.message };
    }
  }
});
