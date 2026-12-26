// Shared by the collector and the app, so both tag events and projects the same way.
const TOPICS = {
  'AI': /\b(ai|artificial intelligence|machine learning|deep learning|llms?|genai|generative|neural|computer vision|nlp)\b/i,
  'Agents': /\b(agentic|ai agents?|multi-agent)\b/i, 'Web': /\b(web (dev\w*|apps?)|full[- ]?stack|frontend|backend|react|node\.?js)\b/i,
  'Mobile': /\b(android|ios|flutter|mobile apps?)\b/i, 'Cloud': /\b(aws|azure|google cloud|gcp|cloud|devops|kubernetes)\b/i,
  'Web3': /\b(web3|blockchain|crypto|ethereum|solidity|defi)\b/i, 'Hardware': /\b(iot|hardware|embedded|robotics?|arduino|esp32|drones?)\b/i,
  'Security': /\b(cyber ?security|ctf|infosec)\b/i, 'Data': /\b(data science|analytics|datasets?|big data)\b/i,
  'Fintech': /\b(fintech|finance|banking|payments?|trading)\b/i, 'Health': /\b(health\w*|medical|medtech)\b/i,
  'Climate': /\b(climate|sustainab\w*|environment\w*|green tech)\b/i, 'Space': /\b(space ?tech|satellites?|geospatial|aerospace)\b/i,
  'Voice': /\b(voice|speech)\b/i, 'Education': /\b(edtech|education)\b/i
};
export const topics = s => Object.keys(TOPICS).filter(k => TOPICS[k].test(s));
/** A long description mentions many things in passing, so a topic counts only if it is in the title or comes up three times. */
export const mainTopics = (title, body) => Object.keys(TOPICS).filter(k => TOPICS[k].test(title) || (body.match(new RegExp(TOPICS[k].source, 'gi')) || []).length >= 3);
