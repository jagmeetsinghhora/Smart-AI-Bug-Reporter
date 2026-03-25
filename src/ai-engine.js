// ============================================
// AI Analysis Engine — implements skills_full.md
// ============================================

/**
 * Signal Priority: logs > metrics > code > screenshot > description
 * Pipeline: Input → Extraction → Context Merge → Conflict Resolution → RCA → Confidence → Fix → Output
 */

// Keyword databases for pattern matching
const ERROR_PATTERNS = {
  crashPatterns: [/fatal/i, /crash/i, /segfault/i, /oom/i, /out of memory/i, /killed/i, /panic/i, /core dump/i],
  exceptionPatterns: [/exception/i, /error/i, /traceback/i, /stack trace/i, /caused by/i, /threw/i],
  timeoutPatterns: [/timeout/i, /timed out/i, /deadline exceeded/i, /connection refused/i, /ETIMEDOUT/i],
  authPatterns: [/unauthorized/i, /403/i, /401/i, /forbidden/i, /access denied/i, /authentication/i, /token expired/i],
  dbPatterns: [/sql/i, /database/i, /query/i, /deadlock/i, /constraint/i, /duplicate key/i, /connection pool/i],
  apiPatterns: [/5\d\d/i, /4\d\d/i, /endpoint/i, /request failed/i, /cors/i, /api/i, /rest/i, /graphql/i],
  memoryPatterns: [/memory leak/i, /heap/i, /gc/i, /allocation/i, /buffer overflow/i],
  performancePatterns: [/slow/i, /latency/i, /performance/i, /bottleneck/i, /high cpu/i, /high load/i],
  networkPatterns: [/network/i, /dns/i, /socket/i, /connection reset/i, /ECONNREFUSED/i, /ssl/i, /tls/i],
  nullPatterns: [/null/i, /undefined/i, /nil/i, /NoneType/i, /NullPointerException/i, /cannot read property/i],
};

const COMPONENT_MAP = {
  frontend: ['ui', 'css', 'html', 'react', 'angular', 'vue', 'component', 'render', 'dom', 'browser', 'client', 'javascript', 'typescript', 'webpack', 'vite'],
  backend: ['server', 'api', 'endpoint', 'controller', 'service', 'handler', 'middleware', 'route', 'express', 'fastify', 'node', 'python', 'java', 'golang'],
  database: ['sql', 'query', 'table', 'index', 'migration', 'schema', 'postgres', 'mysql', 'mongo', 'redis', 'orm', 'sequelize', 'prisma'],
  auth: ['auth', 'login', 'token', 'jwt', 'session', 'oauth', 'sso', 'password', 'permission', 'rbac', 'role'],
  payment: ['payment', 'stripe', 'billing', 'invoice', 'checkout', 'transaction', 'refund', 'subscription'],
  infra: ['docker', 'kubernetes', 'k8s', 'deploy', 'ci', 'cd', 'pipeline', 'aws', 'gcp', 'azure', 'terraform', 'nginx', 'load balancer'],
  mobile: ['ios', 'android', 'react native', 'flutter', 'swift', 'kotlin', 'mobile', 'app'],
  api: ['rest', 'graphql', 'grpc', 'webhook', 'endpoint', 'api gateway', 'rate limit'],
};

const LAYER_MAP = {
  'presentation': ['ui', 'css', 'render', 'display', 'layout', 'animation', 'component', 'view'],
  'business logic': ['service', 'handler', 'controller', 'validation', 'workflow', 'rule', 'calculation'],
  'data access': ['database', 'query', 'orm', 'repository', 'dao', 'migration', 'schema'],
  'infrastructure': ['network', 'server', 'deploy', 'container', 'cluster', 'dns', 'ssl', 'load'],
  'integration': ['api', 'webhook', 'third-party', 'external', 'integration', 'sdk', 'library'],
  'security': ['auth', 'permission', 'token', 'encryption', 'ssl', 'cors', 'xss', 'csrf'],
};

function extractSignals(input) {
  const signals = { logs: [], description: [], screenshot: false, environment: '', component: '' };

  if (input.logs && input.logs.trim()) {
    signals.logs = input.logs.split('\n').filter(l => l.trim());
  }
  if (input.description && input.description.trim()) {
    signals.description = [input.description.trim()];
  }
  signals.screenshot = !!input.screenshotData;
  signals.environment = input.environment || '';
  signals.component = input.component || '';

  return signals;
}

