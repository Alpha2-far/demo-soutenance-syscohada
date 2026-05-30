import { createClient } from '@insforge/sdk';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env.local') });

const url = process.env.VITE_INSFORGE_URL || "https://eaeff7hc.us-east.insforge.app";
const key = process.env.VITE_INSFORGE_ANON_KEY || "ik_e8bb998095dddbe037c912955fbe7a11";

const insforge = createClient({
  baseUrl: url,
  anonKey: key,
});

async function run() {
  console.log("Connecting to database using InsForge SDK at:", url);
  
  // Get last invoice
  const { data: factures, error: fErr } = await insforge.database
    .from('factures')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(3);
    
  if (fErr) {
    console.error("Error fetching factures:", fErr);
    process.exit(1);
  }
  
  console.log("\n--- LAST INVOICES ---");
  factures.forEach((f, idx) => {
    console.log(`\nInvoice [${idx}]: id=${f.id}, nom=${f.nom_fichier}, status=${f.statut}`);
    console.log("Date:", f.date_facture, "Num:", f.numero_facture);
    console.log("Raw AI Response:", f.erreur_message);
  });

  // Get last scriptures
  const { data: ecritures, error: eErr } = await insforge.database
    .from('ecritures')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(10);
    
  if (eErr) {
    console.error("Error fetching ecritures:", eErr);
    process.exit(1);
  }
  
  console.log("\n--- LAST SCRIPTURES ---");
  ecritures.forEach((e) => {
    console.log(`Scripture: id=${e.id}, facture_id=${e.facture_id}`);
    console.log(`  Debit:  ${e.compte_debit} (${e.libelle_debit}) - HT=${e.montant_ht}, TVA=${e.tva}`);
    console.log(`  Credit: ${e.compte_credit} (${e.libelle_credit}) - TTC=${e.montant_ttc}`);
    console.log(`  Libelle: ${e.libelle_ecriture}`);
  });
}

run().catch(console.error);
