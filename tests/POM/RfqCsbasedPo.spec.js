import { test } from '@playwright/test';
// import * as steps from '../ProcurementAndInventoryTest/rfqCsBasedPoSteps';
import * as steps from '../ProcurementAndInventoryTest/RfqAndCsTestFlow/rfqCsBasedPoSteps';

test.describe('RFQ and CS based Local PO flow', () => {

    // Each step uses the documents of the step before it. If one fails, the rest are skipped.
    test.describe.configure({ mode: 'serial', timeout: steps.STEP_TIMEOUT });

    test.beforeEach(async ({ page }) => {
        await steps.login(page);
    });

    test('Step 1: Check product in Inventory', async ({ page }) => steps.checkProduct(page));
    test('Step 2: Create PR with budget and product', async ({ page }) => steps.createPR(page));
    test('Step 3: Create RFQ with multiple vendor quotations', async ({ page }) => steps.createRfq(page));
    test('Step 4: Select the lowest price vendor', async ({ page }) => steps.selectLowestVendor(page));
    test('Step 5: Create Local PO with approval', async ({ page }) => steps.createLocalPO(page));
    test('Step 6: Check P-Usage deducted from budget', async ({ page }) => steps.checkBudgetUsage(page));
    test('Step 7: Create MRR and receive the product', async ({ page }) => steps.createMRR(page));
});

// npx playwright test tests/POM/RfqCsbasedPo.spec.js
