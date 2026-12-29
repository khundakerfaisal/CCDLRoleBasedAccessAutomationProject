import { test } from '@playwright/test';
import { login, checkDuplicateBlocked, STEP_TIMEOUT } from './specialNotesheetBasedPoSteps';

test('Special Notesheet PO: ERP refuses a duplicate Special Notesheet', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await checkDuplicateBlocked(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/specialNoteSheetBaseLocalPoTest/SpecialNotesheet3DuplicateCheck.spec.js
