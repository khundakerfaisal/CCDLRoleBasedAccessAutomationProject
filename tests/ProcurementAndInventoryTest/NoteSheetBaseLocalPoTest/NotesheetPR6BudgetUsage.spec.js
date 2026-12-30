import { test } from '@playwright/test';
import { login, withPR, STEP_TIMEOUT } from './noteSheetBasedPoSteps';

test('Notesheet PO with PR: Check P-Usage deducted from budget', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await withPR.checkBudgetUsage(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/NoteSheetBaseLocalPoTest/NotesheetPR6BudgetUsage.spec.js
