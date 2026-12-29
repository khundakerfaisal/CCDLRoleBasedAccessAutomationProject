import { test } from '@playwright/test';
import { login, checkProduct, STEP_TIMEOUT } from './specialNotesheetBasedPoSteps';

test('Special Notesheet PO: Check product in Inventory', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await checkProduct(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/specialNoteSheetBaseLocalPoTest/SpecialNotesheet1InventoryProduct.spec.js
