// node scripts/add-found.mjs new.json   Merges events found by the daily web search into found.json.
// new.json holds a list of events, or {"events": [...]}. Sending an event again updates it.
import { readFile, writeFile } from 'node:fs/promises';
import { fromClaude } from './found.mjs';
const file = new URL('../found.json', import.meta.url), input = JSON.parse(await readFile(process.argv[2], 'utf8')), list = Array.isArray(input) ? input : input.events;
if (!Array.isArray(list)) throw new Error('Expected a list of events');
const old = JSON.parse(await readFile(file, 'utf8').catch(e => { if (e.code === 'ENOENT') return '[]'; throw e; }));
const all = new Map(old.map(e => [e.id, e])), skipped = [];
for (const x of list) { const e = x && fromClaude(x); if (e) all.set(e.id, e); else skipped.push(String(x?.name)); }
const today = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
const keep = [...all.values()].filter(e => !(e.deadline || e.starts) || (e.deadline || e.starts) >= today).sort((a, b) => a.id < b.id ? -1 : 1);
await writeFile(file, JSON.stringify(keep, null, 1) + '\n');
console.log(`${keep.length} events in found.json.${skipped.length ? ` Skipped, no usable link or region: ${skipped.join(', ')}` : ''}`);
