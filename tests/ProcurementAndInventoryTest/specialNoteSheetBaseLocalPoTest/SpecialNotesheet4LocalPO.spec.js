import { test } from '@playwright/test';
import { login, createLocalPO, STEP_TIMEOUT } from './specialNotesheetBasedPoSteps';

test('Special Notesheet PO: Create Local PO from the Special Notesheet', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await createLocalPO(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/specialNoteSheetBaseLocalPoTest/SpecialNotesheet4LocalPO.spec.js