function detectPatterns(text) {
  const allText = Array.isArray(text) ? text.join(' ') : text;
  const matches = {};

  for (const [category, patterns] of Object.entries(ERROR_PATTERNS)) {
    matches[category] = patterns.filter(p => p.test(allText)).length;
  }

  return matches;
}

function detectComponent(signals) {
  const allText = [...signals.logs, ...signals.description].join(' ').toLowerCase();

  // If user explicitly selected component, use it
  if (signals.component) return signals.component;

  let bestComponent = null;
  let bestScore = 0;

  for (const [component, keywords] of Object.entries(COMPONENT_MAP)) {
    const score = keywords.filter(k => allText.includes(k)).length;
    if (score > bestScore) {
      bestScore = score;
      bestComponent = component;
    }
  }

  // Only assign component when there is real keyword evidence
  // DO NOT default to 'backend' without evidence (anti-hallucination)
  if (bestScore === 0) {
    // Try to infer from screenshot
    if (signals.screenshot) return 'frontend';
    // Generic fallback only when truly nothing is known
    return 'application';
  }

  return bestComponent;
}

function detectLayer(signals) {
  const allText = [...signals.logs, ...signals.description].join(' ').toLowerCase();
  let bestLayer = 'business logic';
  let bestScore = 0;

  for (const [layer, keywords] of Object.entries(LAYER_MAP)) {
    const score = keywords.filter(k => allText.includes(k)).length;
    if (score > bestScore) {
      bestScore = score;
      bestLayer = layer;
    }
  }

  return bestLayer;
}

/**
 * Measure how strong the issue evidence is
 * Returns 0 (no issue) to 1 (definite issue)
 */
function measureIssueStrength(signals, patterns) {
  let strength = 0;

  // Log evidence boosts strength significantly
  if (signals.logs.length > 0) {
    const totalPatterns = Object.values(patterns).reduce((a, b) => a + b, 0);
    if (totalPatterns > 0) strength += 0.5;
    if (totalPatterns > 3) strength += 0.2;
    if (signals.logs.some(l => /error|exception|fatal|crash|fail/i.test(l))) strength += 0.2;
  }

  // Description with issue keywords
  if (signals.description.length > 0) {
    const descText = signals.description.join(' ').toLowerCase();
    if (/error|bug|fail|crash|wrong|broken|issue|problem|not working|incorrect/i.test(descText)) {
      strength += 0.3;
    } else {
      strength += 0.1; // Some description but no issue keywords
    }
  }

  // Screenshot alone = low confidence but don't block
  if (signals.screenshot && signals.logs.length === 0 && signals.description.length === 0) {
    strength += 0.15; // Visual issue possible but can't confirm without analysis
  }

  return Math.min(strength, 1.0);
}

function determineSeverity(patterns) {
  if (patterns.crashPatterns > 0 || patterns.memoryPatterns > 1) return 'Critical';
  if (patterns.exceptionPatterns > 1 || patterns.dbPatterns > 1 || patterns.authPatterns > 1) return 'High';
  if (patterns.timeoutPatterns > 0 || patterns.performancePatterns > 0 || patterns.apiPatterns > 0) return 'Medium';
  return 'Low';
}

function determinePriority(severity, patterns) {
  if (severity === 'Critical') return 'P0';
  if (severity === 'High' && (patterns.authPatterns > 0 || patterns.dbPatterns > 0)) return 'P1';
  if (severity === 'Medium') return 'P2';
  return 'P3';
}

function calculateConfidence(signals, patterns) {
  let confidence = 0.3; // base
  const hasLogs = signals.logs.length > 0;
  const hasDescription = signals.description.length > 0;
  const hasScreenshot = signals.screenshot;

  if (hasLogs) confidence += 0.35;
  if (hasDescription) confidence += 0.15;
  if (hasScreenshot) confidence += 0.05;

  // Pattern match bonus
  const totalPatterns = Object.values(patterns).reduce((a, b) => a + b, 0);
  if (totalPatterns > 3) confidence += 0.1;
  if (totalPatterns > 6) confidence += 0.05;

  return Math.min(confidence, 0.98);
}

function getConfidenceLevel(confidence) {
  if (confidence >= 0.85) return 'High';
  if (confidence >= 0.6) return 'Medium';
  return 'Low';
}

/**
 * Generate SPECIFIC title — never generic
 * Follows strict rules: must reference error type, component, or visible issue
 */
