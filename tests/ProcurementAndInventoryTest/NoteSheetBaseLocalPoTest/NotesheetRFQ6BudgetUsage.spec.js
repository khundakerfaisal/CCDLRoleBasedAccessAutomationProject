import { test } from '@playwright/test';
import { login, withRFQ, STEP_TIMEOUT } from './noteSheetBasedPoSteps';

test('Notesheet PO with RFQ: Check P-Usage deducted from budget', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await withRFQ.checkBudgetUsage(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/NoteSheetBaseLocalPoTest/NotesheetRFQ6BudgetUsage.spec.js
