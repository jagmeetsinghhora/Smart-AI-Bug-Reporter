// ============================================
// Main Application Controller
// ============================================

import { analyzeInput } from './ai-engine.js';
import { storeBug, enhanceWithLearning, findSimilarBugs } from './learning-engine.js';
import { detectDuplicates } from './duplicate-detector.js';
import { assignEngineer } from './assignment-engine.js';
import { prepareJiraPayload, buildJiraLink } from './jira-service.js';
import { renderAnalytics, renderHistory } from './analytics.js';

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

      if (target === 'analytics') renderAnalytics();
      if (target === 'history') renderHistory();
    });
  });
}

// ========== Screenshot Upload ==========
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
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      preview.src = e.target.result;
      preview.classList.remove('hidden');
      placeholder.classList.add('hidden');
      window._screenshotData = e.target.result;
    };
    reader.readAsDataURL(file);
  }
}

// ========== Progress Flow ==========
async function animateProgress(stepNum) {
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
  await sleep(400);
}

function completeAllSteps() {
  const steps = document.querySelectorAll('#progress-steps .step');
  steps.forEach(s => { s.classList.remove('active'); s.classList.add('completed'); });
}

function resetSteps() {
  const steps = document.querySelectorAll('#progress-steps .step');
  steps.forEach(s => s.classList.remove('active', 'completed'));
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ========== Render Results ==========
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

  const evidenceEl = document.getElementById('out-evidence');
  evidenceEl.innerHTML = analysis.rca.evidence.length > 0
    ? analysis.rca.evidence.map(e => `<li>${e}</li>`).join('')
    : '<li>No specific log evidence (based on description analysis)</li>';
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
        <span class="dup-title">${d.title?.substring(0, 60)}${d.title?.length > 60 ? '...' : ''}</span>
        <span class="dup-score">${d.score}% match</span>
        ${d.jiraId ? `<a href="${jiraLink}" target="_blank" rel="noopener">${d.jiraId}</a>` : ''}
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

function renderJira(ticketId, jiraBaseUrl) {
  document.getElementById('result-jira').style.display = 'block';
  document.getElementById('out-jira-id').textContent = ticketId;
  const link = document.getElementById('out-jira-link');
  const fullLink = buildJiraLink(jiraBaseUrl, ticketId);
  link.href = fullLink;
  link.textContent = `Open in JIRA → ${ticketId}`;
}

function renderMeta(analysis) {
  document.getElementById('result-meta').style.display = 'block';

  const assumptionsList = document.getElementById('out-assumptions');
  const missingList = document.getElementById('out-missing');

  if (analysis.assumptions.length > 0) {
    document.getElementById('out-assumptions-section').style.display = 'block';
    assumptionsList.innerHTML = analysis.assumptions.map(a => `<li>${a}</li>`).join('');
  } else {
    document.getElementById('out-assumptions-section').style.display = 'none';
  }

  if (analysis.missing_information.length > 0) {
    document.getElementById('out-missing-section').style.display = 'block';
    missingList.innerHTML = analysis.missing_information.map(m => `<li>${m}</li>`).join('');
  } else {
    document.getElementById('out-missing-section').style.display = 'none';
  }
}

function hideAllResults() {
  ['result-summary', 'result-rca', 'result-duplicates', 'result-fix',
   'result-assignment', 'result-jira', 'result-meta'].forEach(id => {
    document.getElementById(id).style.display = 'none';
  });
}

// ========== Main Analysis Pipeline ==========
async function runAnalysis() {
  const description = document.getElementById('input-description').value.trim();
  const logs = document.getElementById('input-logs').value.trim();
  const environment = document.getElementById('input-environment').value;
  const component = document.getElementById('input-component').value;
  const jiraBaseUrl = document.getElementById('input-jira-url').value.trim() ||
                      'https://jagmeetsingh0106007-1773566139171.atlassian.net';

  // Validate
  if (!description && !logs) {
    alert('Please provide at least a bug description or error logs.');
    return;
  }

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

  try {
    // Step 1: Analyze inputs
    await animateProgress(1);
    const input = {
      description,
      logs,
      environment,
      component,
      screenshotData: window._screenshotData || null
    };
    let analysis = analyzeInput(input);

    // Handle needs_more_info
    if (analysis.status === 'needs_more_info' && !analysis.partialAnalysis) {
      completeAllSteps();
      alert(analysis.question);
      return;
    }

    // Step 2: RCA
    await animateProgress(2);
    await sleep(500);

    // Step 3: Check duplicates
    await animateProgress(3);
    const dupResult = detectDuplicates(analysis);
    await sleep(400);

    // Step 4: Learning
    await animateProgress(4);
    const learning = enhanceWithLearning(analysis);
    analysis = learning.analysis;
    await sleep(400);

    // Step 5: Assign engineer
    await animateProgress(5);
    const assignment = assignEngineer(analysis);
    analysis.assigned_engineer = assignment.assigned_engineer;
    analysis.assignment_reason = assignment.assignment_reason;
    await sleep(400);

    // Step 6: Create JIRA ticket (simulate — actual creation via MCP)
    await animateProgress(6);
    const jiraPayload = prepareJiraPayload(analysis);

    // Generate a mock ticket ID for display
    // In production, this would come from the JIRA API response
    const ticketNum = Math.floor(Math.random() * 900) + 100;
    const ticketId = `KAN-${ticketNum}`;
    await sleep(600);

    // Step 7: Store & Complete
    await animateProgress(7);
    storeBug(analysis, ticketId);
    completeAllSteps();
    await sleep(200);

    // Render all results
    renderSummary(analysis);
    renderRCA(analysis);
    renderDuplicates(dupResult, jiraBaseUrl);
    renderFix(analysis);
    renderAssignment(analysis);
    renderJira(ticketId, jiraBaseUrl);
    renderMeta(analysis);

    // Store the JIRA payload for MCP integration
    window._lastJiraPayload = jiraPayload;
    window._lastAnalysis = analysis;
    window._lastTicketId = ticketId;

    console.log('[Smart Bug Reporter] Analysis complete:', analysis);
    console.log('[Smart Bug Reporter] JIRA payload:', jiraPayload);

  } catch (error) {
    console.error('[Smart Bug Reporter] Analysis failed:', error);
    alert('Analysis failed: ' + error.message);
  } finally {
    btn.disabled = false;
    btnText.classList.remove('hidden');
    btnLoading.classList.add('hidden');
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

  // Initial render for analytics & history
  renderAnalytics();
  renderHistory();
});
