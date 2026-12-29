import { test } from '@playwright/test';
import { login, createLocalPO, STEP_TIMEOUT } from './agreementBasedPoSteps';

test('Agreement PO: Create Local PO from the agreement', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await createLocalPO(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/AgreementBaseLocalPoTest/Agreement5LocalPO.spec.js
