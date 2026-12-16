import { MongoClient } from 'mongodb';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { homedir } from 'node:os';
import { collect, html } from './search-report-lib.mjs';

const days = Number(process.argv[2] || 7);
if (!Number.isInteger(days) || days < 1 || days > 30) throw new Error('Choose a period from 1 to 30 days');
if (!process.env.MONGODB_URI) throw new Error('Load MONGODB_URI with --env-file');
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
try {
    const db = client.db(process.env.MONGODB_DB || 'gorevive');
    const until = new Date();
    const report = await collect(db.collection('search_events_v1'), new Date(+until - days * 86400000), until);
    console.table([report.total]);
    const file = resolve(homedir(), 'GoRevive-search-' + Date.now() + '.html');
    await writeFile(file, html(report, days, until), { flag: 'wx', mode: 0o600 });
    console.log('Open ' + file);
} finally {
    await client.close();
}
