import { test } from '@playwright/test';
import { login, checkProduct, STEP_TIMEOUT } from './rfqCsBasedPoSteps';

test('Check product in Inventory', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await checkProduct(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/RfqAndCsTestFlow/RfqCs1InventoryProduct.spec.js
