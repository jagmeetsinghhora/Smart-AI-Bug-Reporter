// ============================================
// Self-Learning Engine — stores and learns from past bugs
// ============================================

const STORAGE_KEY = 'smartBugReporter_bugDatabase';

function getDatabase() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

function saveDatabase(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

/**
 * Simple text similarity using Jaccard index on word sets
 */
function textSimilarity(a, b) {
  if (!a || !b) return 0;
  const wordsA = new Set(a.toLowerCase().split(/\W+/).filter(w => w.length > 2));
  const wordsB = new Set(b.toLowerCase().split(/\W+/).filter(w => w.length > 2));
  if (wordsA.size === 0 || wordsB.size === 0) return 0;

  const intersection = new Set([...wordsA].filter(w => wordsB.has(w)));
  const union = new Set([...wordsA, ...wordsB]);

  return intersection.size / union.size;
}

/**
 * Store a new bug in the learning database
 */
export function storeBug(analysis, jiraId) {
  const db = getDatabase();
  const entry = {
    id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
    timestamp: new Date().toISOString(),
    title: analysis.title,
    summary: analysis.summary,
    severity: analysis.severity,
    priority: analysis.priority,
    category: analysis.category,
    layer: analysis.layer,
    rca: analysis.rca,
    fix_suggestion: analysis.fix_suggestion,
    assigned_engineer: analysis.assigned_engineer,
    assignment_reason: analysis.assignment_reason,
    jiraId: jiraId || null,
    resolution: 'open',
    confidence: analysis.rca?.confidence || 0
  };

  db.push(entry);
  saveDatabase(db);
  return entry;
}

/**
 * Find similar past bugs for learning
 */
export function findSimilarBugs(analysis, threshold = 0.25) {
  const db = getDatabase();
  const searchText = `${analysis.title} ${analysis.summary} ${analysis.rca?.reason || ''}`;

  const similar = db
    .map(bug => {
      const bugText = `${bug.title} ${bug.summary} ${bug.rca?.reason || ''}`;
      const similarity = textSimilarity(searchText, bugText);
      return { ...bug, similarity };
    })
    .filter(bug => bug.similarity >= threshold)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 5);

  return similar;
}

/**
 * Enhance analysis with learning from past bugs
 */
export function enhanceWithLearning(analysis) {
  const similarBugs = findSimilarBugs(analysis);

  if (similarBugs.length === 0) return { enhanced: false, analysis, similarBugs: [] };

  const topMatch = similarBugs[0];

  // Boost confidence if similar bug was found
  if (topMatch.similarity > 0.4 && analysis.rca) {
    const boost = Math.min(topMatch.similarity * 0.15, 0.1);
    analysis.rca.confidence = Math.min(analysis.rca.confidence + boost, 0.98);
    analysis.confidence_level = analysis.rca.confidence >= 0.85 ? 'High' :
                                analysis.rca.confidence >= 0.6 ? 'Medium' : 'Low';

    // If past RCA was very similar, incorporate it
    if (topMatch.similarity > 0.5 && topMatch.rca?.reason) {
      analysis.rca.reason += ` (Corroborated by similar past bug: "${topMatch.title}")`;
    }
  }

  return { enhanced: true, analysis, similarBugs };
}

/**
 * Get which engineer resolves bugs fastest for a component
 */
export function getFastestEngineer(component) {
  const db = getDatabase();
  const componentBugs = db.filter(b => b.category === component && b.assigned_engineer);

  if (componentBugs.length === 0) return null;

  const engineerStats = {};
  componentBugs.forEach(bug => {
    const eng = bug.assigned_engineer;
    if (!engineerStats[eng]) engineerStats[eng] = { count: 0, resolved: 0 };
    engineerStats[eng].count++;
    if (bug.resolution === 'resolved') engineerStats[eng].resolved++;
  });

  // Find engineer with most resolved bugs for this component
  let best = null;
  let bestScore = -1;
  for (const [eng, stats] of Object.entries(engineerStats)) {
    const score = stats.resolved + stats.count * 0.5;
    if (score > bestScore) {
      bestScore = score;
      best = eng;
    }
  }

  return best;
}

/**
 * Get all bugs for analytics
 */
export function getAllBugs() {
  return getDatabase();
}

/**
 * Get analytics data
 */
export function getAnalytics() {
  const db = getDatabase();

  const analytics = {
    total: db.length,
    bySeverity: {},
    byComponent: {},
    byEngineer: {},
    topRCAs: {},
    resolved: 0,
    critical: 0,
    high: 0
  };

  db.forEach(bug => {
    // By severity
    analytics.bySeverity[bug.severity] = (analytics.bySeverity[bug.severity] || 0) + 1;

    // By component
    analytics.byComponent[bug.category] = (analytics.byComponent[bug.category] || 0) + 1;

    // By engineer
    if (bug.assigned_engineer) {
      analytics.byEngineer[bug.assigned_engineer] = (analytics.byEngineer[bug.assigned_engineer] || 0) + 1;
    }

    // RCA reasons (simplified)
    if (bug.rca?.component) {
      const key = `${bug.rca.component} issue`;
      analytics.topRCAs[key] = (analytics.topRCAs[key] || 0) + 1;
    }

    // Counters
    if (bug.resolution === 'resolved') analytics.resolved++;
    if (bug.severity === 'Critical') analytics.critical++;
    if (bug.severity === 'High') analytics.high++;
  });

  return analytics;
}
