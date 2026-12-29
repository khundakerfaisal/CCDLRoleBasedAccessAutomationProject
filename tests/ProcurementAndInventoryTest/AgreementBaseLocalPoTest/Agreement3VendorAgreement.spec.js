import { test } from '@playwright/test';
import { login, createAgreement, STEP_TIMEOUT } from './agreementBasedPoSteps';

test('Agreement PO: Create vendor agreement', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await createAgreement(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/AgreementBaseLocalPoTest/Agreement3VendorAgreement.spec.js