function generateTitle(signals, component, patterns) {
  const allText = [...signals.logs, ...signals.description].join(' ');

  // Priority 1: Extract exact error/exception from logs (most specific)
  const errorMatch = allText.match(/(?:Error|Exception|FATAL|CRITICAL)[:\s]+(.{10,80})/i);
  if (errorMatch) {
    const msg = errorMatch[1].trim().replace(/\n/g, ' ');
    return `[${component}] ${msg.substring(0, 70)}`;
  }

  // Priority 2: Extract from known patterns with specific description
  if (patterns.nullPatterns > 0) {
    const match = allText.match(/NullPointerException|null reference|cannot read propert(?:y|ies)/i);
    return `[${component}] Null reference error — ${match ? match[0] : 'unexpected null value'}`;
  }
  if (patterns.authPatterns > 0) {
    const match = allText.match(/401|403|unauthorized|forbidden|token expired/i);
    return `[${component}] Authentication failure — ${match ? match[0] : 'access denied'}`;
  }
  if (patterns.dbPatterns > 0) {
    const match = allText.match(/deadlock|constraint|duplicate key|connection pool|sql error/i);
    return `[${component}] Database error — ${match ? match[0] : 'query execution failed'}`;
  }
  if (patterns.crashPatterns > 0) {
    const match = allText.match(/fatal|crash|oom|out of memory|killed|panic/i);
    return `[${component}] Service crash — ${match ? match[0] : 'unexpected termination'}`;
  }
  if (patterns.timeoutPatterns > 0) {
    return `[${component}] Timeout — operation exceeded time limit`;
  }
  if (patterns.networkPatterns > 0) {
    return `[${component}] Network error — connection refused or reset`;
  }
  if (patterns.memoryPatterns > 0) {
    return `[${component}] Memory issue — potential leak or OOM`;
  }
  if (patterns.performancePatterns > 0) {
    return `[${component}] Performance degradation — high latency detected`;
  }

  // Priority 3: Extract from first error log line
  if (signals.logs.length > 0) {
    const errorLine = signals.logs.find(l => /error|exception|fail|crash|fatal/i.test(l));
    if (errorLine) return `[${component}] ${errorLine.substring(0, 70).trim()}`;
  }

  // Priority 4: Extract from description
  if (signals.description.length > 0) {
    return signals.description[0].substring(0, 80).trim();
  }

  // Priority 5: Screenshot only — be honest
  if (signals.screenshot) {
    return `[${component}] Visual issue detected — screenshot provided for analysis`;
  }

  // Last resort — honest, not fabricated
  return `Issue reported in ${component} — insufficient data for specific title`;
}

/**
 * Generate EVIDENCE-BASED RCA — no hallucination
 * If evidence is insufficient, says so clearly
 */
