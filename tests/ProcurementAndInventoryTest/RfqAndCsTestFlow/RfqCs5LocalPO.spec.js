import { test } from '@playwright/test';
import { login, createLocalPO, STEP_TIMEOUT } from './rfqCsBasedPoSteps';

test('Create Local PO with approval', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await createLocalPO(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/RfqAndCsTestFlow/RfqCs5LocalPO.spec.js
