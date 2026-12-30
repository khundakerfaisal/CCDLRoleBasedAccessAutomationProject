import { test } from '@playwright/test';
import { login, withRFQ, STEP_TIMEOUT } from './noteSheetBasedPoSteps';

test('Notesheet PO with RFQ: Create PR with budget and product', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await withRFQ.createPR(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/NoteSheetBaseLocalPoTest/NotesheetRFQ2PurchaseRequisition.spec.js
