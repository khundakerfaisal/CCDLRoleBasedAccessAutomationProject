import { test } from '@playwright/test';
import { login, checkBudgetUsage, STEP_TIMEOUT } from './agreementBasedPoSteps';

test('Agreement PO: Check P-Usage deducted from budget', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await checkBudgetUsage(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/AgreementBaseLocalPoTest/Agreement6BudgetUsage.spec.js
