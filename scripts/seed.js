import { loadConfig } from '../src/server/config.js';
import { seedDemoWorkspace } from '../src/server/db/seed.js';
import { JsonStore } from '../src/server/db/store.js';

async function main() {
  const config = loadConfig();
  const store = new JsonStore(config.dbPath);
  await store.init();
  await seedDemoWorkspace(store);
  console.log(`Seeded SprintPulse database at ${config.dbPath}`);
  console.log('Demo account: asad@sprintpulse.dev / demo1234');
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
