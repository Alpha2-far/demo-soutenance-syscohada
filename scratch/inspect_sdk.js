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

console.log("InsForge keys:", Object.keys(insforge));
console.log("database keys:", Object.keys(insforge.database));
