import { readFile } from 'node:fs/promises';
import { createMatcher } from '../src/lib/server/workloadVectors.js';

const profiles = JSON.parse(await readFile(new URL('../src/lib/semantic/workloads.json', import.meta.url), 'utf8'));
const match = createMatcher(profiles, async (...args) => {
    try {
        const response = await fetch(...args);
        if (!response.ok) throw new Error('Ollama returned HTTP ' + response.status);
        return response;
    } catch (error) {
        console.error('Check local Ollama and embeddinggemma.', error.message);
        process.exitCode = 1;
        throw error;
    }
});
for (const phrase of ['composing symphonies', 'drafting residential floor plans', 'intraday stock trading', 'unrelated nonsense']) {
    const key = await match(phrase);
    if (process.exitCode) break;
    console.log(phrase, '=>', key || 'no suggestion');
}
