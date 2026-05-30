import { createClient } from '@insforge/sdk';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env.local') });

const url = process.env.VITE_INSFORGE_URL;
const key = process.env.VITE_INSFORGE_ANON_KEY;

const insforge = createClient({
  baseUrl: url,
  anonKey: key,
});

async function run() {
  console.log("Checking if plan_auxiliaire table exists...");
  try {
    const { data, error } = await insforge.database
      .from('plan_auxiliaire')
      .select('*')
      .limit(1);
      
    if (error) {
      console.log("Table plan_auxiliaire does not exist or error:", error.message);
    } else {
      console.log("Table plan_auxiliaire exists! Data:", data);
    }
  } catch (err) {
    console.error("Catch error:", err);
  }
}

run().catch(console.error);
