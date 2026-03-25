---
name: smart-bug-reporter
description: Autonomous AI skill for deep failure analysis, root cause identification, and high-quality bug report generation with developer-grade insights and JIRA integration.
version: 4.0
type: core-skill
---

# 🧠 Smart Bug Reporter (Enterprise-Grade)

## Objective
Act as an AI Debugging Engineer that analyzes multi-modal inputs, performs RCA, assigns severity/priority, and generates actionable bug reports.

## Activation
- Logs / stack traces
- Screenshots
- Test failures
- Monitoring alerts
- User bug descriptions

## Input Model
{
  "description": "string",
  "logs": ["string"],
  "screenshot": "base64|url",
  "metrics": {},
  "environment": "string",
  "code_context": "optional"
}

## Signal Priority
1. Logs / Stack trace
2. Metrics
3. Code context
4. Screenshot
5. User description

## Processing Pipeline
Input → Extraction → Context Merge → Conflict Resolution → RCA → Confidence → Fix → Output

## RCA Rules
- Identify component, layer, and cause
- Never override logs
- Provide explanation + confidence

## Confidence Model
- >0.85 High
- 0.6–0.85 Medium
- <0.6 Low → ask for more data

## Clarification Handling
If insufficient data:
{
  "status": "needs_more_info",
  "missing": ["logs"],
  "question": "Provide logs"
}

## Output Contract
{
  "title": "",
  "summary": "",
  "severity": "",
  "priority": "",
  "layer": "",
  "reproduction_steps": [],
  "expected_behavior": "",
  "actual_behavior": "",
  "rca": {
    "component": "",
    "reason": "",
    "confidence": 0.0
  },
  "fix_suggestion": "",
  "debug_hint": "",
  "confidence_level": "",
  "assumptions": [],
  "missing_information": []
}

## Severity Logic
Crash/Data loss → Critical  
Feature broken → High  
Partial issue → Medium  
Cosmetic → Low  

## Priority Logic
Blocks users → P0  
Major issue → P1  
Moderate → P2  
Minor → P3  

## Failure Modes
Incomplete:
{
  "status": "incomplete",
  "reason": "missing logs"
}

Conflict:
{
  "status": "conflict",
  "resolution": "logs prioritized"
}

## Safety
- No hallucination
- Mask secrets
- Always include confidence

## JIRA Integration
- title
- description
- priority
- severity
- attachments

## MVP Roadmap
Phase 1: Logs + RCA  
Phase 2: JIRA  
Phase 3: Multi-modal  
Phase 4: Learning system  

## Non-Negotiables
- No fake RCA
- Always actionable output
- Strict schema compliance

