import { test } from '@playwright/test';
import { login, createPR, STEP_TIMEOUT } from './rfqCsBasedPoSteps';

test('Create PR with budget and product', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await createPR(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/RfqAndCsTestFlow/RfqCs2PurchaseRequisition.spec.js
