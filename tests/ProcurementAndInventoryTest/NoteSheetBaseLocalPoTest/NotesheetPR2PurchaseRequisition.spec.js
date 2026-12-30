import { test } from '@playwright/test';
import { login, withPR, STEP_TIMEOUT } from './noteSheetBasedPoSteps';

test('Notesheet PO with PR: Create PR with budget and product', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await withPR.createPR(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/NoteSheetBaseLocalPoTest/NotesheetPR2PurchaseRequisition.spec.js
