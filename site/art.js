// Every pass gets its own artwork: a small grid of shapes chosen from the event's id, coloured by its topic.
const PALETTES = { // ground, text, then two shape colours
  blue: ['#2b3bff', '#ffffff', '#ff9ed2', '#ffd84a'], orange: ['#ff6a33', '#1c0c04', '#ffe0cf', '#2b1bd6'], yellow: ['#ffd02e', '#1a1503', '#ff5a26', '#1a1503'],
  forest: ['#00664a', '#ffffff', '#c3f277', '#ffd02e'], pink: ['#ffa3ce', '#2a0718', '#c4104f', '#ffffff'], lilac: ['#c9c3ff', '#150f3a', '#2b3bff', '#ff5a26'],
  black: ['#26242e', '#ffffff', '#ff5b4d', '#f2efe9'], lime: ['#bdee63', '#132004', '#00664a', '#ffffff'], red: ['#cf2314', '#ffffff', '#ffc2a8', '#ffd02e']
};
const BY_TOPIC = { Health: 'pink', Fintech: 'forest', Web3: 'yellow', Security: 'black', Climate: 'lime', Hardware: 'lilac', Space: 'black', Education: 'yellow', Voice: 'pink', Web: 'orange', Mobile: 'orange', Cloud: 'lilac', Data: 'forest' };
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
// Most events are about AI or nothing in particular, so those take any colour, chosen by their id. Other topics keep their own.
const ANY = ['blue', 'orange', 'red', 'lilac', 'yellow', 'pink', 'forest', 'lime'];
export const colours = (topics, seed = '') => { const own = topics.filter(t => BY_TOPIC[t] && !['AI', 'Agents'].includes(t)); return PALETTES[own.length ? BY_TOPIC[own[hash(seed) % own.length]] : ANY[(hash(seed) >>> 8) % ANY.length]]; };
export function paint(node, topics, seed) { const c = colours(topics, seed); ['--ground', '--on', '--a', '--b'].forEach((k, i) => node.style.setProperty(k, c[i])); return node; }

const NS = 'http://www.w3.org/2000/svg';
export function art(seed, cols = 6, rows = 4) {
  let h = hash(seed) || 1;
  const rnd = n => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) % n; };
  const svg = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: `0 0 ${cols * 10} ${rows * 10}`, preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true', class: 'art' })) svg.setAttribute(k, v);
  const SHAPES = ['M0 0H10A10 10 0 0 1 0 10Z', 'M10 0V10H0A10 10 0 0 1 10 0Z', 'M0 0A10 10 0 0 0 10 10H0Z', 'M0 0H10V10A10 10 0 0 1 0 0Z', 'M5 0A5 5 0 1 1 5 10A5 5 0 1 1 5 0Z', 'M0 0H10L0 10Z', 'M0 0A5 5 0 0 0 10 0ZM0 10A5 5 0 0 1 10 10Z', 'M0 0H10V10H0ZM5 2A3 3 0 1 0 5 8A3 3 0 1 0 5 2Z'];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (rnd(5) === 0) continue;
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', SHAPES[rnd(SHAPES.length)]); p.setAttribute('transform', `translate(${x * 10} ${y * 10})`);
    p.setAttribute('class', ['s1', 's2', 's3', 's1'][rnd(4)]); p.setAttribute('fill-rule', 'evenodd'); svg.append(p);
  }
  return svg;
}
