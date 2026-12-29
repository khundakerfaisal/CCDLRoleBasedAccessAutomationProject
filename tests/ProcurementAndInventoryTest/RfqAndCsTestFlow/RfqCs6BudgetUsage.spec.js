import { test } from '@playwright/test';
import { login, checkBudgetUsage, STEP_TIMEOUT } from './rfqCsBasedPoSteps';

test('Check P-Usage deducted from budget', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await checkBudgetUsage(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/RfqAndCsTestFlow/RfqCs6BudgetUsage.spec.js
