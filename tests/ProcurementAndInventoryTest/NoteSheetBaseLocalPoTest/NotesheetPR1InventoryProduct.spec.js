import { test } from '@playwright/test';
import { login, withPR, STEP_TIMEOUT } from './noteSheetBasedPoSteps';

test('Notesheet PO with PR: Check product in Inventory', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await withPR.checkProduct(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/NoteSheetBaseLocalPoTest/NotesheetPR1InventoryProduct.spec.js
