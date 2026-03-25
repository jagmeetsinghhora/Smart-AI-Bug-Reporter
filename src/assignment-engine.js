// ============================================
// Auto-Assignment Engine
// ============================================

import { getFastestEngineer } from './learning-engine.js';

// Engineer roster with component ownership
const ENGINEER_ROSTER = [
  { name: 'Arjun Sharma', expertise: ['frontend', 'mobile'], components: ['frontend', 'mobile'], workload: 0 },
  { name: 'Priya Patel', expertise: ['backend', 'api', 'database'], components: ['backend', 'api'], workload: 0 },
  { name: 'Rahul Gupta', expertise: ['infra', 'database'], components: ['infra', 'database'], workload: 0 },
  { name: 'Sneha Reddy', expertise: ['auth', 'security', 'backend'], components: ['auth'], workload: 0 },
  { name: 'Vikram Singh', expertise: ['payment', 'backend', 'api'], components: ['payment'], workload: 0 },
  { name: 'Ananya Iyer', expertise: ['frontend', 'mobile', 'api'], components: ['frontend', 'mobile'], workload: 0 },
];

/**
 * Assign engineer based on:
 * 1. Component ownership
 * 2. Historical bug resolution data (from learning engine)
 * 3. Engineer expertise
 * 4. Workload balance
 */
export function assignEngineer(analysis) {
  const component = analysis.category || 'backend';
  let assignedEngineer = null;
  let reason = '';

  // Step 1: Check historical data for fastest resolver
  const historicalBest = getFastestEngineer(component);
  if (historicalBest) {
    assignedEngineer = historicalBest;
    reason = `This engineer handled similar ${component} issues and resolved them efficiently`;
    return { assigned_engineer: assignedEngineer, assignment_reason: reason };
  }

  // Step 2: Find component owner
  const componentOwner = ENGINEER_ROSTER.find(e => e.components.includes(component));
  if (componentOwner) {
    assignedEngineer = componentOwner.name;
    reason = `Owner of the ${component} component`;
    return { assigned_engineer: assignedEngineer, assignment_reason: reason };
  }

  // Step 3: Find by expertise match
  const expertMatch = ENGINEER_ROSTER.find(e => e.expertise.includes(component));
  if (expertMatch) {
    assignedEngineer = expertMatch.name;
    reason = `Expert in ${component} related technologies`;
    return { assigned_engineer: assignedEngineer, assignment_reason: reason };
  }

  // Step 4: Fallback — assign to engineer with lowest workload
  const sortedByWorkload = [...ENGINEER_ROSTER].sort((a, b) => a.workload - b.workload);
  assignedEngineer = sortedByWorkload[0].name;
  reason = 'Assigned based on workload balance (no specific component owner found)';

  return { assigned_engineer: assignedEngineer, assignment_reason: reason };
}

/**
 * Get engineer roster for display
 */
export function getEngineerRoster() {
  return ENGINEER_ROSTER;
}
