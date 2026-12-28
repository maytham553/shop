import { readConfig } from '../src/config.ts';
import { connect, runMigrations } from '../src/db/index.ts';
import { configuredStorage } from '../src/pictures/configured.ts';
import { addSampleData } from './sample-data.ts';

const config = readConfig(process.env);
const db = connect(config.DATABASE_URL);
await runMigrations(db);
await addSampleData(db, configuredStorage(config), config.OWNER_EMAIL);
await db.$client.end();
