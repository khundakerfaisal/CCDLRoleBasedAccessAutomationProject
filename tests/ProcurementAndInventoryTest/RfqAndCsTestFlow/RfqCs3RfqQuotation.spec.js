import { test } from '@playwright/test';
import { login, createRfq, STEP_TIMEOUT } from './rfqCsBasedPoSteps';

test('Create RFQ with multiple vendor quotations', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await createRfq(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/RfqAndCsTestFlow/RfqCs3RfqQuotation.spec.js
