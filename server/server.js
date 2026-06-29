import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import app from './src/app.js';
import { initFeatureFlags } from './src/config/featureFlags.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load dotenv from the parent folder (project root)
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const PORT = process.env.PORT || 4000;

// Initialize feature flags by checking upstream API version before launching the server
try {
  await initFeatureFlags();
} catch (error) {
  console.warn('Warning: Failed to fetch upstream version at startup. Using default feature flags.', error.message);
}

app.listen(PORT, () => {
  console.log(`BFF Server running on http://localhost:${PORT}`);
});
