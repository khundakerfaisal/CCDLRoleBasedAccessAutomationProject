import { test } from '@playwright/test';
import * as steps from '../ProcurementAndInventoryTest/specialNoteSheetBaseLocalPoTest/specialNotesheetBasedPoSteps';

test.describe('Special Notesheet based Local PO flow', () => {

    // Each step uses the documents of the step before it. If one fails, the rest are skipped.
    test.describe.configure({ mode: 'serial', timeout: steps.STEP_TIMEOUT });

    test.beforeEach(async ({ page }) => {
        await steps.login(page);
    });

    test('Step 1: Check product in Inventory', async ({ page }) => steps.checkProduct(page));
    test('Step 2: Create PR with budget and product', async ({ page }) => steps.createPR(page));
    test('Step 3: Create Special Notesheet', async ({ page }) => steps.createSpecialNotesheet(page));
    test('Step 4: Create Local PO from the Special Notesheet', async ({ page }) => steps.createLocalPO(page));
    test('Step 5: Check P-Usage deducted from budget', async ({ page }) => steps.checkBudgetUsage(page));
    test('Step 6: Create MRR and receive the product', async ({ page }) => steps.createMRR(page));

    // Last, so that a failure here does not skip the purchase steps
    test('Step 3, duplicate check: ERP refuses a second Special Notesheet', async ({ page }) => steps.checkDuplicateBlocked(page));
});

// npx playwright test tests/POM/specialNoteSheetBasedLocalPo.spec.js
