import { createClient } from "@insforge/sdk";

// Helper check for browser env
const isBrowser = typeof window !== 'undefined';

// Read configuration with precedence: localStorage -> Import Meta Env -> Hardcoded Linked project keys
export const getInsForgeConfig = () => {
  const customUrl = isBrowser ? localStorage.getItem('INSFORGE_URL') : null;
  const customKey = isBrowser ? localStorage.getItem('INSFORGE_ANON_KEY') : null;

  return {
    baseUrl: customUrl || import.meta.env.VITE_INSFORGE_URL || "https://eaeff7hc.us-east.insforge.app",
    anonKey: customKey || import.meta.env.VITE_INSFORGE_ANON_KEY || "ik_e8bb998095dddbe037c912955fbe7a11"
  };
};

const config = getInsForgeConfig();

export const insforge = createClient({
  baseUrl: config.baseUrl,
  anonKey: config.anonKey
});

export function saveInsForgeConfig(url, key) {
  if (isBrowser) {
    if (url) localStorage.setItem('INSFORGE_URL', url.trim());
    if (key) localStorage.setItem('INSFORGE_ANON_KEY', key.trim());
    window.location.reload(); // Reload to re-initialize client with new configs
  }
}

export function resetInsForgeConfig() {
  if (isBrowser) {
    localStorage.removeItem('INSFORGE_URL');
    localStorage.removeItem('INSFORGE_ANON_KEY');
    window.location.reload();
  }
}
