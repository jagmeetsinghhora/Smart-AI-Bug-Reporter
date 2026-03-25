// ============================================
// Test Case Engine — generates structured test cases
// Always: 3 positive + 3 negative + 2 edge cases
// ============================================

/**
 * Test case templates by component + pattern type
 */
const TEST_TEMPLATES = {
  payment: {
    positive: [
      'Verify checkout completes with valid payment details',
      'Verify coupon code applies correct discount to cart total',
      'Verify order confirmation email is sent after successful payment',
    ],
    negative: [
      'Verify appropriate error shown when payment card is declined',
      'Verify invalid coupon code shows error and does not modify total',
      'Verify checkout fails gracefully with expired payment method',
    ],
    edge: [
      'Verify cart total with 100% discount coupon applied',
      'Verify simultaneous checkout by same user on two devices',
    ],
  },
  auth: {
    positive: [
      'Verify user can login with valid credentials',
      'Verify session persists across page refresh',
      'Verify logout clears session and redirects to login page',
    ],
    negative: [
      'Verify login fails with incorrect password and shows error',
      'Verify account locks after 5 consecutive failed login attempts',
      'Verify expired token triggers re-authentication flow',
    ],
    edge: [
      'Verify login with special characters in username/password',
      'Verify simultaneous login from two browsers',
    ],
  },
  frontend: {
    positive: [
      'Verify UI elements render correctly on 1080p resolution',
      'Verify interactive elements respond to user actions correctly',
      'Verify page loads within acceptable time threshold',
    ],
    negative: [
      'Verify correct error state shown when API returns 500',
      'Verify UI handles empty data states gracefully',
      'Verify form validation prevents invalid submission',
    ],
    edge: [
      'Verify UI layout on minimum supported screen size (320px)',
      'Verify behavior with browser zoom at 200%',
    ],
  },
  backend: {
    positive: [
      'Verify API returns 200 with correct response for valid request',
      'Verify service handles concurrent requests without errors',
      'Verify data is persisted correctly after successful operation',
    ],
    negative: [
      'Verify API returns proper error code for malformed request',
      'Verify service handles database connection failure gracefully',
      'Verify rate limiting kicks in after threshold exceeded',
    ],
    edge: [
      'Verify service behavior with maximum payload size',
      'Verify response when upstream dependency is unavailable',
    ],
  },
  database: {
    positive: [
      'Verify data is inserted correctly with valid schema',
      'Verify query returns expected results for known dataset',
      'Verify indexes improve query performance within threshold',
    ],
    negative: [
      'Verify constraint violation returns appropriate error',
      'Verify transaction rolls back on failure',
      'Verify duplicate key error is handled without data corruption',
    ],
    edge: [
      'Verify behavior with null values in optional fields',
      'Verify performance with 1M+ row dataset',
    ],
  },
  api: {
    positive: [
      'Verify API returns correct data format for standard request',
      'Verify authentication header is required and validated',
      'Verify pagination works correctly for large result sets',
    ],
    negative: [
      'Verify 401 returned for missing or invalid auth token',
      'Verify 400 returned for missing required parameters',
      'Verify 404 returned for non-existent resource',
    ],
    edge: [
      'Verify behavior with empty request body',
      'Verify response with special characters in query parameters',
    ],
  },
  infra: {
    positive: [
      'Verify service restarts automatically after crash',
      'Verify health check endpoint returns 200 when service is healthy',
      'Verify deployment completes within expected time window',
    ],
    negative: [
      'Verify alert triggers when CPU exceeds 90% threshold',
      'Verify graceful degradation when downstream service is down',
      'Verify rollback succeeds when deployment fails',
    ],
    edge: [
      'Verify system behavior during peak load (10x normal traffic)',
      'Verify data integrity after unexpected container restart',
    ],
  },
};

const FALLBACK_TEMPLATES = TEST_TEMPLATES.backend;

/**
 * Generate specific test case steps from analysis context
 */
function generateTestSteps(type, analysis, templateTitle) {
  const component = analysis.category || 'system';
  const issue = analysis.title || 'the reported issue';

  if (type === 'positive') {
    return [
      `Set up ${component} environment with valid test data`,
      `Perform the action related to: ${issue}`,
      `Verify the expected behavior occurs`,
      `Confirm no errors or warnings in logs`,
    ];
  } else if (type === 'negative') {
    return [
      `Set up ${component} environment with invalid/boundary test data`,
      `Attempt the action knowing it should fail for: ${issue}`,
      `Verify the system returns appropriate error or handles gracefully`,
      `Confirm no data corruption or unhandled exceptions`,
    ];
  } else {
    return [
      `Set up edge case scenario for: ${issue}`,
      `Execute with extreme or boundary input values`,
      `Observe system behavior under edge conditions`,
      `Verify stability and no silent failures`,
    ];
  }
}

/**
 * Main test case generator
 * Always generates 3 positive + 3 negative + 2 edge = 8 total
 */
export function generateTestCases(analysis) {
  const component = analysis.category || 'backend';
  const templates = TEST_TEMPLATES[component] || FALLBACK_TEMPLATES;

  const testCases = [];

  // 3 Positive test cases
  templates.positive.forEach((title, i) => {
    testCases.push({
      id: `TC-P${i + 1}`,
      type: 'Positive',
      title,
      steps: generateTestSteps('positive', analysis, title),
      expectedResult: `System completes action successfully. No errors. Data is correct.`,
      testData: `Valid ${component} test data — see RCA: ${analysis.rca?.component || component}`,
      priority: analysis.priority || 'P2',
    });
  });

  // 3 Negative test cases
  templates.negative.forEach((title, i) => {
    testCases.push({
      id: `TC-N${i + 1}`,
      type: 'Negative',
      title,
      steps: generateTestSteps('negative', analysis, title),
      expectedResult: `System handles invalid input gracefully with appropriate error message.`,
      testData: `Invalid/boundary test data relevant to: ${analysis.title}`,
      priority: analysis.priority || 'P2',
    });
  });

  // 2 Edge case test cases
  templates.edge.forEach((title, i) => {
    testCases.push({
      id: `TC-E${i + 1}`,
      type: 'Edge',
      title,
      steps: generateTestSteps('edge', analysis, title),
      expectedResult: `System remains stable, no crashes, handles edge case per spec.`,
      testData: `Edge/extreme values for: ${component} component`,
      priority: 'P3',
    });
  });

  return testCases;
}

/**
 * Export test cases to CSV (downloadable without external libs)
 */
export function exportTestCasesToCSV(testCases, bugTitle) {
  const headers = ['ID', 'Type', 'Title', 'Steps', 'Expected Result', 'Test Data', 'Priority'];
  const rows = testCases.map(tc => [
    tc.id,
    tc.type,
    tc.title,
    tc.steps.join(' | '),
    tc.expectedResult,
    tc.testData,
    tc.priority,
  ]);

  const csvContent = [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `test-cases-${bugTitle.replace(/[^a-z0-9]/gi, '-').toLowerCase().substring(0, 40)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
