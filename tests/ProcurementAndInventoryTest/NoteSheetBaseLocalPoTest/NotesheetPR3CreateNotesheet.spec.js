import { test } from '@playwright/test';
import { login, withPR, STEP_TIMEOUT } from './noteSheetBasedPoSteps';

test('Notesheet PO with PR: Create PR based Notesheet', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await withPR.createNotesheetFromPR(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/NoteSheetBaseLocalPoTest/NotesheetPR3CreateNotesheet.spec.js
