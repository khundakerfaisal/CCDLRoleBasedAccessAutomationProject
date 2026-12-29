import { test } from '@playwright/test';
import { login, checkBudgetUsage, STEP_TIMEOUT } from './specialNotesheetBasedPoSteps';

test('Special Notesheet PO: Check P-Usage deducted from budget', async ({ page }) => {
    test.setTimeout(STEP_TIMEOUT);
    await login(page);
    await checkBudgetUsage(page);
});

// npx playwright test tests/ProcurementAndInventoryTest/specialNoteSheetBaseLocalPoTest/SpecialNotesheet5BudgetUsage.spec.js
