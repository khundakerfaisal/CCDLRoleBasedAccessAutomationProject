import { test } from '@playwright/test';
import { login, withRFQ, STEP_TIMEOUT } from './noteSheetBasedPoSteps';

test('Notesheet PO with RFQ: Create Local PO from the Notesheet', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await withRFQ.createLocalPO(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/NoteSheetBaseLocalPoTest/NotesheetRFQ5LocalPO.spec.js
