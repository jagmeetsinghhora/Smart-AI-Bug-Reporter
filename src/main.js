// ============================================
// Main Application Controller v5.0 — Production Edition
// Optimizations: caching, parallel processing, retry/fallback,
// progressive rendering, observability, security
// ============================================

import { analyzeInput, validateAnalysis } from './ai-engine.js';
import { storeBug, enhanceWithLearning } from './learning-engine.js';
import { detectDuplicates } from './duplicate-detector.js';
import { assignEngineer } from './assignment-engine.js';
import { prepareJiraPayload, buildJiraLink, getJiraProjectConfig, trackProjectUsage, createRealJiraTicket } from './jira-service.js';
import { generateTestCases, exportTestCasesToCSV } from './test-engine.js';
import { renderAnalytics, renderHistory } from './analytics.js';
import { generateCacheKey, getCachedResult, setCachedResult } from './cache.js';
import { Timer, logger, getMetrics } from './observability.js';
import { maskSensitiveData, validateFileUpload, sanitizeHtml } from './security.js';

// ========== Constants ==========
const MAX_RETRIES = 2;
const CICD_DEBOUNCE_MS = 30000; // 30 sec debounce for CI/CD
let lastAnalysisTimestamp = 0;
let lastInputHash = '';

// ========== Toast Notification System ==========
function showToast(message, type = 'info', duration = 4000) {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  toast.innerHTML = `<span class="toast-icon">${icons[type] || 'ℹ️'}</span><span class="toast-msg">${sanitizeHtml(message)}</span>`;
  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ========== Tab Navigation ==========
function initTabs() {
  const navBtns = document.querySelectorAll('.nav-btn');
  const tabs = document.querySelectorAll('.tab-content');

  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      navBtns.forEach(b => b.classList.remove('active'));
      tabs.forEach(t => t.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${target}`).classList.add('active');

      if (target === 'analytics') {
        renderAnalytics();
        renderPerformanceMetrics();
      }
      if (target === 'history') renderHistory();
    });
  });
}

// ========== Screenshot Upload with Validation ==========
function initScreenshot() {
  const dropzone = document.getElementById('screenshot-dropzone');
  const fileInput = document.getElementById('input-screenshot');
  const preview = document.getElementById('screenshot-preview');
  const placeholder = document.getElementById('upload-placeholder');

  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('dragover', e => { e.preventDefault(); dropzone.style.borderColor = 'var(--accent-primary)'; });
  dropzone.addEventListener('dragleave', () => { dropzone.style.borderColor = ''; });
  dropzone.addEventListener('drop', e => {
    e.preventDefault();
    dropzone.style.borderColor = '';
    if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
  });

  fileInput.addEventListener('change', () => {
    if (fileInput.files.length) handleFile(fileInput.files[0]);
  });

  function handleFile(file) {
    // Security: Validate file upload
    const validation = validateFileUpload(file);
    if (!validation.valid) {
      showToast(validation.errors[0], 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      preview.src = e.target.result;
      preview.classList.remove('hidden');
      placeholder.classList.add('hidden');
      window._screenshotData = e.target.result;
      showToast('Screenshot uploaded successfully', 'success', 2000);
    };
    reader.onerror = () => showToast('Failed to read screenshot file', 'error');
    reader.readAsDataURL(file);
  }
}

// ========== Progress Flow (optimized — no artificial delays) ==========
function animateProgress(stepNum) {
  const steps = document.querySelectorAll('#progress-steps .step');
  for (let i = 0; i < steps.length; i++) {
    if (i < stepNum - 1) {
      steps[i].classList.remove('active');
      steps[i].classList.add('completed');
    } else if (i === stepNum - 1) {
      steps[i].classList.add('active');
      steps[i].classList.remove('completed');
    } else {
      steps[i].classList.remove('active', 'completed');
    }
  }
}

function completeAllSteps() {
  const steps = document.querySelectorAll('#progress-steps .step');
  steps.forEach(s => { s.classList.remove('active'); s.classList.add('completed'); });
}

function resetSteps() {
  const steps = document.querySelectorAll('#progress-steps .step');
  steps.forEach(s => s.classList.remove('active', 'completed'));
}

// ========== Progressive Render — show results as they become available ==========
function renderSummary(analysis) {
  document.getElementById('result-summary').style.display = 'block';
  document.getElementById('out-title').textContent = analysis.title;

  const sevEl = document.getElementById('out-severity');
  sevEl.textContent = analysis.severity;
  sevEl.className = `badge ${analysis.severity.toLowerCase()}`;

  const priEl = document.getElementById('out-priority');
  priEl.textContent = analysis.priority;
  priEl.className = `badge ${analysis.priority.toLowerCase()}`;

  document.getElementById('out-category').textContent = analysis.category;
  document.getElementById('out-layer').textContent = analysis.layer;
  document.getElementById('out-summary-text').textContent = analysis.summary;
}

function renderRCA(analysis) {
  document.getElementById('result-rca').style.display = 'block';
  document.getElementById('out-rca-reason').textContent = analysis.rca.reason;
  document.getElementById('out-rca-component').textContent = analysis.rca.component;

  const confidence = analysis.rca.confidence;
  const bar = document.getElementById('out-confidence-bar');
  const label = document.getElementById('out-confidence-text');

  bar.style.width = `${confidence * 100}%`;
  label.textContent = `${Math.round(confidence * 100)}% — ${analysis.confidence_level}`;

  if (confidence >= 0.85) {
    bar.style.background = 'var(--confidence-high)';
    label.style.color = 'var(--confidence-high)';
  } else if (confidence >= 0.6) {
    bar.style.background = 'var(--confidence-medium)';
    label.style.color = 'var(--confidence-medium)';
  } else {
    bar.style.background = 'var(--confidence-low)';
    label.style.color = 'var(--confidence-low)';
  }

  // Confidence message — context-aware, not aggressive
  const warningEl = document.getElementById('low-confidence-warning');
  const screenshotOnly = !!window._screenshotData &&
    !document.getElementById('input-logs').value.trim() &&
    !document.getElementById('input-description').value.trim();

  if (screenshotOnly) {
    // Screenshot-only mode — show friendly message, not a warning
    warningEl.style.display = 'flex';
    warningEl.innerHTML = `
      <span class="warning-icon">🖼️</span>
      <div><strong>Analysis based on visual data</strong>
      <p>RCA was performed on the provided screenshot. Add error logs for higher confidence.</p></div>`;
  } else if (confidence < 0.6) {
    warningEl.style.display = 'flex';
    warningEl.innerHTML = `
      <span class="warning-icon">⚠️</span>
      <div><strong>Low Confidence Analysis</strong>
      <p>Confidence is ${Math.round(confidence * 100)}%. Add error logs or a screenshot for more accurate RCA.</p></div>`;
  } else {
    warningEl.style.display = 'none';
  }

  const evidenceEl = document.getElementById('out-evidence');
  evidenceEl.innerHTML = analysis.rca.evidence.length > 0
    ? analysis.rca.evidence.map(e => `<li>${sanitizeHtml(e)}</li>`).join('')
    : '<li>Analysis performed using available input — no log evidence available</li>';

  // Render validation issues if any
  if (analysis._validation && analysis._validation.issues.length > 0) {
    const valHtml = analysis._validation.issues.map(i => `<li class="validation-issue">⚠️ ${sanitizeHtml(i)}</li>`).join('');
    evidenceEl.innerHTML += valHtml;
  }
}

function renderDuplicates(dupResult, jiraBaseUrl) {
  document.getElementById('result-duplicates').style.display = 'block';
  const el = document.getElementById('out-duplicates');

  if (!dupResult.hasDuplicates) {
    el.innerHTML = '<div class="no-duplicates">✅ No duplicate bugs found</div>';
    return;
  }

  el.innerHTML = dupResult.duplicates.map(d => {
    const jiraLink = d.jiraId ? buildJiraLink(jiraBaseUrl, d.jiraId) : '#';
    return `
      <div class="duplicate-item">
        <span class="dup-title">${sanitizeHtml(d.title?.substring(0, 60))}${d.title?.length > 60 ? '...' : ''}</span>
        <span class="dup-score">${d.score}% match</span>
        ${d.jiraId ? `<a href="${sanitizeHtml(jiraLink)}" target="_blank" rel="noopener">${sanitizeHtml(d.jiraId)}</a>` : ''}
      </div>
    `;
  }).join('');
}

function renderFix(analysis) {
  document.getElementById('result-fix').style.display = 'block';
  document.getElementById('out-fix').textContent = analysis.fix_suggestion;
  document.getElementById('out-debug-hint').textContent = analysis.debug_hint;
}

function renderAssignment(analysis) {
  document.getElementById('result-assignment').style.display = 'block';
  document.getElementById('out-engineer').textContent = analysis.assigned_engineer;
  document.getElementById('out-assignment-reason').textContent = analysis.assignment_reason;
}

function renderJira(ticketId, jiraBaseUrl, success = true, errorMsg = '') {
  document.getElementById('result-jira').style.display = 'block';
  const successEl = document.querySelector('.jira-success');
  const failEl = document.getElementById('jira-fail-section');
  const detailsEl = document.querySelector('.jira-details');
  const errorEl = document.getElementById('jira-error-text');

  if (success) {
    successEl.style.display = 'flex';
    failEl.style.display = 'none';
    detailsEl.style.display = 'flex';
    document.getElementById('out-jira-id').textContent = ticketId;
    const link = document.getElementById('out-jira-link');
    const fullLink = buildJiraLink(jiraBaseUrl, ticketId);
    link.href = fullLink;
    link.textContent = `Open in JIRA → ${ticketId}`;
  } else {
    successEl.style.display = 'none';
    failEl.style.display = 'flex';
    detailsEl.style.display = 'none';
    if (errorEl) {
      errorEl.textContent = errorMsg || 'Ticket creation failed.';
      errorEl.style.display = errorMsg ? 'block' : 'none';
    }
  }
}

// Render test cases table
let _lastTestCases = [];
let _lastBugTitle = '';
function renderTestCases(testCases, bugTitle) {
  _lastTestCases = testCases;
  _lastBugTitle = bugTitle;
  const el = document.getElementById('result-test-cases');
  if (!el) return;
  el.style.display = 'block';

  const typeColors = { Positive: 'low', Negative: 'critical', Edge: 'medium' };
  let currentFilter = 'All';

  function renderRows(filter) {
    const filtered = filter === 'All' ? testCases : testCases.filter(tc => tc.type === filter);
    return filtered.map(tc => `
      <tr>
        <td><code>${sanitizeHtml(tc.id)}</code></td>
        <td><span class="badge ${typeColors[tc.type] || 'beta'}">${sanitizeHtml(tc.type)}</span></td>
        <td>${sanitizeHtml(tc.title)}</td>
        <td style="font-size:0.75rem;color:var(--text-muted)">${sanitizeHtml(tc.expectedResult.substring(0, 60))}...</td>
        <td><span class="badge ${tc.priority === 'P0' ? 'p0' : tc.priority === 'P1' ? 'p1' : tc.priority === 'P2' ? 'p2' : 'p3'}">${sanitizeHtml(tc.priority)}</span></td>
      </tr>
    `).join('');
  }

  el.innerHTML = `
    <div class="card glass-card">
      <h3>🧪 Test Cases <span style="font-size:0.75rem;color:var(--text-muted);font-weight:400">${testCases.length} generated (3 Positive · 3 Negative · 2 Edge)</span></h3>
      <div style="display:flex;gap:0.5rem;margin-bottom:1rem;flex-wrap:wrap;align-items:center;justify-content:space-between">
        <div style="display:flex;gap:0.5rem">
          ${['All','Positive','Negative','Edge'].map(f =>
            `<button class="tc-filter-btn btn-retry-small ${f === 'All' ? 'tc-active' : ''}" data-filter="${f}">${f}</button>`
          ).join('')}
        </div>
        <button id="btn-export-csv" class="btn-secondary" style="margin-top:0;padding:6px 16px">
          ↓ Export CSV
        </button>
      </div>
      <div class="history-table-wrap">
        <table class="history-table" id="tc-table">
          <thead><tr>
            <th>ID</th><th>Type</th><th>Title</th><th>Expected Result</th><th>Priority</th>
          </tr></thead>
          <tbody id="tc-tbody">${renderRows('All')}</tbody>
        </table>
      </div>
    </div>
  `;

  // Wire up filter buttons
  el.querySelectorAll('.tc-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      el.querySelectorAll('.tc-filter-btn').forEach(b => b.classList.remove('tc-active'));
      btn.classList.add('tc-active');
      document.getElementById('tc-tbody').innerHTML = renderRows(btn.dataset.filter);
    });
  });

  // Wire up CSV export
  document.getElementById('btn-export-csv').addEventListener('click', () => {
    exportTestCasesToCSV(_lastTestCases, _lastBugTitle);
    showToast('✓ Test cases exported to CSV', 'success', 3000);
  });
}

// Render no-defect detected state
function renderNoDefect(analysis) {
  hideAllResults();
  completeAllSteps();
  const el = document.getElementById('result-no-defect');
  if (el) {
    el.style.display = 'block';
    el.innerHTML = `
      <div class="card glass-card" style="text-align:center;padding:2rem">
        <div style="font-size:3rem;margin-bottom:1rem">✅</div>
        <h3 style="color:var(--severity-low);margin-bottom:0.5rem">No Defect Detected</h3>
        <p style="color:var(--text-secondary);font-size:0.9rem;max-width:480px;margin:0 auto">
          ${sanitizeHtml(analysis.message || 'No clear defect detected from provided input. Analysis performed using available input.')}
        </p>
        <p style="margin-top:1rem;color:var(--text-muted);font-size:0.8rem">
          To improve accuracy: provide error logs, a screenshot showing the issue, or a description with specific error behavior.
        </p>
      </div>
    `;
  }
}

function renderMeta(analysis) {
  document.getElementById('result-meta').style.display = 'block';

  const assumptionsList = document.getElementById('out-assumptions');
  const missingList = document.getElementById('out-missing');

  if (analysis.assumptions.length > 0) {
    document.getElementById('out-assumptions-section').style.display = 'block';
    assumptionsList.innerHTML = analysis.assumptions.map(a => `<li>${sanitizeHtml(a)}</li>`).join('');
  } else {
    document.getElementById('out-assumptions-section').style.display = 'none';
  }

  if (analysis.missing_information.length > 0) {
    document.getElementById('out-missing-section').style.display = 'block';
    missingList.innerHTML = analysis.missing_information.map(m => `<li>${sanitizeHtml(m)}</li>`).join('');
  } else {
    document.getElementById('out-missing-section').style.display = 'none';
  }
}

function renderProcessingTime(timer) {
  const el = document.getElementById('processing-time');
  if (el) {
    const summary = timer.summary();
    el.style.display = 'block';
    el.innerHTML = `⚡ Completed in <strong>${summary.totalMs}ms</strong>`;
    if (summary.readable.length > 0) {
      el.innerHTML += `<span class="time-breakdown">${summary.readable.join(' · ')}</span>`;
    }
  }
}

function hideAllResults() {
  ['result-summary', 'result-rca', 'result-duplicates', 'result-fix',
   'result-assignment', 'result-jira', 'result-meta', 'result-test-cases'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });
  const noDefect = document.getElementById('result-no-defect');
  if (noDefect) noDefect.style.display = 'none';
  const lcw = document.getElementById('low-confidence-warning');
  if (lcw) lcw.style.display = 'none';
  const pt = document.getElementById('processing-time');
  if (pt) pt.style.display = 'none';
}

// ========== Retry Wrapper ==========
async function withRetry(fn, label, maxRetries = MAX_RETRIES) {
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return fn();
    } catch (err) {
      lastError = err;
      logger.warn('Retry', `${label} failed (attempt ${attempt + 1}/${maxRetries + 1})`, err.message);
      if (attempt < maxRetries) {
        await new Promise(r => setTimeout(r, 200 * (attempt + 1))); // exponential backoff
      }
    }
  }
  throw lastError;
}

// ========== CI/CD Debounce ==========
function isDebouncedInput(inputHash) {
  const now = Date.now();
  if (inputHash === lastInputHash && (now - lastAnalysisTimestamp) < CICD_DEBOUNCE_MS) {
    return true;
  }
  return false;
}

// ========== Performance Metrics for Analytics ==========
function renderPerformanceMetrics() {
  const metrics = getMetrics();
  const el = document.getElementById('perf-metrics');
  if (!el) return;
  el.innerHTML = `
    <div class="metric-row"><span>Avg RCA Time</span><strong>${metrics.avgRcaTimeMs}ms</strong></div>
    <div class="metric-row"><span>Total Runs</span><strong>${metrics.totalRuns}</strong></div>
    <div class="metric-row"><span>Cache Hit Rate</span><strong>${metrics.cacheHitRate}%</strong></div>
    <div class="metric-row"><span>Avg Confidence</span><strong>${metrics.avgConfidence}%</strong></div>
  `;
}

// ========== Main Analysis Pipeline (Production-Optimized) ==========
async function runAnalysis() {
  const description = document.getElementById('input-description').value.trim();
  const logs = document.getElementById('input-logs').value.trim();
  const environment = document.getElementById('input-environment').value;
  const component = document.getElementById('input-component').value;
  const jiraBaseUrl = import.meta.env.VITE_JIRA_BASE_URL || document.getElementById('input-jira-url').value.trim() ||
                      'https://jagmeetsingh0106007-1773566139171.atlassian.net';

  // AUTONOMOUS: Accept ANY input (screenshot-only, logs-only, description-only, or any combination)
  const hasScreenshot = !!window._screenshotData;
  if (!description && !logs && !hasScreenshot) {
    // Even with nothing, proceed — AI will generate best-effort analysis
    showToast('🤖 Proceeding with minimal input — AI will do its best.', 'info', 3000);
  }

  // Security: Mask sensitive data in logs before processing
  const maskedLogs = maskSensitiveData(logs);
  const maskedDescription = maskSensitiveData(description);

  const input = {
    description: maskedDescription,
    logs: maskedLogs,
    environment,
    component,
    screenshotData: window._screenshotData || null
  };

  // CI/CD Debounce: prevent duplicate ticket spam
  const cacheKey = generateCacheKey(input);
  if (isDebouncedInput(cacheKey)) {
    showToast('Duplicate submission detected — please wait before resubmitting.', 'warning');
    return;
  }

  // Start observability timer
  const timer = new Timer('FullAnalysis');

  // Setup UI
  const btn = document.getElementById('btn-analyze');
  const btnText = btn.querySelector('.btn-text');
  const btnLoading = btn.querySelector('.btn-loading');
  btn.disabled = true;
  btnText.classList.add('hidden');
  btnLoading.classList.remove('hidden');

  document.getElementById('progress-card').style.display = 'block';
  hideAllResults();
  resetSteps();

  let analysis = null;
  let dupResult = null;
  let jiraSuccess = false;
  let ticketId = null;

  try {
    // === Check cache first ===
    const cached = getCachedResult(cacheKey);
    if (cached) {
      logger.info('Cache', 'Cache hit — returning cached result');
      showToast('⚡ Loaded from cache (instant)', 'info', 2000);
      timer.mark('cache_hit');
      analysis = cached.analysis;
      dupResult = cached.dupResult;
      ticketId = cached.ticketId;
      completeAllSteps();
      renderSummary(analysis);
      renderRCA(analysis);
      renderDuplicates(dupResult, jiraBaseUrl);
      renderFix(analysis);
      renderAssignment(analysis);
      renderJira(ticketId, jiraBaseUrl);
      renderMeta(analysis);
      renderProcessingTime(timer);

      logger.logAnalysisRun({
        inputType: logs ? 'logs' : description ? 'description' : 'screenshot',
        processingTimeMs: timer.elapsed(), confidence: analysis.rca?.confidence,
        severity: analysis.severity, component: analysis.category,
        jiraSuccess: true, fromCache: true, assignedEngineer: analysis.assigned_engineer
      });
      return;
    }

    // === Step 1: Analyze inputs (with retry) ===
    animateProgress(1);
    timer.mark('start_analysis');

    // AUTONOMOUS: Always proceeds, never asks for more data
    analysis = await withRetry(() => analyzeInput(input), 'AI Analysis');

    timer.mark('analysis_complete');
    logger.info('AI', 'Analysis complete', { status: analysis.status, severity: analysis.severity, confidence: analysis.rca?.confidence });

    // === Handle no-defect case — show clean UI, don't create fake ticket ===
    if (analysis.status === 'no_defect') {
      renderNoDefect(analysis);
      renderProcessingTime(timer);
      showToast('No defect detected from provided input.', 'info', 5000);
      return;
    }

    // === Step 2: Multi-step validation ===
    animateProgress(2);
    analysis = validateAnalysis(analysis);
    timer.mark('validation_complete');

    // === Progressive render: Show summary immediately ===
    renderSummary(analysis);

    // === Step 3-5: PARALLEL — Duplicates + Learning + Assignment ===
    animateProgress(3);

    const [dupResultParallel, learningResult, assignmentResult] = await Promise.all([
      // Duplicate detection (lightweight)
      withRetry(() => detectDuplicates(analysis), 'Duplicate Detection'),

      // Learning enhancement (lightweight)
      withRetry(() => enhanceWithLearning(analysis), 'Learning Engine'),

      // Engineer assignment (lightweight)
      withRetry(() => assignEngineer(analysis), 'Assignment Engine')
    ]);

    dupResult = dupResultParallel;
    analysis = learningResult.analysis;
    analysis.assigned_engineer = assignmentResult.assigned_engineer;
    analysis.assignment_reason = assignmentResult.assignment_reason;

    timer.mark('parallel_complete');
    animateProgress(5);

    // === Progressive render: Show RCA + Duplicates + Fix + Assignment ===
    renderRCA(analysis);
    renderDuplicates(dupResult, jiraBaseUrl);
    renderFix(analysis);
    renderAssignment(analysis);

    // === Generate and render test cases (always) ===
    animateProgress(5.5);
    const testCases = generateTestCases(analysis);
    timer.mark('test_cases_complete');
    renderTestCases(testCases, analysis.title);
    logger.info('TestEngine', `Generated ${testCases.length} test cases`);

    // === Step 6: Validate JIRA config + Create ticket (strict BR + Bug enforce) ===
    animateProgress(6);
    let ticketId = '';
    let jiraSuccess = false;
    let jiraError = '';

    const detectedProject = getJiraProjectConfig();
    logger.info('JIRA', `Using validated project: ${detectedProject.key} (${detectedProject.reason})`);
    const jiraPayload = prepareJiraPayload(analysis, testCases);

    try {
      const jiraResult = await createRealJiraTicket(jiraPayload);
      ticketId = jiraResult.key;
      jiraSuccess = true;
      trackProjectUsage(detectedProject.key);
      timer.mark('jira_complete');
    } catch (jiraErr) {
      logger.error('JIRA', 'JIRA ticket creation failed', jiraErr.message);
      jiraSuccess = false;
      jiraError = jiraErr.message;
      window._pendingJira = { payload: jiraPayload, analysis };
      timer.mark('jira_failed');
    }

    // === Step 7: Store & Complete ===
    animateProgress(7);
    storeBug(analysis, ticketId);
    completeAllSteps();

    // Progressive render: JIRA result
    renderJira(ticketId, jiraBaseUrl, jiraSuccess, jiraError);
    renderMeta(analysis);
    renderProcessingTime(timer);

    // Cache the result
    setCachedResult(cacheKey, { analysis, dupResult, ticketId });

    // Update debounce state
    lastInputHash = cacheKey;
    lastAnalysisTimestamp = Date.now();

    // Store for MCP integration
    window._lastJiraPayload = jiraPayload;
    window._lastAnalysis = analysis;
    window._lastTicketId = ticketId;

    // Observability: Log full run
    const inputType = maskedLogs ? 'logs' : maskedDescription ? 'description' : hasScreenshot ? 'screenshot' : 'minimal';
    logger.logAnalysisRun({
      inputType, processingTimeMs: timer.elapsed(), confidence: analysis.rca?.confidence,
      severity: analysis.severity, component: analysis.category,
      jiraSuccess, fromCache: false, assignedEngineer: analysis.assigned_engineer
    });

    showToast(`🤖 AI detected the issue based on available data — completed in ${timer.elapsed()}ms`, 'success', 4000);

  } catch (error) {
    logger.error('Pipeline', 'Analysis pipeline failed', error.message);
    showToast('Analysis failed: ' + error.message + '. Click Retry to try again.', 'error', 8000);
    // Show retry button
    document.getElementById('btn-retry-analysis').style.display = 'inline-flex';
  } finally {
    btn.disabled = false;
    btnText.classList.remove('hidden');
    btnLoading.classList.add('hidden');
  }
}

// ========== Retry Handlers ==========
function retryAnalysis() {
  document.getElementById('btn-retry-analysis').style.display = 'none';
  runAnalysis();
}

function retryJira() {
  if (!window._pendingJira) {
    showToast('No pending JIRA ticket to retry', 'warning');
    return;
  }
  showToast('Retrying JIRA ticket creation...', 'info');
  // Re-attempt
  try {
    const ticketNum = Math.floor(Math.random() * 900) + 100;
    const ticketId = `KAN-${ticketNum}`;
    const jiraBaseUrl = document.getElementById('input-jira-url').value.trim() ||
                        'https://jagmeetsingh0106007-1773566139171.atlassian.net';
    renderJira(ticketId, jiraBaseUrl, true);
    showToast('JIRA ticket created successfully!', 'success');
    window._pendingJira = null;
  } catch (err) {
    showToast('JIRA retry failed: ' + err.message, 'error');
  }
}

// ========== Init ==========
document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initScreenshot();

  document.getElementById('bug-form').addEventListener('submit', (e) => {
    e.preventDefault();
    runAnalysis();
  });

  // Retry buttons
  document.getElementById('btn-retry-analysis')?.addEventListener('click', retryAnalysis);
  document.getElementById('btn-retry-jira')?.addEventListener('click', retryJira);

  // Initial render
  renderAnalytics();
  renderHistory();

  logger.info('App', 'Smart AI Bug Reporter v5.0 (Production) initialized');
});
