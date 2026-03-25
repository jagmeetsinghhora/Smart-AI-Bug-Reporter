// ============================================
// Observability — structured logging, metrics, timing
// ============================================

const METRICS_KEY = 'smartBugReporter_metrics';

/**
 * Performance timer
 */
export class Timer {
  constructor(label) {
    this.label = label;
    this.start = performance.now();
    this.marks = {};
  }

  mark(name) {
    this.marks[name] = performance.now() - this.start;
  }

  elapsed() {
    return Math.round(performance.now() - this.start);
  }

  summary() {
    const total = this.elapsed();
    const markEntries = Object.entries(this.marks).map(
      ([name, ms]) => `${name}: ${Math.round(ms)}ms`
    );
    return { label: this.label, totalMs: total, marks: this.marks, readable: markEntries };
  }
}

/**
 * Structured logger with levels
 */
export const logger = {
  _format(level, module, message, data) {
    const ts = new Date().toISOString();
    const prefix = `[${ts}] [${level}] [${module}]`;
    if (data) {
      console.log(`${prefix} ${message}`, data);
    } else {
      console.log(`${prefix} ${message}`);
    }
  },

  info(module, message, data) { this._format('INFO', module, message, data); },
  warn(module, message, data) { this._format('WARN', module, message, data); },
  error(module, message, data) { this._format('ERROR', module, message, data); },
  debug(module, message, data) { this._format('DEBUG', module, message, data); },

  /** Log an analysis run with key metrics */
  logAnalysisRun(runData) {
    const { inputType, processingTimeMs, confidence, severity, component, jiraSuccess, fromCache, assignedEngineer } = runData;
    this._format('METRIC', 'AnalysisRun', 'Analysis completed', {
      inputType, processingTimeMs, confidence, severity, component, jiraSuccess, fromCache, assignedEngineer
    });
    storeMetric(runData);
  }
};

/**
 * Store metric for analytics
 */
function storeMetric(data) {
  try {
    const metrics = JSON.parse(localStorage.getItem(METRICS_KEY) || '[]');
    metrics.push({ ...data, timestamp: Date.now() });
    // Keep last 200 entries
    if (metrics.length > 200) metrics.splice(0, metrics.length - 200);
    localStorage.setItem(METRICS_KEY, JSON.stringify(metrics));
  } catch { /* ignore storage errors */ }
}

/**
 * Get aggregated metrics
 */
export function getMetrics() {
  try {
    const metrics = JSON.parse(localStorage.getItem(METRICS_KEY) || '[]');
    if (metrics.length === 0) return { avgRcaTimeMs: 0, totalRuns: 0, cacheHitRate: 0, avgConfidence: 0 };

    const totalRuns = metrics.length;
    const avgRcaTimeMs = Math.round(metrics.reduce((s, m) => s + (m.processingTimeMs || 0), 0) / totalRuns);
    const cacheHits = metrics.filter(m => m.fromCache).length;
    const cacheHitRate = Math.round((cacheHits / totalRuns) * 100);
    const avgConfidence = Math.round(metrics.reduce((s, m) => s + (m.confidence || 0), 0) / totalRuns * 100);

    return { avgRcaTimeMs, totalRuns, cacheHitRate, avgConfidence };
  } catch {
    return { avgRcaTimeMs: 0, totalRuns: 0, cacheHitRate: 0, avgConfidence: 0 };
  }
}