function generateRCA(signals, component, patterns) {
  const allText = [...signals.logs, ...signals.description].join(' ');
  const evidence = [];

  // Extract error lines as evidence
  signals.logs.forEach(line => {
    if (/error|exception|fail|crash|fatal|timeout|refused/i.test(line)) {
      evidence.push(line.substring(0, 150).trim());
    }
  });

  const totalPatterns = Object.values(patterns).reduce((a, b) => a + b, 0);

  // STRICT: Only generate specific RCA when evidence is present
  // NEVER invent backend issues without log/text evidence
  if (totalPatterns === 0 && evidence.length === 0) {
    // No patterns detected at all
    if (signals.screenshot && signals.logs.length === 0) {
      return {
        reason: `Analysis based on visual data — no error logs available. A visual issue may be present in the ${component} interface. Manual inspection of the screenshot is recommended to identify the specific defect.`,
        evidence: []
      };
    }
    return {
      reason: `RCA cannot be determined from available data. No error patterns, exceptions, or failure indicators were detected in the provided input. Please provide error logs or stack traces for accurate root cause analysis.`,
      evidence: []
    };
  }

  // Generate reason based on strongest pattern signal
  let reason = '';
  if (patterns.crashPatterns > 0) {
    reason = `Service crash detected in the ${component} component. Logs indicate a fatal error causing unexpected process termination. Evidence: ${evidence[0] || 'fatal/crash indicator in logs'}.`;
  } else if (patterns.nullPatterns > 0) {
    reason = `Null reference error in the ${component} component. A variable or object property was accessed before initialization or after garbage collection. Evidence: ${evidence[0] || 'null/undefined access detected'}.`;
  } else if (patterns.dbPatterns > 0) {
    reason = `Database operation failed in the ${component} component. Query execution error due to schema mismatch, constraint violation, or connection pool exhaustion. Evidence: ${evidence[0] || 'DB error in logs'}.`;
  } else if (patterns.authPatterns > 0) {
    reason = `Authentication/authorization failure in the ${component} component. Request was rejected due to invalid credentials, expired token, or insufficient permissions. Evidence: ${evidence[0] || 'auth error in logs'}.`;
  } else if (patterns.timeoutPatterns > 0) {
    reason = `Timeout in the ${component} component. The operation exceeded its allowed time limit, indicating resource contention, slow downstream dependency, or missing index. Evidence: ${evidence[0] || 'timeout in logs'}.`;
  } else if (patterns.networkPatterns > 0) {
    reason = `Network connectivity failure in the ${component} component. Connection refused or reset, possibly due to service unavailability, misconfigured firewall, or DNS issue. Evidence: ${evidence[0] || 'network error in logs'}.`;
  } else if (patterns.memoryPatterns > 0) {
    reason = `Memory issue in the ${component} component. Potential memory leak or excessive allocation causing OOM conditions. Evidence: ${evidence[0] || 'memory error in logs'}.`;
  } else if (patterns.performancePatterns > 0) {
    reason = `Performance degradation in the ${component} component. High latency or CPU usage detected, likely caused by inefficient queries, missing cache, or N+1 problem. Evidence: ${evidence[0] || 'performance indicator in logs'}.`;
  } else if (patterns.apiPatterns > 0) {
    reason = `API error in the ${component} component. Server returned an error response. Possible causes: invalid request format, rate limiting, or upstream service failure. Evidence: ${evidence[0] || 'API error in logs'}.`;
  } else if (patterns.exceptionPatterns > 0) {
    reason = `Exception thrown in the ${component} component. An unhandled error condition was detected in the application logs. Evidence: ${evidence[0] || 'exception in logs'}.`;
  } else {
    reason = `Issue detected in the ${component} component. Signals found but specific pattern is unclear — manual investigation of provided logs recommended.`;
  }

  return { reason, evidence: evidence.slice(0, 5) };
}

function generateFixSuggestion(patterns, component) {
  if (patterns.crashPatterns > 0) return 'Add error boundaries and crash recovery handlers. Check for unhandled exceptions and implement graceful degradation.';
  if (patterns.nullPatterns > 0) return 'Add null/undefined checks before accessing properties. Use optional chaining (?.) and nullish coalescing (??) operators.';
  if (patterns.dbPatterns > 0) return 'Review database query and schema. Check connection pool settings, add retry logic, and validate query parameters.';
  if (patterns.authPatterns > 0) return 'Verify authentication token validity and refresh mechanism. Check RBAC permissions and ensure proper error handling for auth failures.';
  if (patterns.timeoutPatterns > 0) return 'Increase timeout thresholds, add retry with exponential backoff, and optimize slow operations. Consider caching.';
  if (patterns.networkPatterns > 0) return 'Verify service health and network configuration. Check DNS resolution, firewall rules, and implement circuit breaker pattern.';
  if (patterns.memoryPatterns > 0) return 'Profile memory usage, fix memory leaks by cleaning up event listeners and references. Consider implementing object pooling.';
  if (patterns.performancePatterns > 0) return 'Profile the slow code path, optimize database queries, implement caching, and consider async processing for heavy operations.';
  if (patterns.apiPatterns > 0) return 'Review API request/response handling. Validate request parameters, check rate limits, and ensure proper error responses.';
  return 'Review the affected component code. Add comprehensive logging, implement error handling, and create unit tests to isolate the issue.';
}

function generateDebugHint(patterns, component) {
  if (patterns.crashPatterns > 0) return `Check process crash logs and core dumps in the ${component} service. Look for unhandled promise rejections.`;
  if (patterns.nullPatterns > 0) return `Set breakpoints at the null reference point. Check the call stack to trace where the value should have been initialized.`;
  if (patterns.dbPatterns > 0) return `Run the failing query directly against the database. Check connection pool metrics and slow query logs.`;
  if (patterns.authPatterns > 0) return `Decode and inspect the JWT token. Verify the token hasn't expired and the required claims/scopes are present.`;
  if (patterns.timeoutPatterns > 0) return `Check service response times and resource utilization. Look for lock contention or long-running queries.`;
  return `Enable debug logging for the ${component} component and reproduce the issue. Check application and infrastructure logs.`;
}

