// ============================================
// Duplicate Detection Engine
// ============================================

import { getAllBugs } from './learning-engine.js';

/**
 * Cosine similarity on word frequency vectors
 */
function cosineSimilarity(textA, textB) {
  const wordsA = textA.toLowerCase().split(/\W+/).filter(w => w.length > 2);
  const wordsB = textB.toLowerCase().split(/\W+/).filter(w => w.length > 2);

  const freqA = {};
  const freqB = {};

  wordsA.forEach(w => { freqA[w] = (freqA[w] || 0) + 1; });
  wordsB.forEach(w => { freqB[w] = (freqB[w] || 0) + 1; });

  const allWords = new Set([...Object.keys(freqA), ...Object.keys(freqB)]);

  let dotProduct = 0;
  let magA = 0;
  let magB = 0;

  allWords.forEach(word => {
    const a = freqA[word] || 0;
    const b = freqB[word] || 0;
    dotProduct += a * b;
    magA += a * a;
    magB += b * b;
  });

  if (magA === 0 || magB === 0) return 0;
  return dotProduct / (Math.sqrt(magA) * Math.sqrt(magB));
}

/**
 * Check for duplicate bugs using cosine similarity
 */
export function detectDuplicates(analysis, threshold = 0.4) {
  const pastBugs = getAllBugs();
  const searchText = `${analysis.title} ${analysis.summary} ${analysis.rca?.reason || ''} ${analysis.category}`;

  const duplicates = pastBugs
    .map(bug => {
      const bugText = `${bug.title} ${bug.summary} ${bug.rca?.reason || ''} ${bug.category}`;
      const score = cosineSimilarity(searchText, bugText);
      return {
        id: bug.id,
        title: bug.title,
        severity: bug.severity,
        jiraId: bug.jiraId,
        score: Math.round(score * 100),
        timestamp: bug.timestamp
      };
    })
    .filter(d => d.score >= threshold * 100)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  return {
    hasDuplicates: duplicates.length > 0,
    duplicates
  };
}
