import { test } from '@playwright/test';
import { login, selectLowestVendor, STEP_TIMEOUT } from './rfqCsBasedPoSteps';

test('Select the lowest price vendor', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await selectLowestVendor(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/RfqAndCsTestFlow/RfqCs4ComparativeStatement.spec.js
