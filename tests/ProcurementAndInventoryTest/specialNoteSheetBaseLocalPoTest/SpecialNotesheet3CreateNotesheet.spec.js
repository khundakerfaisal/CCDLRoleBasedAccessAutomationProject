import { test } from '@playwright/test';
import { login, createSpecialNotesheet, STEP_TIMEOUT } from './specialNotesheetBasedPoSteps';

test('Special Notesheet PO: Create Special Notesheet', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await createSpecialNotesheet(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/specialNoteSheetBaseLocalPoTest/SpecialNotesheet3CreateNotesheet.spec.js