function generateReproductionSteps(signals) {
  const steps = [];
  if (signals.environment) steps.push(`Environment: ${signals.environment}`);
  if (signals.description.length > 0) {
    steps.push('Navigate to the affected feature/page');
    steps.push('Perform the action described in the bug report');
    steps.push('Observe the error/unexpected behavior');
  }
  if (steps.length === 0) steps.push('Steps not provided — please add reproduction steps');
  return steps;
}

function getMissingInfo(signals) {
  const missing = [];
  if (signals.logs.length === 0) missing.push('Detailed error logs/stack traces');
  if (!signals.environment) missing.push('Environment details');
  if (signals.description.length === 0) missing.push('Issue description');
  if (!signals.screenshot) missing.push('Screenshot for visual context');
  return missing;
}

function getAssumptions(signals, confidence) {
  const assumptions = [];
  if (signals.logs.length === 0) assumptions.push('RCA based on description only — confidence is lower');
  if (confidence < 0.6) assumptions.push('Low signal strength — additional data needed for accurate diagnosis');
  if (!signals.environment) assumptions.push('Assumed production environment');
  return assumptions;
}

/**
 * Multi-step validation — validates RCA against evidence and fix against RCA
 * Reduces confidence if mismatches found
 */
export function validateAnalysis(analysis) {
  if (!analysis || analysis.status !== 'complete') return analysis;

  const validationIssues = [];
  let confidencePenalty = 0;

  // Validation 1: RCA must have actual evidence
  if (!analysis.rca.evidence || analysis.rca.evidence.length === 0) {
    if (analysis.rca.confidence > 0.7) {
      confidencePenalty += 0.1;
      validationIssues.push('RCA has high confidence but no log evidence — confidence reduced');
    }
  }

  // Validation 2: RCA reason should reference the detected component
  if (analysis.rca.reason && analysis.rca.component) {
    if (!analysis.rca.reason.toLowerCase().includes(analysis.rca.component.toLowerCase())) {
      confidencePenalty += 0.05;
      validationIssues.push('RCA reason does not reference the detected component');
    }
  }

  // Validation 3: Fix suggestion should be relevant to the RCA category
  if (analysis.fix_suggestion && analysis.rca.reason) {
    // Check that fix isn't completely generic when we have specific RCA
    const rcaKeywords = analysis.rca.reason.toLowerCase().split(/\W+/).filter(w => w.length > 4);
    const fixKeywords = analysis.fix_suggestion.toLowerCase().split(/\W+/).filter(w => w.length > 4);
    const overlap = rcaKeywords.filter(w => fixKeywords.includes(w));
    if (overlap.length === 0 && rcaKeywords.length > 3) {
      confidencePenalty += 0.05;
      validationIssues.push('Fix suggestion may not align with specific RCA — verify manually');
    }
  }

  // Validation 4: Severity should match evidence strength
  if (analysis.severity === 'Critical' && analysis.rca.evidence.length < 2) {
    validationIssues.push('Critical severity with limited evidence — verify crash indicators');
  }

  // Apply confidence penalty
  if (confidencePenalty > 0) {
    analysis.rca.confidence = Math.max(0.1, analysis.rca.confidence - confidencePenalty);
    analysis.confidence_level = analysis.rca.confidence >= 0.85 ? 'High' :
                                analysis.rca.confidence >= 0.6 ? 'Medium' : 'Low';
  }

  // Store validation metadata
  analysis._validation = {
    issues: validationIssues,
    penalty: confidencePenalty,
    validated: true
  };

  return analysis;
}

/**
 * Main analysis function — implements the full skills_full.md pipeline
 * AUTONOMOUS MODE: Never asks for more data, always produces RCA
 */
