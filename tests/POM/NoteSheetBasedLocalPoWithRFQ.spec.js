import { test } from '@playwright/test';
import { login, withRFQ as steps, STEP_TIMEOUT } from '../ProcurementAndInventoryTest/NoteSheetBaseLocalPoTest/noteSheetBasedPoSteps';

test.describe('Notesheet based Local PO flow with RFQ', () => {

    // Each step uses the documents of the step before it. If one fails, the rest are skipped.
    test.describe.configure({ mode: 'serial', timeout: STEP_TIMEOUT });

    test.beforeEach(async ({ page }) => {
        await login(page);
    });

    test('Step 1: Check product in Inventory', async ({ page }) => steps.checkProduct(page));
    test('Step 2: Create PR with budget and product', async ({ page }) => steps.createPR(page));
    test('Before Step 4: Create RFQ with one quotation', async ({ page }) => steps.createRfq(page));
    test('Step 4: Create RFQ based Notesheet', async ({ page }) => steps.createNotesheetFromRfq(page));
    test('Step 5: Create Local PO from the Notesheet', async ({ page }) => steps.createLocalPO(page));
    test('Step 6: Check P-Usage deducted from budget', async ({ page }) => steps.checkBudgetUsage(page));
    test('Step 7: Create MRR and receive the product', async ({ page }) => steps.createMRR(page));

    // Last, so that a failure here does not skip the purchase steps
    test('Step 4, validation: ERP refuses an RFQ with multiple quotations', async ({ page }) => steps.checkMultipleQuotationsBlocked(page));
});

// npx playwright test tests/POM/NoteSheetBasedLocalPoWithRFQ.spec.js
