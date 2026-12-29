import { test } from '@playwright/test';
import { login, createMRR, STEP_TIMEOUT } from './agreementBasedPoSteps';

test('Agreement PO: Create MRR and receive the product', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await createMRR(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/AgreementBaseLocalPoTest/Agreement7MRR.spec.js
