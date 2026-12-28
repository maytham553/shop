import { readConfig } from '../src/config.ts';
import { connect, runMigrations } from '../src/db/index.ts';
import { addSampleData } from './sample-data.ts';

const db = connect(readConfig(process.env).DATABASE_URL);
await runMigrations(db);
await addSampleData(db);
await db.$client.end();
