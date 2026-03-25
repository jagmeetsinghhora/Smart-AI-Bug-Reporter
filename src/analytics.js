// ============================================
// Analytics Renderer
// ============================================

import { getAnalytics, getAllBugs } from './learning-engine.js';

function createBar(label, value, max, colorClass) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return `
    <div class="bar-row">
      <span class="bar-label">${label}</span>
      <div class="bar-track">
        <div class="bar-fill ${colorClass}" style="width: ${Math.max(pct, 5)}%">${value}</div>
      </div>
    </div>
  `;
}

export function renderAnalytics() {
  const analytics = getAnalytics();

  // Stat cards
  document.getElementById('stat-total').textContent = analytics.total;
  document.getElementById('stat-critical').textContent = analytics.critical;
  document.getElementById('stat-high').textContent = analytics.high;
  document.getElementById('stat-resolved').textContent = analytics.resolved;

  // Severity chart
  const severityEl = document.getElementById('chart-severity');
  const maxSeverity = Math.max(...Object.values(analytics.bySeverity), 1);
  const severityColors = { Critical: 'critical', High: 'high', Medium: 'medium', Low: 'low' };
  severityEl.innerHTML = Object.entries(analytics.bySeverity).length > 0
    ? Object.entries(analytics.bySeverity)
        .map(([sev, count]) => createBar(sev, count, maxSeverity, severityColors[sev] || 'accent'))
        .join('')
    : '<div class="empty-state">No data yet</div>';

  // Component chart
  const componentEl = document.getElementById('chart-component');
  const maxComp = Math.max(...Object.values(analytics.byComponent), 1);
  componentEl.innerHTML = Object.entries(analytics.byComponent).length > 0
    ? Object.entries(analytics.byComponent)
        .map(([comp, count]) => createBar(comp, count, maxComp, 'accent'))
        .join('')
    : '<div class="empty-state">No data yet</div>';

  // RCA chart
  const rcaEl = document.getElementById('chart-rca');
  const sortedRCA = Object.entries(analytics.topRCAs).sort((a, b) => b[1] - a[1]).slice(0, 5);
  rcaEl.innerHTML = sortedRCA.length > 0
    ? sortedRCA.map(([rca, count]) =>
        `<div class="rca-item"><span class="rca-count">${count}</span><span>${rca}</span></div>`
      ).join('')
    : '<div class="empty-state">No data yet</div>';

  // Workload chart
  const workloadEl = document.getElementById('chart-workload');
  const maxWork = Math.max(...Object.values(analytics.byEngineer), 1);
  workloadEl.innerHTML = Object.entries(analytics.byEngineer).length > 0
    ? Object.entries(analytics.byEngineer)
        .map(([eng, count]) => createBar(eng, count, maxWork, 'accent'))
        .join('')
    : '<div class="empty-state">No data yet</div>';
}

export function renderHistory() {
  const bugs = getAllBugs();
  const tbody = document.getElementById('history-body');
  const emptyState = document.getElementById('history-empty');

  if (bugs.length === 0) {
    emptyState.style.display = 'block';
    tbody.innerHTML = '';
    return;
  }

  emptyState.style.display = 'none';
  tbody.innerHTML = bugs
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .map(bug => `
      <tr>
        <td>${new Date(bug.timestamp).toLocaleDateString()}</td>
        <td>${bug.title?.substring(0, 50) || 'Untitled'}${bug.title?.length > 50 ? '...' : ''}</td>
        <td><span class="badge ${bug.severity?.toLowerCase()}">${bug.severity}</span></td>
        <td>${bug.category || '-'}</td>
        <td>${bug.assigned_engineer || '-'}</td>
        <td>${bug.jiraId ? `<a href="#" class="jira-link">${bug.jiraId}</a>` : '-'}</td>
        <td>${Math.round((bug.confidence || 0) * 100)}%</td>
      </tr>
    `).join('');
}
