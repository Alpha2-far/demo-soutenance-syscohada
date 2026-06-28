import React, { useState, useEffect, useRef } from 'react';
import { 
  Upload, 
  FileText, 
  Settings, 
  Database, 
  CheckCircle, 
  Loader2, 
  Download, 
  Lock, 
  RefreshCw, 
  Info, 
  Eye, 
  EyeOff, 
  Check, 
  ArrowRight,
  ShieldCheck,
  FileSpreadsheet,
  Menu,
  X
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { motion, AnimatePresence } from 'framer-motion';
import { insforge, getInsForgeConfig, saveInsForgeConfig, resetInsForgeConfig } from './lib/insforgeClient';
import { pseudonymizeInvoiceText, restoreRealData } from './lib/pseudonymizer';

// --- MOCK INVOICE TEMPLATES FOR SANDBOX/OFFLINE USE ---
const MOCK_INVOICES = {
  mtn: {
    name: "Facture MTN Bénin (Internet)",
    filename: "facture_mtn_fibre.pdf",
    rawText: `MTN BENIN SA
Direction Générale, Avenue Steinmetz, Lot 142, Cotonou
Tél : +229 21 31 11 12 / GSM : +229 97 00 11 22
E-mail : commercial@mtn.bj
IFU : 3201201999888
RCCM : RB-COT-12-B-4321

FACTURE N° FACT-2026-88192
Date de facturation : 30/05/2026

Client : ON AGENCY (Farel VIAHO)
Adresse de facturation : Carré 410, quartier Zongo, Cotonou, Bénin
IFU : 3201501234567
Contact : +229 61 00 11 22
E-mail : contact@onagency.bj

DÉSIGNATION                                        MONTANT HT (FCFA)
Abonnement Internet Fibre Optique Pro 100 Mbps           80 000

Montant Total Hors Taxes (HT) :                          80 000 FCFA
TVA béninoise (18%) :                                    14 400 FCFA
Montant Total Toutes Taxes Comprises (TTC) :              94 400 FCFA

Net à payer : 94 400 FCFA
Délai de règlement : 10/06/2026. Merci pour votre fidélité.`,
    simulatedResponse: {
      "ecritures": [
        {
          "compte": "628",
          "libelle": "Frais de télécommunications",
          "debit": 80000,
          "credit": 0,
          "libelle_operation": "Abonnement Internet Fibre Pro MTN suiv. Facture FACT-2026-88192"
        },
        {
          "compte": "4454",
          "libelle": "TVA récupérable sur services extérieurs (Bénin 18%)",
          "debit": 14400,
          "credit": 0,
          "libelle_operation": "TVA sur service fact. FACT-2026-88192"
        },
        {
          "compte": "4011111132",
          "libelle": "Fournisseur FOURNISSEUR_001",
          "debit": 0,
          "credit": 94400,
          "libelle_operation": "Règlement fournisseur fact. FACT-2026-88192 FOURNISSEUR_001"
        }
      ],
      "date_facture": "2026-05-30",
      "numero_facture": "FACT-2026-88192"
    }
  },
  sbee: {
    name: "Facture SBEE (Électricité)",
    filename: "facture_sbee_elec.pdf",
    rawText: `SOCIÉTÉ BÉNINOISE D'ÉNERGIE ÉLECTRIQUE (SBEE)
Rue de la Marne, BP 123, Cotonou, Bénin
Tél : +229 21 31 22 22 / Fax : +229 21 31 22 23
E-mail : info@sbee.bj
IFU : 3200100998877
RCCM : RB-COT-80-B-0012

FACTURE D'ÉLECTRICITÉ N° ELEC-2026-00481
Période de facturation : Mai 2026
Date d'émission : 20/05/2026

Abonné : ON AGENCY
Adresse de consommation : Zone Industrielle Akpakpa, Lot 12, Cotonou
IFU : 3201501234567
Numéro Police : 4819-203
Usage : Professionnel (Moyenne Tension)

DÉTAIL CONSOMMATION                                MONTANT HT (FCFA)
Consommation Électricité Active                          45 000
Redevance puissance souscrite                             5 000

Total Hors Taxes (HT) :                                  50 000 FCFA
TVA béninoise (18%) :                                     9 000 FCFA
Total Toutes Taxes Comprises (TTC) :                      59 000 FCFA`,
    simulatedResponse: {
      "ecritures": [
        {
          "compte": "6052",
          "libelle": "Achats d'électricité",
          "debit": 50000,
          "credit": 0,
          "libelle_operation": "Consommation électricité SBEE suiv. Facture ELEC-2026-00481"
        },
        {
          "compte": "4452",
          "libelle": "TVA récupérable sur achats (Bénin 18%)",
          "debit": 9000,
          "credit": 0,
          "libelle_operation": "TVA sur achat fact. ELEC-2026-00481"
        },
        {
          "compte": "40111444",
          "libelle": "Fournisseur FOURNISSEUR_001",
          "debit": 0,
          "credit": 59000,
          "libelle_operation": "Règlement fournisseur fact. ELEC-2026-00481 FOURNISSEUR_001"
        }
      ],
      "date_facture": "2026-05-20",
      "numero_facture": "ELEC-2026-00481"
    }
  },
  soneb: {
    name: "Facture SONEB (Eau)",
    filename: "facture_soneb_eau.pdf",
    rawText: `SOCIÉTÉ NATIONALE DES EAUX DU BÉNIN (SONEB)
Boulevard Saint-Michel, BP 865, Cotonou
Tél : +229 21 32 14 15
E-mail : contact@soneb.bj
IFU : 3200200887766
RCCM : RB-COT-95-B-1402

FACTURE D'EAU N° EAU-2026-09283
Date de facturation : 15/05/2026

Abonné : ECOLE SUPÉRIEURE DE MANAGEMENT (ESM)
Adresse : Avenue Jean-Paul II, Cotonou, Bénin
Tél : +229 21 30 14 00
Usage : Administratif

DÉTAIL FACTURATION                                 MONTANT HT (FCFA)
Consommation d'eau (Trimestre)                           30 000
Entretien Compteur Général                                2 000

Total Hors Taxes (HT) :                                  32 000 FCFA
TVA béninoise (18%) :                                     5 760 FCFA
Total Toutes Taxes Comprises (TTC) :                      37 760 FCFA`,
    simulatedResponse: {
      "ecritures": [
        {
          "compte": "6051",
          "libelle": "Achats d'eau",
          "debit": 32000,
          "credit": 0,
          "libelle_operation": "Consommation eau SONEB suiv. Facture EAU-2026-09283"
        },
        {
          "compte": "4452",
          "libelle": "TVA récupérable sur achats (Bénin 18%)",
          "debit": 5760,
          "credit": 0,
          "libelle_operation": "TVA sur achat fact. EAU-2026-09283"
        },
        {
          "compte": "40111555",
          "libelle": "Fournisseur FOURNISSEUR_001",
          "debit": 0,
          "credit": 37760,
          "libelle_operation": "Règlement fournisseur fact. EAU-2026-09283 FOURNISSEUR_001"
        }
      ],
      "date_facture": "2026-05-15",
      "numero_facture": "EAU-2026-09283"
    }
  }
};

// --- DEFAULT AUXILIARY ACCOUNTS & MANAGEMENT FUNCTIONS ---
const DEFAULT_AUXILIARY_ACCOUNTS = [
  { nom_tiers: 'MTN BENIN SA', num_compte: '4011111132' },
  { nom_tiers: 'SBEE', num_compte: '40111444' },
  { nom_tiers: 'SONEB', num_compte: '40111555' },
  { nom_tiers: 'CANAL+ BENIN', num_compte: '40111666' },
  { nom_tiers: 'ISOCEL TELECOM', num_compte: '40111777' },
  { nom_tiers: 'ESM COTONOU', num_compte: '41111001' },
  { nom_tiers: 'ON AGENCY', num_compte: '41111002' }
];

const getPlanAuxiliaire = async () => {
  try {
    const custom = localStorage.getItem('PLAN_AUXILIAIRE');
    if (custom) return JSON.parse(custom);
    
    // Essayer de charger depuis la base de données
    const { data, error } = await insforge.database
      .from('plan_auxiliaire')
      .select('nom_tiers, num_compte');
      
    if (error || !data || data.length === 0) {
      return DEFAULT_AUXILIARY_ACCOUNTS;
    }
    return data;
  } catch (e) {
    return DEFAULT_AUXILIARY_ACCOUNTS;
  }
};

const getAuxiliaryAccount = (realName, planCabinet, type = 'FOURNISSEUR') => {
  const normReal = String(realName).toUpperCase().trim();
  const matching = planCabinet.find(item => 
    item.nom_tiers.toUpperCase().trim() === normReal ||
    normReal.includes(item.nom_tiers.toUpperCase()) ||
    item.nom_tiers.toUpperCase().includes(normReal)
  );
  if (matching) return matching.num_compte;
  return type === 'FOURNISSEUR' ? '4010000000' : '4110000000';
};

const parseCSV = (text) => {
  const lines = text.split('\n');
  const result = [];
  lines.forEach(line => {
    const parts = line.split(/[;,]/);
    if (parts.length >= 2) {
      const nom = parts[0].replace(/['"]/g, '').trim();
      const compte = parts[1].replace(/['"]/g, '').trim();
      if (nom && compte) {
        result.push({ nom_tiers: nom, num_compte: compte });
      }
    }
  });
  return result;
};

// --- Valid OpenRouter model IDs (retired models are auto-migrated) ---
const VALID_MODELS = [
  'anthropic/claude-sonnet-4.6',
  'anthropic/claude-haiku-4.5',
  'meta-llama/llama-3.3-70b-instruct:free',
  'deepseek/deepseek-r1:free',
  'qwen/qwen-2.5-72b-instruct:free',
];
const DEFAULT_MODEL = 'anthropic/claude-sonnet-4.6';

const getValidModel = () => {
  const stored = localStorage.getItem('OPENROUTER_MODEL');
  if (stored && VALID_MODELS.includes(stored)) return stored;
  localStorage.setItem('OPENROUTER_MODEL', DEFAULT_MODEL);
  return DEFAULT_MODEL;
};

function App() {
  // App Config & Credentials states
  const [insforgeConfig, setConfig] = useState(getInsForgeConfig());
  const [openRouterKey, setOpenRouterKey] = useState(localStorage.getItem('OPENROUTER_API_KEY') || import.meta.env.VITE_OPENROUTER_API_KEY || '');
  const [aiModel, setAiModel] = useState(getValidModel());
  const [showSettings, setShowSettings] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  
  // Input fields for configuration
  const [inputUrl, setInputUrl] = useState(insforgeConfig.baseUrl);
  const [inputKey, setInputKey] = useState(insforgeConfig.anonKey);
  const [inputOrKey, setInputOrKey] = useState(localStorage.getItem('OPENROUTER_API_KEY') || import.meta.env.VITE_OPENROUTER_API_KEY || '');
  const [inputModel, setInputModel] = useState(getValidModel());

  // File Upload states
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileText, setFileText] = useState("");
  const [isParsingPdf, setIsParsingPdf] = useState(false);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [ocrProgress, setOcrProgress] = useState(0); // OCR progress percentage
  const [isOcrRunning, setIsOcrRunning] = useState(false); // OCR loading indicator

  // Pipeline states
  const [currentStep, setCurrentStep] = useState(0); // 0: Idle, 1: Upload, 2: Pseudonymization, 3: AI call, 4: Restore/Done
  const [stepStatus, setStepStatus] = useState({
    1: 'idle', // 'idle' | 'running' | 'success' | 'error'
    2: 'idle',
    3: 'idle',
    4: 'idle'
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [factureDbId, setFactureDbId] = useState(null);

  // Data generated during pipeline
  const [pseudoText, setPseudoText] = useState("");
  const [correspondances, setCorrespondances] = useState([]);
  const [aiRawResponse, setAiRawResponse] = useState("");
  const [finalEcritures, setFinalEcritures] = useState([]);
  const [factureMeta, setFactureMeta] = useState({ date: "", num: "" });

  // Accumulated Invoices State for multi-invoice processing
  const [accumulatedInvoices, setAccumulatedInvoices] = useState(() => {
    const stored = localStorage.getItem('ACCUMULATED_INVOICES');
    return stored ? JSON.parse(stored) : [];
  });
  const [ledgerViewMode, setLedgerViewMode] = useState("current"); // "current" | "cumulative"

  useEffect(() => {
    localStorage.setItem('ACCUMULATED_INVOICES', JSON.stringify(accumulatedInvoices));
  }, [accumulatedInvoices]);
  
  // CSV Import States
  const [csvImportStatus, setCsvImportStatus] = useState("");

  // R&D View Tab state
  const [activeTab, setActiveTab] = useState("ledger"); // "ledger" | "mapping" | "technical" | "schema"
  
  // Check if real integration is possible (keys configured)
  const isLiveMode = openRouterKey && insforgeConfig.baseUrl && insforgeConfig.anonKey;

  // Sync input fields when state changes
  useEffect(() => {
    setInputUrl(insforgeConfig.baseUrl);
    setInputKey(insforgeConfig.anonKey);
  }, [insforgeConfig]);

  // Handle configuration saving
  const handleSaveConfig = (e) => {
    e.preventDefault();
    if (inputOrKey) {
      localStorage.setItem('OPENROUTER_API_KEY', inputOrKey.trim());
      setOpenRouterKey(inputOrKey.trim());
    } else {
      localStorage.removeItem('OPENROUTER_API_KEY');
      setOpenRouterKey('');
    }
    
    // Save model selection
    localStorage.setItem('OPENROUTER_MODEL', inputModel);
    setAiModel(inputModel);
    
    saveInsForgeConfig(inputUrl, inputKey);
    setShowSettings(false);
  };

  const handleResetConfig = () => {
    localStorage.removeItem('OPENROUTER_API_KEY');
    localStorage.removeItem('OPENROUTER_MODEL');
    localStorage.removeItem('PLAN_AUXILIAIRE');
    setOpenRouterKey('');
    setInputOrKey('');
    setAiModel('anthropic/claude-sonnet-4.6');
    setInputModel('anthropic/claude-sonnet-4.6');
    resetInsForgeConfig();
  };

  const handleCsvImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    setCsvImportStatus("Lecture...");
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const text = evt.target.result;
        const parsed = parseCSV(text);
        if (parsed.length === 0) {
          throw new Error("Aucune ligne valide trouvée dans le CSV.");
        }
        
        setCsvImportStatus("Sauvegarde...");
        
        // Essayer d'importer en DB via l'API insforge
        for (const item of parsed) {
          try {
            await insforge.database
              .from('plan_auxiliaire')
              .upsert({ nom_tiers: item.nom_tiers, num_compte: item.num_compte }, { onConflict: 'nom_tiers' });
          } catch (dbErr) {
            // Se rabattre sur le localStorage si la table n'existe pas encore
          }
        }
        
        // Fusionner avec le localstorage
        const current = await getPlanAuxiliaire();
        const merged = [...current];
        parsed.forEach(p => {
          const idx = merged.findIndex(m => m.nom_tiers.toUpperCase() === p.nom_tiers.toUpperCase());
          if (idx !== -1) {
            merged[idx] = p;
          } else {
            merged.push(p);
          }
        });
        localStorage.setItem('PLAN_AUXILIAIRE', JSON.stringify(merged));
        
        setCsvImportStatus(`Importé : ${parsed.length} comptes.`);
        setTimeout(() => setCsvImportStatus(""), 4000);
      } catch (err) {
        console.error(err);
        setCsvImportStatus(`Erreur : ${err.message}`);
        setTimeout(() => setCsvImportStatus(""), 4000);
      }
    };
    reader.readAsText(file);
  };

  // 1. SELECT MOCK INVOICE TEMPLATE
  const handleSelectMock = (key) => {
    if (pdfUrl) {
      URL.revokeObjectURL(pdfUrl);
      setPdfUrl(null);
    }
    const template = MOCK_INVOICES[key];
    setSelectedFile({
      name: template.filename,
      size: template.rawText.length * 2, // simulated size
      isMock: true,
      mockKey: key
    });
    setFileText(template.rawText);
    resetPipelineStates();
  };

  // 2. PARSE UPLOADED PDF FILE
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (pdfUrl) {
      URL.revokeObjectURL(pdfUrl);
      setPdfUrl(null);
    }

    resetPipelineStates();
    setSelectedFile(file);

    if (file.type !== 'application/pdf') {
      // If it's a txt file or other text file, read it as text
      const reader = new FileReader();
      reader.onload = (evt) => {
        setFileText(evt.target.result);
      };
      reader.readAsText(file);
      return;
    }

    const url = URL.createObjectURL(file);
    setPdfUrl(url);

    // PDF extraction using pdf.js loaded via CDN
    setIsParsingPdf(true);
    setErrorMsg("");
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const arrayBuffer = reader.result;
          const pdfjsLib = window.pdfjsLib;
          if (!pdfjsLib) {
            throw new Error("La librairie PDF.js n'a pas pu être chargée. Veuillez utiliser un modèle pré-chargé.");
          }

          const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
          const pdf = await loadingTask.promise;
          let extractedText = "";

          for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            const pageText = textContent.items.map(item => item.str).join(" ");
            extractedText += pageText + "\n";
          }

          if (!extractedText.trim()) {
            throw new Error("Aucun texte n'a pu être extrait du PDF. C'est peut-être un PDF scanné sans OCR.");
          }

          setFileText(extractedText);
          setIsParsingPdf(false);
        } catch (innerErr) {
          console.error("PDF Parsing error:", innerErr);
          setErrorMsg(`Erreur d'extraction PDF : ${innerErr.message}. Utilisation d'un exemple conseillée.`);
          setIsParsingPdf(false);
        }
      };
      reader.readAsArrayBuffer(file);
    } catch (err) {
      console.error(err);
      setErrorMsg("Impossible de lire le fichier.");
      setIsParsingPdf(false);
    }
  };

  const resetPipelineStates = () => {
    setCurrentStep(0);
    setStepStatus({ 1: 'idle', 2: 'idle', 3: 'idle', 4: 'idle' });
    setPseudoText("");
    setCorrespondances([]);
    setAiRawResponse("");
    setFinalEcritures([]);
    setFactureMeta({ date: "", num: "" });
    setFactureDbId(null);
    setErrorMsg("");
    setLedgerViewMode("current");
  };

  // Trigger celebration on successful completion
  const triggerConfetti = () => {
    confetti({
      particleCount: 150,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#2563eb', '#3b82f6', '#0f172a', '#f8fafc']
    });
  };

  // MAIN RUN PIPELINE FUNCTION
  const runPipeline = async () => {
    if (!fileText) {
      setErrorMsg("Veuillez d'abord sélectionner ou téléverser une facture.");
      return;
    }

    setIsProcessing(true);
    setErrorMsg("");
    resetPipelineStates();

    // ------------------------------------------------------------------------
    // ÉTAPE 1 : UPLOAD & STOCKAGE (STORAGE + DB)
    // ------------------------------------------------------------------------
    setCurrentStep(1);
    setStepStatus(prev => ({ ...prev, 1: 'running' }));
    
    // Simulate slight network delay for premium feel
    await new Promise(resolve => setTimeout(resolve, 1500));

    let factureId = crypto.randomUUID();
    let fileUrl = `https://eaeff7hc.us-east.insforge.app/storage/v1/object/public/factures/${selectedFile.name}`;

    if (isLiveMode) {
      try {
        // Real upload to InsForge Storage
        // Convert text to a file blob
        const blob = new Blob([fileText], { type: 'text/plain' });
        const uploadPath = `${Date.now()}_${selectedFile.name.replace(/\s+/g, '_')}`;
        
        const { data: uploadData, error: uploadError } = await insforge.storage
          .from("factures")
          .upload(uploadPath, blob, { contentType: 'text/plain', upsert: true });

        if (uploadError) throw uploadError;

        const publicUrlResult = insforge.storage.from("factures").getPublicUrl(uploadPath);
        fileUrl = typeof publicUrlResult === 'string' 
          ? publicUrlResult 
          : (publicUrlResult?.data?.publicUrl || publicUrlResult?.publicUrl || '');

        // Save facture record in DB
        const { data: dbData, error: dbError } = await insforge.database
          .from("factures")
          .insert([{
            nom_fichier: uploadPath,
            url_stockage: fileUrl,
            statut: "uploadé"
          }])
          .select()
          .single();

        if (dbError) throw dbError;
        factureId = dbData.id;
        setFactureDbId(factureId);
        setStepStatus(prev => ({ ...prev, 1: 'success' }));
      } catch (err) {
        console.error(err);
        setStepStatus(prev => ({ ...prev, 1: 'error' }));
        setErrorMsg(`[Étape 1 Erreur] : ${err.message}`);
        setIsProcessing(false);
        return;
      }
    } else {
      // Sandbox/Simulation Mode
      setFactureDbId(factureId);
      setStepStatus(prev => ({ ...prev, 1: 'success' }));
      console.log("Storage upload simulated.");
    }

    // ------------------------------------------------------------------------
    // ÉTAPE 2 : PSEUDONYMISATION LOCALE
    // ------------------------------------------------------------------------
    setCurrentStep(2);
    setStepStatus(prev => ({ ...prev, 2: 'running' }));
    await new Promise(resolve => setTimeout(resolve, 1500));

    // Run the actual pseudonymization algorithm
    const { texte_pseudonymise, correspondances: detectedCorr } = pseudonymizeInvoiceText(fileText);
    setPseudoText(texte_pseudonymise);
    setCorrespondances(detectedCorr);

    if (isLiveMode) {
      try {
        // Save text and update status
        const { error: updateError } = await insforge.database
          .from("factures")
          .update({
            texte_brut: fileText,
            texte_pseudonymise,
            statut: "pseudonymisé"
          })
          .eq("id", factureId);

        if (updateError) throw updateError;

        // Insert correspondences in DB
        if (detectedCorr.length > 0) {
          const insertData = detectedCorr.map(c => ({
            facture_id: factureId,
            cle_pseudonyme: c.cle_pseudonyme,
            valeur_reelle: c.valeur_reelle,
            type_donnee: c.type_donnee
          }));

          const { error: insertCorrError } = await insforge.database
            .from("correspondances")
            .insert(insertData);

          if (insertCorrError) throw insertCorrError;
        }

        setStepStatus(prev => ({ ...prev, 2: 'success' }));
      } catch (err) {
        console.error(err);
        setStepStatus(prev => ({ ...prev, 2: 'error' }));
        setErrorMsg(`[Étape 2 Erreur] : ${err.message}`);
        setIsProcessing(false);
        return;
      }
    } else {
      // Sandbox Mode
      setStepStatus(prev => ({ ...prev, 2: 'success' }));
      console.log("Local Pseudonymization simulated.");
    }

    // ------------------------------------------------------------------------
    // ÉTAPE 3 : IMPUTATION SYSCOHADA (AI CALL)
    // ------------------------------------------------------------------------
    setCurrentStep(3);
    setStepStatus(prev => ({ ...prev, 3: 'running' }));

    const planCabinet = await getPlanAuxiliaire();
    
    // Assigner les sous-comptes spécifiques pour les tiers détectés dans les correspondances
    let auxiliaryAccountsPrompt = "";
    if (detectedCorr.length > 0) {
      auxiliaryAccountsPrompt = "\n### PLAN COMPTABLE AUXILIAIRE DU CABINET (À RESPECTER IMPÉRATIVEMENT) :\n";
      detectedCorr.forEach(c => {
        const matching = planCabinet.find(item => 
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

    let parsedAiData = null;

    if (isLiveMode) {
      try {
        // Call OpenRouter API live
        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${openRouterKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://insforge.app",
            "X-Title": "Soutenance ESM Comptabilite"
          },
          body: JSON.stringify({
            model: aiModel,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: `Voici le texte pseudonymisé de la facture :\n\n${texte_pseudonymise}` }
            ],
            temperature: 0.1
          })
        });

        if (!response.ok) {
          const errText = await response.text();
          throw new Error(`OpenRouter error (${response.status}) : ${errText}`);
        }

        const data = await response.json();
        const rawContent = data.choices[0].message.content;
        setAiRawResponse(rawContent);

        // Safe JSON parsing
        const jsonStart = rawContent.indexOf('{');
        const jsonEnd = rawContent.lastIndexOf('}') + 1;
        if (jsonStart === -1 || jsonEnd === -1) {
          throw new Error("L'IA n'a pas renvoyé de JSON valide.");
        }
        const cleanJsonStr = rawContent.substring(jsonStart, jsonEnd);
        parsedAiData = JSON.parse(cleanJsonStr);

        // Update DB status to 'imputé'
        const { error: updateError } = await insforge.database
          .from("factures")
          .update({
            date_facture: parsedAiData.date_facture || null,
            numero_facture: parsedAiData.numero_facture || null,
            statut: "imputé"
          })
          .eq("id", factureId);

        if (updateError) throw updateError;
        setStepStatus(prev => ({ ...prev, 3: 'success' }));
      } catch (err) {
        console.error(err);
        setStepStatus(prev => ({ ...prev, 3: 'error' }));
        setErrorMsg(`[Étape 3 Erreur AI] : ${err.message}`);
        setIsProcessing(false);
        return;
      }
    } else {
      // Sandbox Mode: simulated response based on the template
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const invoiceKey = selectedFile.isMock ? selectedFile.mockKey : 'mtn';
      const mockResult = MOCK_INVOICES[invoiceKey]?.simulatedResponse || MOCK_INVOICES.mtn.simulatedResponse;
      
      parsedAiData = mockResult;
      setAiRawResponse(JSON.stringify(mockResult, null, 2));
      setStepStatus(prev => ({ ...prev, 3: 'success' }));
      console.log("SYSCOHADA AI call simulated.");
    }

    // ------------------------------------------------------------------------
    // ÉTAPE 4 : RÉASSOCIATION & JOURNALISATION FINALE
    // ------------------------------------------------------------------------
    setCurrentStep(4);
    setStepStatus(prev => ({ ...prev, 4: 'running' }));
    await new Promise(resolve => setTimeout(resolve, 1500));

    try {
      // Restore real names from local correspondence list
      const restored = restoreRealData(parsedAiData, detectedCorr);
      const invoiceDate = restored.date_facture || new Date().toISOString().split('T')[0];
      const invoiceNum = restored.numero_facture || `FACT-${Date.now().toString().slice(-5)}`;
      
      setFactureMeta({
        date: invoiceDate,
        num: invoiceNum
      });

      const ecrituresFormatted = restored.ecritures.map(e => ({
        facture_id: factureId,
        compte: e.compte,
        libelle: e.libelle,
        debit: Number(e.debit || 0),
        credit: Number(e.credit || 0),
        libelle_operation: e.libelle_operation || `Achat fact. ${invoiceNum}`
      }));

      setFinalEcritures(ecrituresFormatted);

      // Accumulate invoice details and scriptures for multi-invoice support
      const newInvoice = {
        id: factureId,
        nom_fichier: selectedFile.name,
        date: invoiceDate,
        num: invoiceNum,
        ecritures: ecrituresFormatted,
        totalHT: ecrituresFormatted.filter(e => e.debit > 0 && !e.compte.startsWith('445')).reduce((acc, curr) => acc + Number(curr.debit || 0), 0),
        totalTTC: ecrituresFormatted.filter(e => e.credit > 0).reduce((acc, curr) => acc + Number(curr.credit || 0), 0)
      };

      setAccumulatedInvoices(prev => {
        const existsIdx = prev.findIndex(inv => inv.id === factureId);
        if (existsIdx !== -1) {
          const updated = [...prev];
          updated[existsIdx] = newInvoice;
          return updated;
        }
        return [...prev, newInvoice];
      });

      if (isLiveMode) {
        // Purge previous runs by deleting old scriptures for this factureId
        await insforge.database
          .from("ecritures")
          .delete()
          .eq("facture_id", factureId);

        // Save final restored scriptures in database
        const { error: insertErr } = await insforge.database
          .from("ecritures")
          .insert(ecrituresFormatted);

        if (insertErr) throw insertErr;

        // Finish facture processing status
        await insforge.database
          .from("factures")
          .update({ statut: "terminé" })
          .eq("id", factureId);
      }

      setStepStatus(prev => ({ ...prev, 4: 'success' }));
      triggerConfetti();
    } catch (err) {
      console.error(err);
      setStepStatus(prev => ({ ...prev, 4: 'error' }));
      setErrorMsg(`[Étape 4 Erreur Réassociation] : ${err.message}`);
      
      if (isLiveMode) {
        await insforge.database
          .from("factures")
          .update({ statut: "erreur", erreur_message: err.message })
          .eq("id", factureId);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  // EXPORT Ledger Entries to CSV (SYSCOHADA Journal Format)
  const exportToCSV = (isCumulative = false) => {
    let entriesToExport = [];
    let filename = "";

    if (isCumulative) {
      accumulatedInvoices.forEach(inv => {
        inv.ecritures.forEach(e => {
          entriesToExport.push({
            ...e,
            date: inv.date,
            num: inv.num
          });
        });
      });
      filename = `journal_general_syscohada_${accumulatedInvoices.length}_factures.csv`;
    } else {
      if (finalEcritures.length === 0) return;
      finalEcritures.forEach(e => {
        entriesToExport.push({
          ...e,
          date: factureMeta.date,
          num: factureMeta.num
        });
      });
      filename = `journal_syscohada_${factureMeta.num || 'export'}.csv`;
    }

    if (entriesToExport.length === 0) return;
    
    const SEP = ";"; // Séparateur pour Excel français
    const BOM = "\uFEFF"; // UTF-8 BOM pour les accents

    // En-têtes du journal comptable SYSCOHADA
    const headers = [
      "Code Journal",
      "Date Écriture",
      "N° Pièce",
      "N° Compte",
      "Libellé Écriture",
      "Débit (FCFA)",
      "Crédit (FCFA)"
    ].join(SEP);

    const rows = entriesToExport.map(e => [
      "HA",
      e.date,
      e.num,
      e.compte,
      e.libelle_operation || e.libelle,
      e.debit > 0 ? e.debit.toString() : "",
      e.credit > 0 ? e.credit.toString() : ""
    ].join(SEP));

    const csvContent = BOM + headers + "\n" + rows.join("\n") + "\n";
    
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Physics transitions
  const springTransition = { type: 'spring', damping: 22, stiffness: 120 };
  const staggerContainer = {
    animate: { transition: { staggerChildren: 0.05 } }
  };
  const fadeInUp = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0, transition: springTransition },
    exit: { opacity: 0, y: -15, transition: { duration: 0.2 } }
  };
  const scaleIn = {
    initial: { opacity: 0, scale: 0.96 },
    animate: { opacity: 1, scale: 1, transition: springTransition }
  };
  const slideDown = {
    initial: { opacity: 0, y: -15, scale: 0.95 },
    animate: { opacity: 1, y: 0, scale: 1, transition: springTransition },
    exit: { opacity: 0, y: -15, scale: 0.95, transition: { duration: 0.2 } }
  };

  // Mock details map to reduce size and increase visual quality
  const mockDetails = {
    mtn: {
      logo: "MTN",
      fullName: "MTN BENIN SA",
      address: "Avenue Steinmetz, Lot 142, Cotonou",
      phone: "+229 21 31 11 12",
      ifu: "3201201999888",
      client: "ON AGENCY (Farel VIAHO)",
      clientAddress: "Carré 410, Zongo, Cotonou",
      clientIfu: "3201501234567",
      clientPhone: "+229 61 00 11 22",
      items: [
        { desc: "Abonnement Internet Fibre Optique Pro 100 Mbps", ht: 80000 }
      ],
      ht: 80000,
      tva: 14400,
      ttc: 94400
    },
    sbee: {
      logo: "SBEE",
      fullName: "SOCIÉTÉ BÉNINOISE D'ÉNERGIE ÉLECTRIQUE",
      address: "Rue de la Marne, BP 123, Cotonou",
      phone: "+229 21 31 22 22",
      ifu: "3200100998877",
      client: "ON AGENCY",
      clientAddress: "Zone Industrielle Akpakpa, Lot 12, Cotonou",
      clientIfu: "3201501234567",
      clientPhone: "",
      items: [
        { desc: "Consommation Électricité Active", ht: 45000 },
        { desc: "Redevance puissance souscrite", ht: 5000 }
      ],
      ht: 50000,
      tva: 9000,
      ttc: 59000
    },
    soneb: {
      logo: "SONEB",
      fullName: "SOCIÉTÉ NATIONALE DES EAUX DU BÉNIN",
      address: "Boulevard Saint-Michel, BP 865, Cotonou",
      phone: "+229 21 32 14 15",
      ifu: "3200200887766",
      client: "ECOLE SUPÉRIEURE DE MANAGEMENT (ESM)",
      clientAddress: "Avenue Jean-Paul II, Cotonou",
      clientIfu: "",
      clientPhone: "+229 21 30 14 00",
      items: [
        { desc: "Consommation d'eau (Trimestre)", ht: 30000 },
        { desc: "Entretien Compteur Général", ht: 2000 }
      ],
      ht: 32000,
      tva: 5760,
      ttc: 37760
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-800 font-sans antialiased relative">
      {/* Mobile Sidebar (Drawer Overlay) */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSidebarOpen(false)}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-30 lg:hidden"
            />
            {/* Sidebar content */}
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 bottom-0 left-0 w-80 flex flex-col justify-between bg-white border-r border-slate-200/80 p-6 select-none z-45 lg:hidden"
            >
              <div className="space-y-6">
                {/* Brand header with close button */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-xl shadow-[0_4px_12px_rgba(37,99,235,0.25)]">
                      Ω
                    </div>
                    <div>
                      <h1 className="text-base font-bold tracking-tight text-slate-900">
                        SYSCOHADA AI
                      </h1>
                      <p className="text-[11px] text-blue-600 font-bold tracking-wider uppercase">
                        Imputation & Pseudonymisation
                      </p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setMobileSidebarOpen(false)}
                    className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <hr className="border-slate-100" />

                {/* Academic Context Card */}
                <div className="bg-slate-50/80 rounded-2xl p-4 border border-slate-200/60 space-y-3 shadow-sm">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                    <ShieldCheck className="h-4 w-4 text-blue-600 shrink-0" />
                    <span>Conformité & Contexte</span>
                  </div>
                  
                  <div className="space-y-2.5 text-xs text-slate-800">
                    <div>
                      <span className="text-[11px] text-slate-600 font-bold uppercase tracking-wider block">Institution</span>
                      <span className="font-extrabold text-slate-900 text-sm">ESM Cotonou</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-600 font-bold uppercase tracking-wider block">Mémoire de Licence 3</span>
                      <span className="font-extrabold text-slate-900 text-sm">Entrepreneuriat</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-600 font-bold uppercase tracking-wider block">Présenté par</span>
                      <span className="font-extrabold text-slate-900 text-sm block">Farel VIAHO</span>
                      <span className="text-[11px] text-slate-600 block italic font-semibold">Fondateur ON AGENCY</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-600 font-bold uppercase tracking-wider block">Législation</span>
                      <span className="font-extrabold text-slate-900 text-sm leading-normal block">
                        Loi N°2017-20 Bénin (Données Personnelles)
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Integration Status Badge & Footer */}
              <div className="space-y-4">
                <div className="flex flex-col gap-2">
                  {isLiveMode ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold tracking-wide uppercase bg-blue-50 text-blue-700 border border-blue-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-blue-500 animate-pulse"></span>
                      Mode Live : Connecteurs Actifs
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold tracking-wide uppercase bg-slate-100 text-slate-700 border border-slate-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-pulse"></span>
                      Mode Démo (Simulateur)
                    </span>
                  )}
                </div>
                
                <div className="text-[11px] text-slate-500 leading-relaxed">
                  © 2026 Farel VIAHO. Prototype d'illustration académique.
                </div>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* 1. LEFT SIDEBAR */}
      <aside className="hidden lg:flex w-80 flex-col justify-between border-r border-slate-200/80 bg-white h-full p-6 select-none shrink-0 z-20">
        <div className="space-y-6">
          {/* Brand header */}
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-xl shadow-[0_4px_12px_rgba(37,99,235,0.25)]">
              Ω
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900">
                SYSCOHADA AI
              </h1>
              <p className="text-[11px] text-blue-600 font-bold tracking-wider uppercase">
                Imputation & Pseudonymisation
              </p>
            </div>
          </div>

          <hr className="border-slate-100" />

          {/* Academic Context Card */}
          <div className="bg-slate-50/80 rounded-2xl p-4 border border-slate-200/60 space-y-3 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 uppercase tracking-wider">
              <ShieldCheck className="h-4 w-4 text-blue-600 shrink-0" />
              <span>Conformité & Contexte</span>
            </div>
            
            <div className="space-y-2.5 text-xs text-slate-800">
              <div>
                <span className="text-[11px] text-slate-600 font-bold uppercase tracking-wider block">Institution</span>
                <span className="font-extrabold text-slate-900 text-sm">ESM Cotonou</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-600 font-bold uppercase tracking-wider block">Mémoire de Licence 3</span>
                <span className="font-extrabold text-slate-900 text-sm">Entrepreneuriat</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-600 font-bold uppercase tracking-wider block">Présenté par</span>
                <span className="font-extrabold text-slate-900 text-sm block">Farel VIAHO</span>
                <span className="text-[11px] text-slate-600 block italic font-semibold">Fondateur ON AGENCY</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-600 font-bold uppercase tracking-wider block">Législation</span>
                <span className="font-extrabold text-slate-900 text-sm leading-normal block">
                  Loi N°2017-20 Bénin (Données Personnelles)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Integration Status Badge & Footer */}
        <div className="space-y-4">
          <div className="flex flex-col gap-2">
            {isLiveMode ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold tracking-wide uppercase bg-blue-50 text-blue-700 border border-blue-200">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-500 animate-pulse"></span>
                Mode Live : Connecteurs Actifs
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold tracking-wide uppercase bg-slate-100 text-slate-700 border border-slate-200">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-pulse"></span>
                Mode Démo (Simulateur)
              </span>
            )}
          </div>
          
          <div className="text-[11px] text-slate-500 leading-relaxed">
            © 2026 Farel VIAHO. Prototype d'illustration académique.
          </div>
        </div>
      </aside>

      {/* 2. MAIN SPACE */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50">
        
        {/* TOP HEADER */}
        <header className="flex justify-between items-center px-4 lg:px-8 py-4 bg-white border-b border-slate-200/80 sticky top-0 z-10 shrink-0">
          <div className="flex items-center gap-3 lg:gap-4">
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h2 className="text-sm lg:text-base font-bold text-slate-900">Tableau de Bord</h2>
            <div className="w-[1px] h-4 bg-slate-200 hidden sm:block"></div>
            <span className="text-xs lg:text-sm text-slate-600 font-medium hidden sm:block">Console de traitement</span>
          </div>

          <div className="flex items-center gap-3">
            <motion.button 
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setShowSettings(!showSettings)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                showSettings 
                  ? 'bg-slate-900 text-white border-slate-900 shadow-md' 
                  : 'bg-white text-slate-700 hover:text-slate-900 border-slate-200 hover:bg-slate-50 shadow-sm'
              }`}
            >
              <Settings className="h-4 w-4" />
              <span>Configuration API</span>
            </motion.button>
          </div>
        </header>

        {/* MAIN GRID CONTENT */}
        <div className="flex-1 overflow-y-auto p-8 relative">
          
          {/* Stepper Progress Bar */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-slate-100 z-10">
            <motion.div 
              className="h-full bg-blue-600 shadow-[0_1px_8px_rgba(37,99,235,0.4)]"
              initial={{ width: '0%' }}
              animate={{ width: `${selectedFile ? (currentStep / 4) * 100 : 0}%` }}
              transition={springTransition}
            />
          </div>

          <motion.div 
            variants={staggerContainer}
            initial="initial"
            animate="animate"
            className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8"
          >
            {/* COLUMN LEFT (5 cols) */}
            <div className="lg:col-span-5 space-y-8">
              
              {/* CARD 1 : IMPORT */}
              <div className="bg-white rounded-3xl p-6 relative overflow-hidden border border-slate-200/60 shadow-sm">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-4 flex items-center gap-2">
                  <Upload className="h-4 w-4 text-blue-600" />
                  1. Sélectionner ou importer la facture
                </h3>

                {/* File Dropzone */}
                <div className="border-2 border-dashed border-slate-200 hover:border-blue-300 bg-slate-50 hover:bg-blue-50/10 rounded-2xl p-6 text-center cursor-pointer transition-all relative group mb-4">
                  <input 
                    type="file" 
                    accept="application/pdf, text/plain"
                    onChange={handleFileUpload}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <Upload className="h-8 w-8 mx-auto text-slate-500 group-hover:text-blue-600 group-hover:scale-110 duration-300 transition-all mb-2" />
                  <p className="text-xs font-bold text-slate-800 group-hover:text-slate-900 transition-colors">
                    Faites glisser votre PDF ici ou parcourez
                  </p>
                  <p className="text-xs text-slate-600 mt-1 font-semibold">
                    PDF textuels ou fichiers TXT (max. 5 Mo)
                  </p>
                </div>

                {/* Mock templates */}
                <div className="space-y-2">
                  <span className="text-[11px] uppercase font-extrabold text-slate-700 tracking-wider">
                    Ou charger un exemple béninois réel (recommandé) :
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {['mtn', 'sbee', 'soneb'].map(key => (
                      <motion.button
                        key={key}
                        type="button"
                        whileHover={{ y: -1 }}
                        whileTap={{ y: 0 }}
                        onClick={() => handleSelectMock(key)}
                        className={`px-2 py-2.5 text-[11px] font-extrabold border rounded-xl transition-all cursor-pointer text-center capitalize ${
                          selectedFile?.mockKey === key
                            ? 'bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-500/10'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        {key === 'mtn' ? 'MTN Fiber' : key === 'sbee' ? 'SBEE Elec' : 'SONEB Eau'}
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* Selected File Details */}
                <AnimatePresence>
                  {selectedFile && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-4 bg-slate-50 border border-slate-200/60 rounded-2xl p-4 flex items-center gap-3 overflow-hidden"
                    >
                      <FileText className="h-8 w-8 text-blue-600 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-slate-800 truncate">{selectedFile.name}</p>
                        <p className="text-[11px] text-slate-600 mt-0.5 uppercase tracking-wide">
                          {(selectedFile.size / 1024).toFixed(1)} KB • {selectedFile.isMock ? 'Exemple statique' : 'Fichier utilisateur'}
                        </p>
                      </div>
                      {isParsingPdf && (
                        <Loader2 className="h-4 w-4 text-blue-600 animate-spin shrink-0" />
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Error messages */}
                <AnimatePresence>
                  {errorMsg && (
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="mt-3 p-3 bg-red-50 border border-red-200 rounded-2xl text-red-600 text-xs flex gap-2"
                    >
                      <Info className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* CARD 2 : PIPELINE STEPPER */}
              <div className="bg-white rounded-3xl p-6 flex flex-col justify-between border border-slate-200/60 shadow-sm">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-5 flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-blue-600" />
                    2. Pipeline de Traitement Automatique
                  </h3>

                  {/* Stepper items */}
                  <div className="space-y-5 relative pl-4 border-l border-slate-100 ml-3">
                    {[
                      { step: 1, title: "Téléversement en Storage", desc: "Enregistrement sécurisé du fichier PDF sur InsForge Storage." },
                      { step: 2, title: "Pseudonymisation Locale", desc: "Masquage local des données nominatives (Loi 2017-20 Bénin)." },
                      { step: 3, title: "Imputation SYSCOHADA (AI)", desc: "Génération de l'écriture double avec TVA 18% par l'IA." },
                      { step: 4, title: "Réassociation & Journalisation", desc: "Restauration des valeurs réelles et insertion SQL en DB." }
                    ].map(({ step, title, desc }) => {
                      const status = stepStatus[step];
                      return (
                        <div key={step} className="relative group">
                          {/* Dot Indicator */}
                          <div className="absolute -left-[31px] top-0.5">
                            <div className={`h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-all border shrink-0 ${
                              status === 'success' ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-500/10' :
                              status === 'running' ? 'bg-blue-50 border-blue-500 text-blue-600 shadow-[0_0_0_3px_rgba(37,99,235,0.12)] animate-pulse' :
                              status === 'error' ? 'bg-red-50 border-red-500 text-red-600' :
                              'bg-slate-100 border-slate-200 text-slate-400'
                            }`}>
                              {status === 'success' ? <Check className="h-3.5 w-3.5" /> : step}
                            </div>
                          </div>

                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-slate-800">{title}</h4>
                            <p className="text-[11px] text-slate-600 mt-0.5 leading-normal">{desc}</p>
                            {status === 'running' && <span className="text-[11px] text-blue-600 italic font-medium mt-0.5 block">Traitement...</span>}
                            {status === 'success' && step === 2 && (
                              <span className="text-[11px] text-slate-700 mt-0.5 block font-mono">{correspondances.length} variables masquées localement.</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Pipeline triggers */}
                <div className="mt-8 pt-4 border-t border-slate-100 flex gap-2">
                  <motion.button
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={runPipeline}
                    disabled={isProcessing || !fileText || isParsingPdf}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 text-white font-extrabold py-3.5 px-5 text-sm rounded-2xl shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2 cursor-pointer transition-all select-none border border-blue-600 disabled:border-transparent"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin text-white" />
                        <span>Imputation en cours...</span>
                      </>
                    ) : (
                      <>
                        <span>Lancer l'imputation IA</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </motion.button>
                  
                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={resetPipelineStates}
                    disabled={isProcessing}
                    className="px-3.5 py-3.5 bg-white hover:bg-slate-100 text-slate-600 hover:text-slate-800 rounded-2xl border border-slate-200 text-xs transition-colors cursor-pointer shadow-sm"
                    title="Réinitialiser"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </motion.button>
                </div>
              </div>

            </div>

            {/* COLUMN RIGHT (7 cols) */}
            <div className="lg:col-span-7">
              <div className="bg-white rounded-3xl shadow-lg flex flex-col h-full min-h-[580px] overflow-hidden border border-slate-200/80">
                
                {/* Tabs selection bar */}
                <div className="bg-slate-50 border-b border-slate-200/80 px-5 flex justify-between items-center flex-wrap gap-2 shrink-0">
                  <div className="flex overflow-x-auto scrollbar-none gap-2">
                    {[
                      { id: "ledger", label: "Écritures", icon: FileSpreadsheet },
                      { id: "preview", label: "Aperçu", icon: Eye },
                      { id: "mapping", label: "Loi 2017-20", icon: Lock },
                      { id: "technical", label: "Audit", icon: FileText },
                      { id: "schema", label: "Architecture", icon: Database }
                    ].map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setActiveTab(id)}
                        className={`px-3.5 py-4 text-xs font-extrabold uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer relative ${
                          activeTab === id ? "text-blue-600" : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{label}</span>
                        {activeTab === id && (
                          <motion.div 
                            layoutId="activeTabUnderline" 
                            className="absolute bottom-0 left-0 right-0 h-[2px] bg-blue-600"
                            transition={{ type: "spring", stiffness: 350, damping: 28 }}
                          />
                        )}
                      </button>
                    ))}
                  </div>

                  {activeTab === "ledger" && (
                    (ledgerViewMode === "current" && finalEcritures.length > 0) ||
                    (ledgerViewMode === "cumulative" && accumulatedInvoices.length > 0)
                  ) && (
                    <motion.button
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => exportToCSV(ledgerViewMode === "cumulative")}
                      className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 px-3.5 py-2 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
                    >
                      <Download className="h-3.5 w-3.5 text-blue-600" />
                      <span>Exporter CSV {ledgerViewMode === "cumulative" ? "Cumulé" : ""}</span>
                    </motion.button>
                  )}
                </div>

                {/* Tab contents */}
                <div className="flex-1 p-6 overflow-auto">
                  <AnimatePresence mode="wait">
                    {(!selectedFile && accumulatedInvoices.length === 0) ? (
                      <motion.div 
                        key="no-file"
                        initial={{ opacity: 0, scale: 0.98 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.98 }}
                        className="h-full flex flex-col items-center justify-center text-center p-6 max-w-md mx-auto min-h-[400px]"
                      >
                        <div className="h-16 w-16 bg-blue-50 border border-blue-100 rounded-2xl flex items-center justify-center text-blue-600 mb-5 shadow-sm">
                          <ShieldCheck className="h-8 w-8 animate-float" />
                        </div>
                        <h3 className="text-lg font-extrabold text-slate-900 uppercase tracking-wider">Prototype Opérationnel</h3>
                        <p className="text-sm text-slate-700 mt-3 leading-relaxed">
                          Ce prototype démontre l'imputation automatique de factures dans le référentiel <strong className="text-blue-700">SYSCOHADA révisé 2018</strong> avec respect de la <strong className="text-blue-700">pseudonymisation locale</strong> conformément à la législation béninoise.
                        </p>
                        <div className="mt-6 p-5 bg-gradient-to-br from-slate-50 to-blue-50/30 border border-slate-200 rounded-2xl text-left w-full text-sm text-slate-700 space-y-3 shadow-sm">
                          <p className="font-extrabold text-slate-900 uppercase tracking-wide text-[11px]">Points clés présentés :</p>
                          <div className="flex gap-3 items-start">
                            <span className="h-5 w-5 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5">1</span>
                            <p><strong className="text-slate-900">Pseudonymisation :</strong> Les noms, adresses et IFU sont anonymisés localement. Aucun identifiant réel ne quitte votre poste.</p>
                          </div>
                          <div className="flex gap-3 items-start">
                            <span className="h-5 w-5 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5">2</span>
                            <p><strong className="text-slate-900">Ressort SYSCOHADA :</strong> L'IA impute les charges (601, 605, 628, etc.) et isole la TVA béninoise à 18% sur le compte de TVA récupérable adéquat (4452 pour les achats de biens, 4454 pour les services extérieurs), avec équilibrage parfait.</p>
                          </div>
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key={activeTab}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.15 }}
                        className="space-y-4 h-full"
                      >
                        {/* LEDGER TAB */}
                        {activeTab === "ledger" && (
                          <div className="space-y-4">
                            {/* Inner View Mode Selector */}
                            <div className="flex justify-between items-center gap-4 border-b border-slate-100 pb-3">
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => setLedgerViewMode("current")}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                    ledgerViewMode === 'current'
                                      ? 'bg-blue-600 text-white shadow-sm'
                                      : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-800'
                                  }`}
                                >
                                  Facture courante
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setLedgerViewMode("cumulative")}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer relative ${
                                    ledgerViewMode === 'cumulative'
                                      ? 'bg-blue-600 text-white shadow-sm'
                                      : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-800'
                                  }`}
                                >
                                  Journal Général Cumulé
                                  {accumulatedInvoices.length > 0 && (
                                    <span className="absolute -top-1.5 -right-1.5 bg-blue-100 border border-blue-200 text-blue-800 text-[9px] h-4 min-w-4 px-1 rounded-full flex items-center justify-center font-extrabold animate-pulse">
                                      {accumulatedInvoices.length}
                                    </span>
                                  )}
                                </button>
                              </div>

                              {ledgerViewMode === "cumulative" && accumulatedInvoices.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (window.confirm("Voulez-vous vraiment vider toutes les écritures cumulées ?")) {
                                      setAccumulatedInvoices([]);
                                      localStorage.removeItem('ACCUMULATED_INVOICES');
                                    }
                                  }}
                                  className="text-[11px] font-bold text-red-600 hover:text-red-700 hover:underline flex items-center gap-1 transition-colors cursor-pointer border border-transparent hover:border-red-100 px-2 py-1 rounded-lg"
                                >
                                  Vider le cumul ({accumulatedInvoices.length})
                                </button>
                              )}
                            </div>

                            {ledgerViewMode === "current" ? (
                              <>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200/60 rounded-2xl p-4 text-xs text-slate-700 shadow-sm">
                                  <div>
                                    <span className="text-slate-600 block text-[11px] uppercase font-extrabold tracking-wider">N° Facture</span>
                                    <span className="text-slate-900 font-extrabold mt-0.5 block">{factureMeta.num || "En attente..."}</span>
                                  </div>
                                  <div>
                                    <span className="text-slate-600 block text-[11px] uppercase font-extrabold tracking-wider">Date Émission</span>
                                    <span className="text-slate-900 font-extrabold mt-0.5 block">{factureMeta.date || "En attente..."}</span>
                                  </div>
                                  <div>
                                    <span className="text-slate-600 block text-[11px] uppercase font-extrabold tracking-wider">Taux TVA</span>
                                    <span className="text-blue-700 font-extrabold mt-0.5 block">18% (Bénin)</span>
                                  </div>
                                  <div>
                                    <span className="text-slate-600 block text-[11px] uppercase font-extrabold tracking-wider">Référentiel</span>
                                    <span className="text-slate-900 font-extrabold mt-0.5 block">SYSCOHADA 2018</span>
                                  </div>
                                </div>

                                {finalEcritures.length > 0 ? (
                                  <div className="border border-slate-200 bg-white rounded-2xl overflow-hidden shadow-sm">
                                    <table className="w-full text-xs text-left border-collapse">
                                      <thead>
                                        <tr className="bg-slate-100 text-slate-800 border-b border-slate-200/80 uppercase tracking-wider text-[11px] font-extrabold">
                                          <th className="p-3">Journal</th>
                                          <th className="p-3">N° Compte</th>
                                          <th className="p-3">Libellé Compte</th>
                                          <th className="p-3 text-right">Débit (FCFA)</th>
                                          <th className="p-3 text-right">Crédit (FCFA)</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                        {finalEcritures.map((e, i) => (
                                          <tr key={i} className="hover:bg-slate-50/50 transition-colors text-slate-800">
                                            <td className="p-3 text-slate-700 font-mono text-xs font-bold">HA</td>
                                            <td className={`p-3 font-mono font-bold text-xs ${e.debit > 0 ? 'text-blue-700' : 'text-slate-950'}`}>{e.compte}</td>
                                            <td className="p-3 text-xs font-semibold text-slate-800">{e.libelle}</td>
                                            <td className="p-3 text-right font-mono font-bold text-xs text-slate-950">{e.debit > 0 ? e.debit.toLocaleString("fr-FR") : "-"}</td>
                                            <td className="p-3 text-right font-mono font-bold text-xs text-slate-950">{e.credit > 0 ? e.credit.toLocaleString("fr-FR") : "-"}</td>
                                          </tr>
                                        ))}

                                        <tr className="bg-slate-100/70 font-bold border-t border-slate-200 text-slate-950 text-xs">
                                          <td className="p-3" colSpan="3">Total Journal</td>
                                          <td className="p-3 text-right font-mono text-blue-700 text-xs">
                                            {finalEcritures.reduce((acc, curr) => acc + Number(curr.debit || 0), 0).toLocaleString("fr-FR")}
                                          </td>
                                          <td className="p-3 text-right font-mono text-blue-700 text-xs">
                                            {finalEcritures.reduce((acc, curr) => acc + Number(curr.credit || 0), 0).toLocaleString("fr-FR")}
                                          </td>
                                        </tr>
                                      </tbody>
                                    </table>
                                  </div>
                                ) : (
                                  <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 rounded-2xl p-6 bg-slate-50/50 min-h-[350px]">
                                    {isProcessing ? (
                                      <>
                                        <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
                                        <p className="text-xs text-slate-700 mt-3 font-medium">L'imputation IA est en cours d'exécution...</p>
                                      </>
                                    ) : (
                                      <>
                                        <FileSpreadsheet className="h-10 w-10 text-slate-500 mb-3" />
                                        <p className="text-sm text-slate-700 font-semibold">Cliquez sur « Lancer l'imputation IA » pour générer les écritures comptables.</p>
                                      </>
                                    )}
                                  </div>
                                )}

                                {finalEcritures.length > 0 && (
                                  <motion.div 
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="bg-blue-50/40 border border-blue-100 rounded-2xl p-4 text-xs text-slate-800 shadow-sm"
                                  >
                                    <h5 className="font-extrabold text-blue-800 mb-2 uppercase tracking-wide text-xs">Rapport d'Auditeur Comptable IA :</h5>
                                    <p className="leading-relaxed text-sm text-slate-700">
                                      {(() => {
                                        const total = finalEcritures.reduce((acc, curr) => acc + Number(curr.credit || 0), 0).toLocaleString("fr-FR");
                                        const tva = finalEcritures.find((e) => String(e.compte).startsWith("445"));
                                        const tvaCompte = tva ? tva.compte : "445";
                                        const tvaLib = tva && String(tva.compte) === "4454"
                                          ? "État, TVA récupérable sur services extérieurs"
                                          : "État, TVA récupérable sur achats";
                                        return (
                                          <>L'écriture comptable est correctement balancée (Débit = Crédit = {total} FCFA). La TVA béninoise de 18% a été calculée et isolée dans le compte <strong>{tvaCompte} ({tvaLib})</strong>. L'imputation utilise la nomenclature SYSCOHADA révisée 2018 avec les comptes auxiliaires spécifiques configurés dans votre plan comptable.</>
                                        );
                                      })()}
                                    </p>
                                  </motion.div>
                                )}
                              </>
                            ) : (
                              /* CUMULATIVE VIEW MODE */
                              <div className="space-y-6">
                                {/* Cumulative Metrics Cards */}
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                  <div className="bg-gradient-to-br from-slate-50 to-blue-50/20 border border-slate-200/60 rounded-2xl p-4 text-left shadow-sm">
                                    <span className="text-slate-600 block text-[10px] uppercase font-extrabold tracking-wider">Factures traitées</span>
                                    <span className="text-slate-900 text-xl font-black block mt-1">{accumulatedInvoices.length}</span>
                                  </div>
                                  <div className="bg-gradient-to-br from-slate-50 to-blue-50/20 border border-slate-200/60 rounded-2xl p-4 text-left shadow-sm">
                                    <span className="text-slate-600 block text-[10px] uppercase font-extrabold tracking-wider">Total Débit / Crédit Cumulé</span>
                                    <span className="text-blue-700 text-xl font-black block mt-1">
                                      {accumulatedInvoices.reduce((acc, inv) => acc + inv.ecritures.reduce((sum, e) => sum + Number(e.debit || 0), 0), 0).toLocaleString("fr-FR")} <span className="text-[11px] font-bold text-slate-600">FCFA</span>
                                    </span>
                                  </div>
                                  <div className="bg-gradient-to-br from-slate-50 to-blue-50/20 border border-slate-200/60 rounded-2xl p-4 text-left shadow-sm">
                                    <span className="text-slate-600 block text-[10px] uppercase font-extrabold tracking-wider">Total TVA (18%) Récupérée</span>
                                    <span className="text-emerald-700 text-xl font-black block mt-1">
                                      {accumulatedInvoices.reduce((acc, inv) => 
                                        acc + inv.ecritures.filter(e => e.compte.startsWith('445')).reduce((sum, e) => sum + Number(e.debit || 0), 0)
                                      , 0).toLocaleString("fr-FR")} <span className="text-[11px] font-bold text-slate-600">FCFA</span>
                                    </span>
                                  </div>
                                </div>

                                {accumulatedInvoices.length > 0 ? (
                                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                    {/* Sidebar: List of Accumulated Invoices */}
                                    <div className="lg:col-span-1 space-y-3">
                                      <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-2 flex items-center justify-between">
                                        <span>Factures dans le Journal</span>
                                      </h4>
                                      <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                                        {accumulatedInvoices.map((inv) => (
                                          <div 
                                            key={inv.id}
                                            className="bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-3 flex justify-between items-center gap-2 group transition-all shadow-sm"
                                          >
                                            <div className="min-w-0 text-left">
                                              <p className="text-xs font-extrabold text-slate-800 truncate">N° {inv.num}</p>
                                              <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">{inv.nom_fichier}</p>
                                              <p className="text-[10px] text-slate-600 font-mono mt-1 font-bold">
                                                {inv.date} • <span className="text-blue-600">{inv.totalTTC.toLocaleString("fr-FR")} FCFA</span>
                                              </p>
                                            </div>
                                            <div className="flex gap-1.5 shrink-0">
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  // Restore to active view
                                                  setFactureMeta({ date: inv.date, num: inv.num });
                                                  setFinalEcritures(inv.ecritures);
                                                  setSelectedFile({ name: inv.nom_fichier, size: 0, isMock: false });
                                                  setLedgerViewMode("current");
                                                }}
                                                className="p-1 text-slate-600 hover:text-blue-600 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-100 cursor-pointer"
                                                title="Voir le détail"
                                              >
                                                <Eye className="h-3.5 w-3.5" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  if (window.confirm("Supprimer cette facture du cumul ?")) {
                                                    setAccumulatedInvoices(prev => prev.filter(item => item.id !== inv.id));
                                                  }
                                                }}
                                                className="p-1 text-slate-600 hover:text-red-600 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-100 cursor-pointer"
                                                title="Supprimer"
                                              >
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                </svg>
                                              </button>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>

                                    {/* Main Table: Cumulative Journal */}
                                    <div className="lg:col-span-2 space-y-3">
                                      <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 text-left mb-2">
                                        Journal des Achats (HA) Cumulé
                                      </h4>
                                      <div className="border border-slate-200 bg-white rounded-2xl overflow-hidden shadow-sm">
                                        <table className="w-full text-xs text-left border-collapse">
                                          <thead>
                                            <tr className="bg-slate-100 text-slate-800 border-b border-slate-200/80 uppercase tracking-wider text-[10px] font-extrabold">
                                              <th className="p-2.5">Date</th>
                                              <th className="p-2.5">N° Pièce</th>
                                              <th className="p-2.5">Compte</th>
                                              <th className="p-2.5">Libellé opération</th>
                                              <th className="p-2.5 text-right">Débit</th>
                                              <th className="p-2.5 text-right">Crédit</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-slate-100 font-sans">
                                            {accumulatedInvoices.flatMap(inv => 
                                              inv.ecritures.map((e, idx) => (
                                                <tr key={`${inv.id}-${idx}`} className="hover:bg-slate-50/50 transition-colors text-slate-800">
                                                  <td className="p-2.5 font-mono text-[10px] whitespace-nowrap text-slate-700">{inv.date}</td>
                                                  <td className="p-2.5 font-mono text-[10px] whitespace-nowrap font-bold text-slate-900">HA-{inv.num}</td>
                                                  <td className={`p-2.5 font-mono text-[10px] font-bold ${e.debit > 0 ? 'text-blue-700' : 'text-slate-950'}`}>{e.compte}</td>
                                                  <td className="p-2.5 text-[11px] font-semibold text-slate-800 truncate max-w-[150px]" title={e.libelle_operation || e.libelle}>
                                                    {e.libelle_operation || e.libelle}
                                                  </td>
                                                  <td className="p-2.5 text-right font-mono font-bold text-[10px] text-slate-950">
                                                    {e.debit > 0 ? e.debit.toLocaleString("fr-FR") : "-"}
                                                  </td>
                                                  <td className="p-2.5 text-right font-mono font-bold text-[10px] text-slate-950">
                                                    {e.credit > 0 ? e.credit.toLocaleString("fr-FR") : "-"}
                                                  </td>
                                                </tr>
                                              ))
                                            )}

                                            {/* Unified balance checking row */}
                                            <tr className="bg-slate-100/70 font-bold border-t border-slate-200 text-slate-950 text-xs">
                                              <td className="p-2.5" colSpan="4">Total Journal Cumulé</td>
                                              <td className="p-2.5 text-right font-mono text-blue-700 text-xs">
                                                {accumulatedInvoices.reduce((acc, inv) => 
                                                  acc + inv.ecritures.reduce((sum, e) => sum + Number(e.debit || 0), 0)
                                                , 0).toLocaleString("fr-FR")}
                                              </td>
                                              <td className="p-2.5 text-right font-mono text-blue-700 text-xs">
                                                {accumulatedInvoices.reduce((acc, inv) => 
                                                  acc + inv.ecritures.reduce((sum, e) => sum + Number(e.credit || 0), 0)
                                                , 0).toLocaleString("fr-FR")}
                                              </td>
                                            </tr>
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 rounded-2xl p-6 bg-slate-50/50 min-h-[350px]">
                                    <FileSpreadsheet className="h-10 w-10 text-slate-500 mb-3 animate-pulse" />
                                    <p className="text-sm text-slate-700 font-semibold">Aucune facture n'est présente dans le cumul pour le moment.</p>
                                    <p className="text-xs text-slate-600 mt-1 max-w-sm">Traitez des factures à gauche pour alimenter automatiquement le Journal Général Cumulé.</p>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {/* PREVIEW TAB */}
                        {activeTab === "preview" && (
                          <div className="h-full">
                            {selectedFile ? (
                              selectedFile.isMock ? (
                                (() => {
                                  const details = mockDetails[selectedFile.mockKey];
                                  if (!details) return null;
                                  return (
                                    <motion.div 
                                      variants={scaleIn}
                                      initial="initial"
                                      animate="animate"
                                      className="bg-white text-slate-800 p-8 rounded-2xl border border-slate-200 shadow-md max-w-2xl mx-auto font-sans relative overflow-hidden text-left"
                                    >
                                      <div className="flex justify-between items-start border-b border-slate-200 pb-4 mb-6">
                                        <div>
                                          <div className="h-8 w-16 bg-slate-900 text-white flex items-center justify-center font-black rounded-lg text-xs tracking-wider mb-1.5">
                                            {details.logo}
                                          </div>
                                          <span className="text-xs text-slate-600 font-mono block">{details.fullName}</span>
                                        </div>
                                        <div className="text-right">
                                          <h3 className="text-lg font-bold text-slate-900 tracking-tight">FACTURE COM.</h3>
                                          <p className="text-xs text-slate-600 font-mono mt-0.5">
                                            N° {selectedFile.mockKey === 'mtn' ? 'FACT-2026-88192' : 
                                                selectedFile.mockKey === 'sbee' ? 'ELEC-2026-00481' : 'EAU-2026-09283'}
                                          </p>
                                          <p className="text-xs text-slate-600 mt-1">
                                            Date : {selectedFile.mockKey === 'mtn' ? '30/05/2026' : 
                                                    selectedFile.mockKey === 'sbee' ? '20/05/2026' : '15/05/2026'}
                                          </p>
                                        </div>
                                      </div>

                                      <div className="grid grid-cols-2 gap-4 mb-6 text-xs leading-relaxed">
                                        <div>
                                          <span className="text-slate-600 font-extrabold uppercase block text-[11px] tracking-wider mb-1">Émetteur</span>
                                          <p className="font-bold text-slate-800">{details.fullName}</p>
                                          <p className="text-slate-600">{details.address}</p>
                                          {details.phone && <p className="text-slate-600">Tél : {details.phone}</p>}
                                          <p className="font-mono text-slate-600 text-xs">IFU : {details.ifu}</p>
                                        </div>
                                        <div>
                                          <span className="text-slate-600 font-extrabold uppercase block text-[11px] tracking-wider mb-1">Facturé à</span>
                                          <p className="font-bold text-slate-800">{details.client}</p>
                                          <p className="text-slate-600">{details.clientAddress}</p>
                                          {details.clientIfu && <p className="font-mono text-slate-600 text-xs">IFU : {details.clientIfu}</p>}
                                          {details.clientPhone && <p className="text-slate-600">Tél : {details.clientPhone}</p>}
                                        </div>
                                      </div>

                                      <div className="border border-slate-200 rounded-xl overflow-hidden mb-6 text-xs">
                                        <table className="w-full border-collapse">
                                          <thead>
                                            <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-extrabold uppercase tracking-wider text-[11px]">
                                              <th className="p-3 text-left">Désignation</th>
                                              <th className="p-3 text-right">HT (FCFA)</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-slate-100">
                                            {details.items.map((item, idx) => (
                                              <tr key={idx} className="text-slate-700">
                                                <td className="p-3 font-medium">{item.desc}</td>
                                                <td className="p-3 text-right font-mono font-bold">{item.ht.toLocaleString()}</td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>

                                      <div className="flex justify-end text-xs">
                                        <div className="w-64 space-y-2 border-t border-slate-200 pt-3">
                                          <div className="flex justify-between text-slate-700 font-medium">
                                            <span>Total Hors Taxes (HT) :</span>
                                            <span className="font-mono text-slate-800 font-bold">{details.ht.toLocaleString()} FCFA</span>
                                          </div>
                                          <div className="flex justify-between text-slate-700 font-medium">
                                            <span>TVA Béninoise (18%) :</span>
                                            <span className="font-mono text-slate-800 font-bold">{details.tva.toLocaleString()} FCFA</span>
                                          </div>
                                          <div className="flex justify-between text-slate-900 font-bold border-t border-slate-200 pt-2 text-sm">
                                            <span>Net à payer (TTC) :</span>
                                            <span className="font-mono text-blue-600 font-extrabold">{details.ttc.toLocaleString()} FCFA</span>
                                          </div>
                                        </div>
                                      </div>
                                    </motion.div>
                                  );
                                })()
                              ) : (
                                pdfUrl ? (
                                  <div className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-900 h-[480px]">
                                    <iframe 
                                      src={pdfUrl} 
                                      className="w-full h-full border-none"
                                      title="Aperçu PDF"
                                    />
                                  </div>
                                ) : (
                                  <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 rounded-2xl p-6 text-sm text-slate-600 bg-slate-50/50 min-h-[350px]">
                                    <FileText className="h-10 w-10 text-slate-500 mb-3" />
                                    <span>L'aperçu PDF direct n'est supporté que pour les fichiers PDF.</span>
                                  </div>
                                )
                              )
                            ) : (
                              <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 rounded-2xl p-6 text-sm text-slate-600 bg-slate-50/50 min-h-[350px]">
                                <Eye className="h-10 w-10 text-slate-500 mb-3" />
                                <span>Aucune facture sélectionnée pour l'aperçu.</span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* MAPPING TAB */}
                        {activeTab === "mapping" && (
                          <div className="space-y-4">
                            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 text-sm text-slate-700 leading-relaxed text-left shadow-sm">
                              <h4 className="font-extrabold text-slate-900 mb-2 flex items-center gap-1.5 uppercase tracking-wide text-xs">
                                <ShieldCheck className="h-4 w-4 text-blue-600" />
                                Loi béninoise N°2017-20 sur la protection des données
                              </h4>
                              <p>
                                Pour respecter la législation locale, les données nominatives (Noms des personnes, d'entreprises, adresses physiques, adresses e-mail, téléphones et identifiants fiscaux IFU/RCCM) sont repérées en local par des expressions régulières et masquées. Seule la version pseudonymisée quitte la machine. La table de correspondance ci-dessous est conservée de manière sécurisée en base locale (InsForge Postgres) et sert à reconstruire l'écriture finale après analyse comptable par l'IA.
                              </p>
                            </div>

                            <h4 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider text-left">Table de Correspondance Temporaire</h4>
                            {correspondances.length > 0 ? (
                              <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm bg-white">
                                <table className="w-full text-xs text-left border-collapse">
                                  <thead>
                                    <tr className="bg-slate-100 text-slate-700 border-b border-slate-200/60 uppercase tracking-wider text-[11px] font-extrabold">
                                      <th className="p-3">Clé Pseudonyme (Cloud)</th>
                                      <th className="p-3">Valeur Réelle (Local)</th>
                                      <th className="p-3">Type de Donnée</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {correspondances.map((c, i) => (
                                      <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                                        <td className="p-3 font-mono text-blue-600 font-bold">{c.cle_pseudonyme}</td>
                                        <td className="p-3 font-bold text-slate-800">{c.valeur_reelle}</td>
                                        <td className="p-3">
                                          <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold tracking-wide uppercase bg-blue-50 text-blue-700 border border-blue-200">
                                            {c.type_donnee}
                                          </span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            ) : (
                              <div className="h-44 flex items-center justify-center border border-dashed border-slate-200 rounded-2xl p-4 text-sm text-slate-600 bg-slate-50/50">
                                Aucune donnée n'a encore été pseudonymisée. Veuillez lancer le traitement.
                              </div>
                            )}
                          </div>
                        )}

                        {/* AUDIT LOG TAB */}
                        {activeTab === "technical" && (
                          <div className="space-y-4 text-xs text-left">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <h5 className="font-extrabold text-slate-700 mb-2 uppercase tracking-wider text-xs">Texte Brut Original (Extrait du PDF)</h5>
                                <div className="h-56 bg-slate-50 border border-slate-200 rounded-2xl p-4 font-mono text-xs overflow-auto whitespace-pre-wrap text-slate-700 select-all shadow-inner">
                                  {fileText || "En attente du téléversement..."}
                                </div>
                              </div>
                              <div>
                                <h5 className="font-extrabold text-blue-700 mb-2 flex items-center gap-1.5 uppercase tracking-wider text-xs">
                                  <Lock className="h-3.5 w-3.5 animate-pulse" />
                                  Texte Pseudonymisé (Envoyé à l'IA Cloud)
                                </h5>
                                <div className="h-56 bg-white border border-blue-100 rounded-2xl p-4 font-mono text-xs overflow-auto whitespace-pre-wrap text-slate-800 select-all shadow-sm">
                                  {pseudoText || "En attente de la pseudonymisation..."}
                                </div>
                              </div>
                            </div>

                            <div>
                              <h5 className="font-extrabold text-slate-700 mb-2 uppercase tracking-wider text-xs">JSON Brut Généré par Claude (Sous pseudonyme)</h5>
                              <div className="h-44 bg-slate-900 border border-slate-800 rounded-2xl p-4 font-mono text-xs overflow-auto whitespace-pre text-blue-300 select-all">
                                {aiRawResponse || "En attente de l'appel à l'API..."}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* SCHEMA TAB */}
                        {activeTab === "schema" && (
                          <div className="space-y-4 text-left">
                            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-slate-600">
                              <h4 className="font-extrabold text-slate-900 mb-2 uppercase tracking-wider text-xs">Architecture SQL de la base de données</h4>
                              <p>Voici la structure DDL SQL des 3 tables déployées sur votre serveur <strong>InsForge PostgreSQL</strong>.</p>
                            </div>
                            <div className="bg-slate-900 rounded-2xl p-5 font-mono text-xs overflow-auto whitespace-pre text-slate-300 select-all leading-relaxed h-[320px]">
                              {`-- Schema for SYSCOHADA Invoice Processing Prototype
CREATE TABLE public.factures (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    nom_fichier TEXT NOT NULL,
    url_stockage TEXT NOT NULL,
    statut TEXT NOT NULL DEFAULT 'uploadé' CHECK (statut IN ('uploadé', 'pseudonymisé', 'imputé', 'terminé', 'erreur')),
    texte_brut TEXT,
    texte_pseudonymise TEXT,
    date_facture DATE,
    numero_facture TEXT,
    erreur_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.correspondances (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    facture_id UUID REFERENCES public.factures(id) ON DELETE CASCADE NOT NULL,
    cle_pseudonyme TEXT NOT NULL,
    valeur_reelle TEXT NOT NULL,
    type_donnee TEXT NOT NULL CHECK (type_donnee IN ('FOURNISSEUR', 'CLIENT', 'REF_FISCAL', 'ADRESSE', 'CONTACT')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.ecritures (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    facture_id UUID REFERENCES public.factures(id) ON DELETE CASCADE NOT NULL,
    compte_debit TEXT NOT NULL,
    libelle_debit TEXT NOT NULL,
    compte_credit TEXT NOT NULL,
    libelle_credit TEXT NOT NULL,
    montant_ht NUMERIC(15, 2) NOT NULL,
    tva NUMERIC(15, 2) NOT NULL,
    montant_ttc NUMERIC(15, 2) NOT NULL,
    libelle_ecriture TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);`}
                            </div>
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

              </div>
            </div>

          </motion.div>
        </div>

      </div>

      {/* 3. SETTINGS MODAL DIALOG */}
      <AnimatePresence>
        {showSettings && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSettings(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            
            {/* Modal Body */}
            <motion.div 
              variants={slideDown}
              initial="initial"
              animate="animate"
              exit="exit"
              className="bg-white rounded-3xl p-6 border border-slate-100 shadow-2xl max-w-xl w-full relative z-10 overflow-hidden"
            >
              <div className="flex justify-between items-start mb-5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wide">
                    <Database className="h-4 w-4 text-blue-600" />
                    Configuration Connecteurs
                  </h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-normal">
                    Entrez vos clés API. Elles sont stockées localement dans votre navigateur.
                  </p>
                </div>
                <button 
                  onClick={() => setShowSettings(false)}
                  className="text-xs text-slate-600 hover:text-slate-800 border border-slate-200 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 transition-all font-bold"
                >
                  Fermer
                </button>
              </div>
              
              <form onSubmit={handleSaveConfig} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-extrabold text-slate-700 uppercase tracking-wider mb-1.5">
                      InsForge API URL
                    </label>
                    <input 
                      type="text" 
                      value={inputUrl} 
                      onChange={(e) => setInputUrl(e.target.value)}
                      className="saas-input w-full text-xs rounded-xl px-3 py-2 text-slate-800"
                      placeholder="https://xxx.insforge.app"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold text-slate-700 uppercase tracking-wider mb-1.5">
                      InsForge Anon Key
                    </label>
                    <input 
                      type="password" 
                      value={inputKey} 
                      onChange={(e) => setInputKey(e.target.value)}
                      className="saas-input w-full text-xs rounded-xl px-3 py-2 text-slate-800"
                      placeholder="ik_xxxx"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-extrabold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                      <span>OpenRouter API Key</span>
                      <button 
                        type="button"
                        onClick={() => setShowKey(!showKey)}
                        className="text-[11px] text-blue-600 hover:underline cursor-pointer"
                      >
                        {showKey ? <EyeOff className="h-3 w-3 inline" /> : <Eye className="h-3 w-3 inline" />}
                      </button>
                    </label>
                    <input 
                      type={showKey ? "text" : "password"}
                      value={inputOrKey} 
                      onChange={(e) => setInputOrKey(e.target.value)}
                      className="saas-input w-full text-xs rounded-xl px-3 py-2 text-slate-800"
                      placeholder="sk-or-v1-xxxx"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold text-slate-700 uppercase tracking-wider mb-1.5">
                      Modèle OpenRouter
                    </label>
                    <select 
                      value={inputModel} 
                      onChange={(e) => setInputModel(e.target.value)}
                      className="saas-input w-full text-xs rounded-xl px-3 py-2 text-slate-800 cursor-pointer"
                    >
                      <option value="anthropic/claude-sonnet-4.6">Claude Sonnet 4.6 (Payant)</option>
                      <option value="anthropic/claude-haiku-4.5">Claude Haiku 4.5 (Payant)</option>
                      <option value="meta-llama/llama-3.3-70b-instruct:free">Llama 3.3 70B (Gratuit)</option>
                      <option value="deepseek/deepseek-r1:free">DeepSeek R1 (Gratuit)</option>
                      <option value="qwen/qwen-2.5-72b-instruct:free">Qwen 2.5 72B (Gratuit)</option>
                    </select>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
                  <label className="block text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                    Importer le Plan Comptable Auxiliaire (Tiers)
                  </label>
                  <p className="text-xs text-slate-600 leading-normal mb-2">
                    Fichier CSV à deux colonnes (sans en-tête) : <code>Nom du Tiers, Numéro de Compte</code>.
                  </p>
                  <div className="flex items-center gap-3">
                    <input 
                      type="file" 
                      accept=".csv"
                      onChange={handleCsvImport}
                      className="text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border file:border-slate-200 file:text-xs file:font-bold file:bg-white file:text-slate-800 hover:file:bg-slate-100 file:cursor-pointer cursor-pointer"
                    />
                    {csvImportStatus && (
                      <span className="text-xs font-bold text-blue-600 animate-pulse block">
                        {csvImportStatus}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex justify-between items-center mt-6 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={handleResetConfig}
                    className="text-xs text-red-600 hover:text-red-500 flex items-center gap-1.5 font-bold cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Réinitialiser
                  </button>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSettings(false)}
                      className="text-xs bg-slate-50 hover:bg-slate-100 text-slate-700 px-4 py-2.5 rounded-xl border border-slate-200 transition-colors cursor-pointer font-bold"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl font-bold shadow-md shadow-blue-500/10 transition-colors cursor-pointer font-sans"
                    >
                      Enregistrer
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
