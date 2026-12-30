import { test } from '@playwright/test';
import { login, withRFQ, STEP_TIMEOUT } from './noteSheetBasedPoSteps';

test('Notesheet PO with RFQ: Create MRR and receive the product', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await withRFQ.createMRR(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/NoteSheetBaseLocalPoTest/NotesheetRFQ7MRR.spec.js
