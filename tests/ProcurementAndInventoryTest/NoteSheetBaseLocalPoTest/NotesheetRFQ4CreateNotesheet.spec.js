import { test } from '@playwright/test';
import { login, withRFQ, STEP_TIMEOUT } from './noteSheetBasedPoSteps';

test('Notesheet PO with RFQ: Create RFQ based Notesheet', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await withRFQ.createNotesheetFromRfq(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/NoteSheetBaseLocalPoTest/NotesheetRFQ4CreateNotesheet.spec.js
