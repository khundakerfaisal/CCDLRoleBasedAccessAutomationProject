import { test } from '@playwright/test';
import { login, withPR, STEP_TIMEOUT } from './noteSheetBasedPoSteps';

test('Notesheet PO with PR: Create MRR and receive the product', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await withPR.createMRR(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/NoteSheetBaseLocalPoTest/NotesheetPR7MRR.spec.js
