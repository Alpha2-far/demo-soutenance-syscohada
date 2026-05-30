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
  const { data, error } = await insforge.database
    .from('ecritures')
    .select('*')
    .limit(1);
  if (error) {
    console.error(error);
  } else {
    console.log("Columns of ecritures:", data.length > 0 ? Object.keys(data[0]) : "No data");
  }
}
run();
