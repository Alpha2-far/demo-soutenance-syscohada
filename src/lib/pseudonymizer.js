/**
 * Outil de pseudonymisation des données sensibles d'une facture
 * Conforme à la Loi n°2017-20 sur la protection des données personnelles au Bénin.
 */

export function pseudonymizeInvoiceText(rawText) {
  let text = rawText;
  const correspondances = [];
  
  // 1. Détection de l'IFU (Identifiant Fiscal Unique au Bénin - 13 chiffres)
  // Recherche "IFU" ou des séries de 13 chiffres
  const ifuRegex = /(?:ifu|identifiant fiscal unique)\s*[:\-\s]*(\d{13})/gi;
  let ifuMatch;
  let refFiscalIndex = 1;
  
  // On remplace d'abord les correspondances explicites de l'IFU
  text = text.replace(ifuRegex, (match, p1) => {
    const key = `REF_FISCAL_IFU_${String(refFiscalIndex++).padStart(3, '0')}`;
    correspondances.push({
      cle_pseudonyme: key,
      valeur_reelle: p1,
      type_donnee: 'REF_FISCAL'
    });
    return `IFU : ${key}`;
  });

  // Détection générale de numéros à 13 chiffres non encore capturés
  const generalIfuRegex = /\b(\d{13})\b/g;
  text = text.replace(generalIfuRegex, (match) => {
    // Éviter de remplacer si c'est déjà une clé ou un chiffre comptable
    if (correspondances.some(c => c.valeur_reelle === match)) {
      return correspondances.find(c => c.valeur_reelle === match).cle_pseudonyme;
    }
    const key = `REF_FISCAL_IFU_${String(refFiscalIndex++).padStart(3, '0')}`;
    correspondances.push({
      cle_pseudonyme: key,
      valeur_reelle: match,
      type_donnee: 'REF_FISCAL'
    });
    return key;
  });

  // 2. Détection du RCCM (Registre du Commerce et du Crédit Mobilier)
  // Format béninois classique : RB-COT-15-B-12345, RB-PN-18-A-123, etc.
  const rccmRegex = /(?:rccm|registre du commerce)\s*[:\-\s]*([A-Z]{2}[-\s][A-Z]{3,4}[-\s]\d{2}[-\s][A-Z][-\s]\d+)/gi;
  let rccmIndex = 1;
  text = text.replace(rccmRegex, (match, p1) => {
    const key = `REF_FISCAL_RCCM_${String(rccmIndex++).padStart(3, '0')}`;
    correspondances.push({
      cle_pseudonyme: key,
      valeur_reelle: p1,
      type_donnee: 'REF_FISCAL'
    });
    return `RCCM : ${key}`;
  });

  // 3. Détection des Adresses E-mail
  const emailRegex = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;
  let emailIndex = 1;
  text = text.replace(emailRegex, (match) => {
    const key = `CONTACT_EMAIL_${String(emailIndex++).padStart(3, '0')}`;
    correspondances.push({
      cle_pseudonyme: key,
      valeur_reelle: match,
      type_donnee: 'CONTACT'
    });
    return key;
  });

  // 4. Détection des Numéros de Téléphone (Bénin : +229, 00229, ou 8/10 chiffres)
  // Format béninois actuel (10 chiffres commançant par 01) ou ancien (8 chiffres)
  const phoneRegex = /(?:tél|tel|téléphone|phone|contact|gsm)?\s*[:\-\s]*(?:\+229|00229)?\s*(?:\b\d{2}[-\s]?\d{2}[-\s]?\d{2}[-\s]?\d{2}\b|\b01[-\s]?\d{2}[-\s]?\d{2}[-\s]?\d{2}[-\s]?\d{2}\b)/gi;
  let phoneIndex = 1;
  text = text.replace(phoneRegex, (match) => {
    // Nettoyer les caractères superflus pour extraire le numéro réel
    const cleanNum = match.replace(/(?:tél|tel|téléphone|phone|contact|gsm|:)/gi, '').trim();
    if (cleanNum.length < 6) return match; // Éviter les faux positifs courts
    const key = `CONTACT_TEL_${String(phoneIndex++).padStart(3, '0')}`;
    correspondances.push({
      cle_pseudonyme: key,
      valeur_reelle: cleanNum,
      type_donnee: 'CONTACT'
    });
    return `Tél : ${key}`;
  });

  // 5. Détection des adresses postales ou physiques (BP, Lot, Carré, Villes principales du Bénin)
  // Regex pour capturer des lignes d'adresse physiques courantes
  const addressRegex = /(?:\b[0-9]+\s*,\s*|lot|carré|c\/|carré\s+\d+|lot\s+\d+)?(?:b\.?p\.?\s*\d+)?\s*,?\s*(?:rue|avenue|route|face|quartier|arrondissement)?\s*[^,\n]*(?:cotonou|porto-novo|parakou|calavi|boicon|dassa|glazoué|natitingou|ouidah|lokossa|bénin)\b/gi;
  let addressIndex = 1;
  text = text.replace(addressRegex, (match) => {
    // Si la valeur contient déjà une clé existante, on l'ignore ou la traite proprement
    if (match.trim().length < 8) return match;
    const key = `ADRESSE_${String(addressIndex++).padStart(3, '0')}`;
    correspondances.push({
      cle_pseudonyme: key,
      valeur_reelle: match.trim(),
      type_donnee: 'ADRESSE'
    });
    return key;
  });

  // 6. Extraction du Fournisseur et du Client
  // Nous utilisons des règles structurelles dans le texte pour repérer le Fournisseur et le Client
  const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
  
  let supplierName = '';
  let clientName = '';

  // Règle A : Recherche explicite de mots-clés de facturation
  // ex: "Client : ON AGENCY", "Facturé à : ON AGENCY", "Doit : ON AGENCY"
  const clientKeywordRegex = /(?:client|facturé à|doit|destinataire|nom du client|facture pour)\s*[:\-–—\s]+([^\n\r,\;]+)/i;
  const clientMatch = rawText.match(clientKeywordRegex);
  if (clientMatch && clientMatch[1]) {
    clientName = clientMatch[1].trim();
  }

  // Règle B : Recherche du fournisseur
  // Le fournisseur est souvent en haut du document (premières lignes avant "FACTURE")
  // ou spécifié par "Fournisseur : ..." ou "Émetteur : ..."
  const supplierKeywordRegex = /(?:fournisseur|émetteur|nom du fournisseur|prestataire)\s*[:\-–—\s]+([^\n\r,\;]+)/i;
  const supplierMatch = rawText.match(supplierKeywordRegex);
  if (supplierMatch && supplierMatch[1]) {
    supplierName = supplierMatch[1].trim();
  } else {
    // Si aucun mot-clé pour le fournisseur, on prend la première ligne de texte (souvent le nom de l'entreprise émettrice)
    // à condition que ce ne soit pas un mot-clé de type "facture", "devis", etc.
    const nonStandardWords = ['facture', 'devis', 'reçu', 'bon', 'invoice', 'proforma', 'date'];
    for (let i = 0; i < Math.min(lines.length, 4); i++) {
      const line = lines[i].toLowerCase();
      if (!nonStandardWords.some(word => line.includes(word)) && lines[i].length > 2 && lines[i].length < 50) {
        supplierName = lines[i];
        break;
      }
    }
  }

  // Règle C : Si le client n'est toujours pas trouvé, on cherche des mots-clés génériques
  if (!clientName) {
    // Parfois, le nom du client apparaît après "À l'attention de" ou "Adressé à"
    const fallbackClientRegex = /(?:à l'attention de|adressé à|destinataire)\s*[:\-\s]+([^\n\r,\;]+)/i;
    const fallbackMatch = rawText.match(fallbackClientRegex);
    if (fallbackMatch && fallbackMatch[1]) {
      clientName = fallbackMatch[1].trim();
    }
  }

  // Nettoyage et application des masques
  if (supplierName && supplierName.length > 2) {
    // On enlève d'éventuels résidus
    supplierName = supplierName.replace(/^(?:client|fournisseur|facturé à|doit|destinataire|émetteur|:\s*)+/gi, '').trim();
    const key = 'FOURNISSEUR_001';
    
    // On l'ajoute si pas déjà présent
    if (!correspondances.some(c => c.valeur_reelle === supplierName)) {
      correspondances.push({
        cle_pseudonyme: key,
        valeur_reelle: supplierName,
        type_donnee: 'FOURNISSEUR'
      });
      // Remplacer toutes les occurrences du nom du fournisseur dans le texte
      // Éviter de remplacer des parties de mots en utilisant des frontières de mots
      const escapeRegExp = (string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const supplierEscaped = escapeRegExp(supplierName);
      const rep = new RegExp(`\\b${supplierEscaped}\\b`, 'gi');
      text = text.replace(rep, key);
    }
  }

  if (clientName && clientName.length > 2) {
    clientName = clientName.replace(/^(?:client|fournisseur|facturé à|doit|destinataire|émetteur|:\s*)+/gi, '').trim();
    const key = 'CLIENT_001';
    
    if (!correspondances.some(c => c.valeur_reelle === clientName) && clientName !== supplierName) {
      correspondances.push({
        cle_pseudonyme: key,
        valeur_reelle: clientName,
        type_donnee: 'CLIENT'
      });
      const escapeRegExp = (string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const clientEscaped = escapeRegExp(clientName);
      const rep = new RegExp(`\\b${clientEscaped}\\b`, 'gi');
      text = text.replace(rep, key);
    }
  }

  // Nettoyage final du texte pseudonymisé
  // (Parfois les regex de remplacement laissent des doubles espaces ou des résidus)
  text = text.replace(/\s+/g, ' ');

  return {
    texte_pseudonymise: text,
    correspondances
  };
}

/**
 * Restaure les données réelles dans le JSON des écritures renvoyé par l'IA
 */
export function restoreRealData(ecrituresJson, correspondances) {
  let jsonString = JSON.stringify(ecrituresJson);
  
  // On trie les correspondances par longueur de clé décroissante pour éviter des conflits de substitution partielle
  const sortedCorr = [...correspondances].sort((a, b) => b.cle_pseudonyme.length - a.cle_pseudonyme.length);
  
  for (const corr of sortedCorr) {
    // Remplacer toutes les occurrences de la clé pseudonyme par la valeur réelle
    // On échappe la clé pour la regex
    const keyEscaped = corr.cle_pseudonyme.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(keyEscaped, 'g');
    jsonString = jsonString.replace(regex, corr.valeur_reelle);
  }
  
  try {
    return JSON.parse(jsonString);
  } catch (e) {
    console.error("Erreur lors du repassage en JSON après réassociation :", e);
    return ecrituresJson;
  }
}
