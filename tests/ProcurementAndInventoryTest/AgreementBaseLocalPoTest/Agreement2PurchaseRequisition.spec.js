import { test } from '@playwright/test';
import { login, createPR, STEP_TIMEOUT } from './agreementBasedPoSteps';

test('Agreement PO: Create PR with budget and product', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await createPR(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/AgreementBaseLocalPoTest/Agreement2PurchaseRequisition.spec.js
