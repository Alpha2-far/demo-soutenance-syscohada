import fs from 'fs';
import path from 'path';

const searchDir = '.';
const ignoreDirs = ['node_modules', '.git', 'dist', '.trigger', '.insforge'];

function search(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      if (!ignoreDirs.includes(file)) {
        search(fullPath);
      }
    } else {
      if (file.endsWith('.js') || file.endsWith('.ts') || file.endsWith('.env') || file.endsWith('.json')) {
        const content = fs.readFileSync(fullPath, 'utf8');
        if (content.includes('postgres') || content.includes('DATABASE_URL') || content.includes('postgresql:')) {
          console.log(`Found in: ${fullPath}`);
        }
      }
    }
  }
}

console.log("Searching for database connection strings...");
search(searchDir);
