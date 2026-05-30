# PROJET : Prototype Soutenance ESM - Outil IA Comptabilité SYSCOHADA

Ce document répertorie le contexte, les objectifs et les spécifications techniques du prototype développé pour la soutenance de Licence 3 en Entrepreneuriat à l'École Supérieure de Management de Cotonou (Bénin) par **Farel VIAHO**, fondateur de ON AGENCY.

## Thème du mémoire
> **"L'intégration de l'intelligence artificielle comme outil de réduction de la charge opérationnelle dans les cabinets d'expertise comptable au Bénin."**

Le prototype illustre de manière concrète deux apports originaux du mémoire :
1. **Le dispositif de pseudonymisation** (Section 5.2 du mémoire) : respect de la Loi n°2017-20 sur la protection des données personnelles au Bénin.
2. **L'opportunité d'outils calibrés pour le référentiel SYSCOHADA** (Section 5.3 du mémoire) : adaptation de l'IA aux spécificités comptables d'Afrique de l'Ouest (SYSCOHADA révisé 2018).

---

## Objectifs du prototype
Démontrer en soutenance qu'un outil IA peut :
1. Prendre une facture PDF commerciale en entrée.
2. Pseudonymiser les données sensibles localement avant tout envoi externe.
3. Générer automatiquement les écritures comptables selon le **Plan Comptable Général OHADA (SYSCOHADA révisé 2018)** avec la TVA béninoise (18%).
4. Réassocier les données réelles et afficher les écritures dans une interface épurée avec export CSV.

---

## Stack Technique
- **Frontend** : React + Vite + Tailwind CSS v4 (Design premium, vert accent `#0B7B5C`, blanc et gris foncé).
- **Backend** : Supabase (Database postgres + Storage pour les fichiers PDF).
- **Orchestration** : Trigger.dev v3 (Pipeline de traitement asynchrone compilé dans `/trigger`).
- **OCR** : `pdf-parse` (Extraction de texte brut en Node.js dans le pipeline).
- **IA** : Claude 3.5 Sonnet (API Anthropic) via SDK.
- **Déploiement** : Vercel.

---

## Pipeline en 4 Étapes

```
[ Facture PDF ]
       │
       ▼
┌──────────────┐
│  1. Upload   │ ──► Stockage dans Supabase Storage
└──────────────┘
       │
       ▼
┌──────────────┐
│  2. Pseudo   │ ──► Extraction texte (pdf-parse) & anonymisation des IFU,
└──────────────┘     RCCM, noms et adresses. Table de correspondance stockée.
       │
       ▼
┌──────────────┐
│  3. Claude   │ ──► Envoi du texte pseudonymisé à Claude 3.5 Sonnet avec
└──────────────┘     le system prompt expert SYSCOHADA (TVA 18%).
       │
       ▼
┌──────────────┐
│  4. Restore  │ ──► Réassociation des données réelles et insertion en DB.
└──────────────┘     Affichage dans l'interface et possibilité d'export CSV.
```

---

## Schéma des Tables Supabase

### Table `factures`
Stocke les métadonnées et le statut de traitement de chaque facture.
- `id` (UUID, PK)
- `nom_fichier` (TEXT)
- `url_stockage` (TEXT)
- `statut` (TEXT : `uploadé`, `pseudonymisé`, `imputé`, `terminé`, `erreur`)
- `texte_brut` (TEXT)
- `texte_pseudonymise` (TEXT)
- `date_facture` (DATE)
- `numero_facture` (TEXT)
- `created_at` (TIMESTAMP)

### Table `correspondances`
Stocke la table de correspondance nécessaire à la réassociation.
- `id` (UUID, PK)
- `facture_id` (UUID, FK)
- `cle_pseudonyme` (TEXT, e.g. `FOURNISSEUR_001`)
- `valeur_reelle` (TEXT, e.g. `ON AGENCY`)
- `type_donnee` (TEXT : `FOURNISSEUR`, `CLIENT`, `REF_FISCAL`, `ADRESSE`, `CONTACT`)

### Table `ecritures`
Stocke les lignes d'écritures SYSCOHADA réassociées.
- `id` (UUID, PK)
- `facture_id` (UUID, FK)
- `compte_debit` (TEXT, e.g. `601`)
- `libelle_debit` (TEXT)
- `compte_credit` (TEXT, e.g. `401`)
- `libelle_credit` (TEXT)
- `montant_ht` (NUMERIC)
- `tva` (NUMERIC, 18%)
- `montant_ttc` (NUMERIC)
- `libelle_ecriture` (TEXT)