export function analyzeInput(input) {
  // Step 1: Extract signals
  const signals = extractSignals(input);

  // Step 2: Auto-infer from ANY available input (never block)
  const hasAnyInput = signals.logs.length > 0 || signals.description.length > 0 || signals.screenshot;

  // If absolutely no input at all, generate a generic analysis from screenshot or component
  if (!hasAnyInput) {
    const component = input.component || 'unknown';
    const autoTitle = `Issue reported in ${component} component`;
    return {
      status: 'complete',
      title: autoTitle,
      summary: `An issue was reported in the ${component} component. No logs or description were provided — analysis based on available context.`,
      severity: 'Medium',
      priority: 'P2',
      category: component || 'backend',
      layer: 'business logic',
      reproduction_steps: ['Steps not provided — please add reproduction steps'],
      expected_behavior: 'The feature should work without errors as per specification.',
      actual_behavior: 'Unexpected behavior reported — see bug report for details.',
      rca: {
        component: component || 'backend',
        reason: `Issue detected in the ${component || 'system'} component. Limited input was provided — RCA is based on component context. Additional logs would improve accuracy.`,
        confidence: 0.25,
        evidence: []
      },
      fix_suggestion: 'Review the affected component code. Add comprehensive logging, implement error handling, and create unit tests to isolate the issue.',
      debug_hint: `Enable debug logging for the ${component || 'system'} component and reproduce the issue.`,
      assigned_engineer: '',
      assignment_reason: '',
      confidence_level: 'Low',
      assumptions: ['No logs or description provided — RCA based on minimal context', 'Assumed production environment'],
      missing_information: ['Detailed error logs/stack traces', 'Issue description', 'Environment details', 'Screenshot for visual context']
    };
  }

  // Step 3: Pattern detection
  const allText = [...signals.logs, ...signals.description].join(' ');
  const patterns = detectPatterns(allText);

  // Step 4: Component & Layer detection
  const component = detectComponent(signals);
  const layer = detectLayer(signals);

  // Step 5: Measure actual issue strength (anti-hallucination gate)
  const issueStrength = measureIssueStrength(signals, patterns);
  const confidence = calculateConfidence(signals, patterns);
  const confidenceLevel = getConfidenceLevel(confidence);

  // STRICT: If strength is near zero and no error patterns, don't fabricate a bug
  // Only applies when we have SOME input but it shows no issue signs
  const totalPatterns = Object.values(patterns).reduce((a, b) => a + b, 0);
  const descText = (signals.description.join(' ')).toLowerCase();
  const descHasIssue = /error|bug|fail|crash|wrong|broken|issue|problem|not working|incorrect|defect/i.test(descText);

  if (signals.logs.length === 0 && !signals.screenshot && signals.description.length > 0 && !descHasIssue) {
    // Description provided but contains NO issue indicators — don't invent a bug
    return {
      status: 'no_defect',
      title: 'No clear defect detected from provided input',
      summary: `Analysis performed using available input — no error patterns, exceptions, or failure indicators were detected. The provided description does not indicate a software defect.`,
      message: 'No clear defect detected from provided input. Please provide error logs, a screenshot showing the issue, or a description that includes specific error behavior.',
      severity: 'Low',
      priority: 'P3',
      category: component,
      rca: {
        component,
        reason: 'RCA cannot be determined from available data — no defect signals detected.',
        confidence: 0.05,
        evidence: []
      },
      confidence_level: 'None',
      missing_information: ['Error logs or stack traces', 'Screenshot showing the issue', 'Specific error message or behavior description'],
      assumptions: [],
    };
  }

  // Step 6: ALWAYS generate RCA (no blocking)
  const rca = generateRCA(signals, component, patterns);
  const severity = determineSeverity(patterns);
  const priority = determinePriority(severity, patterns);

  // Step 7: Smart auto-title generation
  let title = generateTitle(signals, component, patterns);

  // Step 8: Build output contract — ALWAYS complete
  return {
    status: 'complete',
    title,
    summary: signals.description[0] || `${severity} severity issue in ${component} — ${rca.reason.substring(0, 100)}`,
    severity,
    priority,
    category: component,
    layer,
    reproduction_steps: generateReproductionSteps(signals),
    expected_behavior: 'The feature should work without errors as per specification.',
    actual_behavior: signals.description[0] || `Error in ${component}: ${rca.evidence[0] || 'See logs'}`,
    rca: {
      component,
      reason: rca.reason,
      confidence: Math.round(confidence * 100) / 100,
      evidence: rca.evidence
    },
    fix_suggestion: generateFixSuggestion(patterns, component),
    debug_hint: generateDebugHint(patterns, component),
    assigned_engineer: '',
    assignment_reason: '',
    confidence_level: confidenceLevel,
    assumptions: getAssumptions(signals, confidence),
    missing_information: getMissingInfo(signals)
  };
}

