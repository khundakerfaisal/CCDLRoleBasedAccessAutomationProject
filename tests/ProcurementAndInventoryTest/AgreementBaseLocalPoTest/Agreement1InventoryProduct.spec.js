import { test } from '@playwright/test';
import { login, checkProduct, STEP_TIMEOUT } from './agreementBasedPoSteps';

test('Agreement PO: Check product in Inventory', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await checkProduct(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/AgreementBaseLocalPoTest/Agreement1InventoryProduct.spec.js
