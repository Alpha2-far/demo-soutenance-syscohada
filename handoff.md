# Technical Handoff Document - SYSCOHADA AI Accounting

This handoff document details the current state, architecture, and file structure of the **SYSCOHADA AI Accounting** project (referred to in handoff context specifications as Micro-LMS). It serves as a comprehensive reference for any AI developer to resume development instantly without friction.

---

## 1. Project Overview & Tech Stack

### Purpose
The project is a secure, automated bookkeeping assistant for accounting firms in Benin and the OHADA zone. It parses invoices (PDF or text), pseudonymizes sensitive data locally to comply with Benin's personal data protection law (Loi N°2017-20), uses a Cloud LLM to impute journal entries under the SYSCOHADA revised 2018 framework, restores real names locally, maps specific auxiliary accounts imported by the firm, and consolidates the results into a cumulative general ledger for CSV export.

### Tech Stack
- **Frontend Core**: React 18, Vite 6, JavaScript (ES6+).
- **Styling**: Tailwind CSS v4, Lucide React (icons), Canvas Confetti.
- **Animations**: Framer Motion (spring physics, micro-interactions).
- **Local PDF Processing**: `pdf.js` via CDN for client-side text extraction.
- **Database & Storage**: InsForge SDK (built on PostgreSQL and object storage).
- **Background Jobs**: Trigger.dev v3 (asynchronous pipeline processing).
- **AI Engine**: OpenRouter API (Claude 3.5 Sonnet / Llama 3.3).

---

## 2. Architecture & File Tree

### Source Tree (`src/`)

```text
src/
├── assets/
│   └── (static assets and icons)
├── lib/
│   ├── insforgeClient.js     # InsForge database and storage wrapper
│   └── pseudonymizer.js      # Local regex-based PII masking & restoration
├── trigger/
│   └── syscohada-pipeline.ts # Trigger.dev background worker task
├── App.css                   # Custom global animations
├── App.jsx                   # Main dashboard view, state, and handlers
├── index.css                 # Tailwind directives and typography selector
└── main.jsx                  # React application entry point
```

### Key Modules & Files

#### 1. [App.jsx](file:///C:/Users/Farel%20VIAHO/Desktop/Demo_soutenance/src/App.jsx)
Main coordinator. Manages state for:
- Uploaded file parsing and raw text extraction.
- Stepper progress state (Step 1: Upload, Step 2: Pseudonymize, Step 3: AI, Step 4: Restore).
- Auxiliary accounts plan (`PLAN_AUXILIAIRE` in LocalStorage or `plan_auxiliaire` in DB).
- Multi-invoice accumulation (`accumulatedInvoices` state and LocalStorage cache).
- Selected view mode: Current Active Invoice vs. Cumulative General Ledger.

#### 2. [pseudonymizer.js](file:///C:/Users/Farel%20VIAHO/Desktop/Demo_soutenance/src/lib/pseudonymizer.js)
Contains:
- `pseudonymizeInvoiceText(text)`: Runs regular expressions to detect and substitute Names, Addresses, Phones, and Tax Identifiers (IFU/RCCM) with placeholders like `FOURNISSEUR_001`, `ADRESSE_002`, etc.
- `restoreRealData(simulatedResponse, correspondances)`: Re-injects masked real values back into the JSON journal entries returned by the AI before database saving.

#### 3. [insforgeClient.js](file:///C:/Users/Farel%20VIAHO/Desktop/Demo_soutenance/src/lib/insforgeClient.js)
Initializes connection to the PostgreSQL database and Storage bucket on the InsForge platform using local storage API keys fallback.

#### 4. [syscohada-pipeline.ts](file:///C:/Users/Farel%20VIAHO/Desktop/Demo_soutenance/src/trigger/syscohada-pipeline.ts)
Offline pipeline task for Trigger.dev. Repeats database-level transformations for asynchronous workloads.

#### 5. [index.html](file:///C:/Users/Farel%20VIAHO/Desktop/Demo_soutenance/index.html)
Initializes third-party resources:
- `pdf.js` libraries for client-side text parsing.
- Google Fonts (Outfit & Inter) via link tags.
- Inline CSS failsafe block to force uniform typeface rendering across all HTML elements.

---

## 3. Database Schema

The database relies on three main relational tables:
1. `factures`: Stores uploaded files, public URL, raw text, masked text, and pipeline status.
2. `correspondances`: Links `facture_id` to key-value pairs of masked items (`cle_pseudonyme`, `valeur_reelle`, `type_donnee`).
3. `ecritures`: Stores isolated double-entry lines (compte, libelle, debit, credit, libelle_operation).
4. `plan_auxiliaire`: Stores matching rules (`nom_tiers`, `num_compte`) imported by the firm.

---

## 4. Current State & Next Steps

### Functionalities Finalized
- **PII Masking**: Secure regex replacement prevents sensitive metadata from leaving the client.
- **SYSCOHADA AI Call**: Prompts OpenRouter LLMs to return strict JSON structures representing balanced accounting lines.
- **Plan Comptable Auxiliaire**: Dynamically checks the cabinet's chart of accounts, replacing generic `401`/`411` accounts with specific sub-accounts (e.g. `4011111132` for MTN) using context prompts.
- **CSV Importer**: Configuration panel allows uploading custom CSV lists of tiers and accounts.
- **Multi-Invoice Accumulation**: Supports processing multiple invoices, displaying a unified general ledger, re-inspecting or deleting historical invoices, and bulk-exporting the consolidated journal.
- **Unified Branding**: Unified logo using the same asset as `favicon.svg` to establish consistent visual style.
- **Database Schema Alignment**: Relational schema on InsForge PostgreSQL has been migrated to match the modern double-entry journal layout (`compte`, `libelle`, `debit`, `credit`, `libelle_operation`), resolving the previous postgREST schema cache lookup mismatch.
- **Mobile Responsiveness**: UI adapts seamlessly to mobile screens. The left sidebar collapses into an overlay drawer container with premium spring physics transitions (`framer-motion`), toggleable via a hamburger menu in the top header.

### Outstanding Work & Technical Debt
- **OCR Support**: Only textual PDFs can currently be parsed by pdf.js. Scanned or image-based PDFs require integrating an OCR engine (e.g. Tesseract.js or Cloud OCR APIs).
- **Asynchronous Sync**: Currently, plan mapping and reassociation are fully computed client-side in the React application. The background task (`syscohada-pipeline.ts`) does not fully mirror local storage auxiliary accounts plan fallbacks.
- **API Key Security**: API keys are currently held in state/LocalStorage for presentation purposes. In production, these should be hidden behind server-side middleware endpoints.

