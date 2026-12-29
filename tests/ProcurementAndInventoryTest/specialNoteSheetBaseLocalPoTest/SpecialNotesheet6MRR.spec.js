import { test } from '@playwright/test';
import { login, createMRR, STEP_TIMEOUT } from './specialNotesheetBasedPoSteps';

test('Special Notesheet PO: Create MRR and receive the product', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await createMRR(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/specialNoteSheetBaseLocalPoTest/SpecialNotesheet6MRR.spec.js
