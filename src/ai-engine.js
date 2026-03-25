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

  if (signals.component) return signals.component;

  let bestComponent = 'backend';
  let bestScore = 0;

  for (const [component, keywords] of Object.entries(COMPONENT_MAP)) {
    const score = keywords.filter(k => allText.includes(k)).length;
    if (score > bestScore) {
      bestScore = score;
      bestComponent = component;
    }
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

function generateTitle(signals, component, patterns) {
  const allText = [...signals.logs, ...signals.description].join(' ');

  // Try to extract the first error message
  const errorMatch = allText.match(/(?:Error|Exception|FATAL|CRITICAL)[:\s]+(.{10,80})/i);
  if (errorMatch) return errorMatch[1].trim().replace(/\n/g, ' ');

  // Try to extract from first line of logs
  if (signals.logs.length > 0) {
    const firstError = signals.logs.find(l => /error|exception|fail|crash/i.test(l));
    if (firstError) return firstError.substring(0, 80).trim();
  }

  // Fallback from description
  if (signals.description.length > 0) {
    return signals.description[0].substring(0, 80).trim();
  }

  return `Bug in ${component} component`;
}

function generateRCA(signals, component, patterns) {
  const allText = [...signals.logs, ...signals.description].join(' ');
  const evidence = [];

  // Extract error lines as evidence
  signals.logs.forEach(line => {
    if (/error|exception|fail|crash|fatal|timeout|refused/i.test(line)) {
      evidence.push(line.substring(0, 150).trim());
    }
  });

  // Generate reason based on patterns
  let reason = '';
  if (patterns.crashPatterns > 0) {
    reason = `Application crash detected in the ${component} component. The logs indicate a fatal error that caused the service to terminate unexpectedly.`;
  } else if (patterns.nullPatterns > 0) {
    reason = `Null reference error in the ${component} component. A variable or property was accessed before being properly initialized or validated.`;
  } else if (patterns.dbPatterns > 0) {
    reason = `Database error in the ${component} component. The query execution failed, possibly due to schema mismatch, connection issues, or constraint violations.`;
  } else if (patterns.authPatterns > 0) {
    reason = `Authentication/authorization failure in the ${component} component. Access was denied, possibly due to expired tokens, invalid credentials, or missing permissions.`;
  } else if (patterns.timeoutPatterns > 0) {
    reason = `Timeout detected in the ${component} component. The operation exceeded the allowed time limit, indicating potential performance degradation or resource exhaustion.`;
  } else if (patterns.networkPatterns > 0) {
    reason = `Network connectivity issue in the ${component} component. Connection was refused or reset, possibly due to service unavailability or DNS resolution failure.`;
  } else if (patterns.memoryPatterns > 0) {
    reason = `Memory issue detected in the ${component} component. Potential memory leak or excessive allocation causing out-of-memory conditions.`;
  } else if (patterns.performancePatterns > 0) {
    reason = `Performance degradation in the ${component} component. High latency or resource utilization detected, impacting user experience.`;
  } else if (patterns.apiPatterns > 0) {
    reason = `API error in the ${component} component. Server returned an error response, indicating issues with the request handling or upstream service.`;
  } else {
    reason = `Issue detected in the ${component} component based on the provided description. Further investigation with detailed logs is recommended for more precise diagnosis.`;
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
 * Main analysis function — implements the full skills_full.md pipeline
 */
export function analyzeInput(input) {
  // Step 1: Extract signals
  const signals = extractSignals(input);

  // Step 2: Check if we have enough data
  if (!signals.logs.length && !signals.description.length && !signals.screenshot) {
    return {
      status: 'needs_more_info',
      missing: ['description', 'logs', 'screenshot'],
      question: 'Please provide at least a description or logs to analyze.'
    };
  }

  // Step 3: Pattern detection
  const allText = [...signals.logs, ...signals.description].join(' ');
  const patterns = detectPatterns(allText);

  // Step 4: Component & Layer detection
  const component = detectComponent(signals);
  const layer = detectLayer(signals);

  // Step 5: Calculate confidence
  const confidence = calculateConfidence(signals, patterns);
  const confidenceLevel = getConfidenceLevel(confidence);

  // Step 6: If low confidence, suggest getting more data
  if (confidence < 0.4 && signals.logs.length === 0) {
    return {
      status: 'needs_more_info',
      missing: getMissingInfo(signals),
      question: 'Logs would significantly improve the analysis. Can you provide error logs or stack traces?',
      partialAnalysis: true,
      confidence
    };
  }

  // Step 7: RCA
  const rca = generateRCA(signals, component, patterns);
  const severity = determineSeverity(patterns);
  const priority = determinePriority(severity, patterns);
  const title = generateTitle(signals, component, patterns);

  // Step 8: Build output contract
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
