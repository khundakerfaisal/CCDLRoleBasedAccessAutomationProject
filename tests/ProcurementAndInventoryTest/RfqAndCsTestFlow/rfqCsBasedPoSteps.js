// Steps and assertions of the RFQ/CS based PO flow.
// The single test cases in this folder and the suite tests/POM/RfqCsbasedPo.spec.js both use them.
import { test, expect } from '@playwright/test';
import fs from 'fs';
import LoginPage from '../../../Pages/LoginPage';
import InventoryProductPage from '../../../Pages/ProcurementAndInventory/RFQAndCsFlowPages/RfqCsInventoryProduct';
import PurchaseRequisitionPage from '../../../Pages/ProcurementAndInventory/RFQAndCsFlowPages/RfqCsPurchaseRequisition';
import RfqQuotationPage from '../../../Pages/ProcurementAndInventory/RFQAndCsFlowPages/RfqCsRfqQuotation';
import ComparativeStatementPage from '../../../Pages/ProcurementAndInventory/RFQAndCsFlowPages/RfqCsComparativeStatement';
import LocalPOPage from '../../../Pages/ProcurementAndInventory/RFQAndCsFlowPages/RfqCsLocalPO';
import BudgetUsagePage from '../../../Pages/ProcurementAndInventory/RFQAndCsFlowPages/RfqCsBudgetUsage';
import MRRPage from '../../../Pages/ProcurementAndInventory/RFQAndCsFlowPages/RfqCsMRR';

const readJson = file => JSON.parse(fs.readFileSync(`./tests/resources/${file}`, 'utf8'));
const RUN_FILE = './tests/resources/RfqCsBasedPoRun.json';
const data = readJson('RfqCsBasedPoData.json');

export const STEP_TIMEOUT = 240000;

// Each step saves its document numbers so the next step continues the same purchase.
function saveRun(values, reset = false) {
    const run = reset ? {} : loadRun();
    fs.writeFileSync(RUN_FILE, JSON.stringify({ ...run, ...values }, null, 2));
}

function loadRun(...needed) {
    const run = fs.existsSync(RUN_FILE) ? JSON.parse(fs.readFileSync(RUN_FILE, 'utf8')) : {};
    const missing = needed.filter(key => run[key] === undefined);
    if (missing.length) throw new Error(`Run the earlier steps first. Missing: ${missing.join(', ')}`);
    return run;
}

// Show the checked figures as PASS in the console and in the report. Call it after the assertions.
function pass(text) {
    console.log(`PASS  ${text}`);
    test.info().annotations.push({ type: 'PASS', description: text });
}

export async function login(page) {
    const user = readJson('User.json');
    const loginPage = new LoginPage(page);
    // Always the CCPLC Test server, whichever line is active in LoginPage.js
    loginPage.loginUrl = readJson('LoginUrl.json').CCPLCTestloginUrl;
    await loginPage.goto();
    await loginPage.CCLLogin(user.ccplcTestUsername, user.ccplcTestPassword);
    await expect(page.getByTitle('Home Menu'), 'Login should succeed').toBeVisible({ timeout: 30000 });
}

export async function checkProduct(page) {
    const result = await new InventoryProductPage(page).checkProduct(data.product);
    expect(result.product, 'Product should be found in Inventory').toContain(data.product);
    expect(result.onHand, 'On Hand quantity should be a number').not.toBeNaN();
    saveRun({ product: result.product, productUrl: result.productUrl, onHandBefore: result.onHand }, true);
}

export async function createPR(page) {
    const { product } = loadRun('product');
    const prPage = new PurchaseRequisitionPage(page);

    // The budget must be usable before a PR is made. The dearest quotation is the most it may cost.
    const budget = await prPage.findBudget(data);
    const maxCost = data.qty * Math.max(...data.vendors.map(v => v.price));
    expect(budget.status, 'Budget should be open').toBe('Open');
    expect(budget.active, 'Budget should be active').toBe(true);
    expect(budget.fiscalYear, 'Budget should be of the current fiscal year').toContain(BudgetUsagePage.fiscalYear());
    expect(budget.usage, 'P-Usage should be a number').not.toBeNaN();
    expect(budget.balance, 'Budget should have enough P-Balance').toBeGreaterThanOrEqual(maxCost);
    pass(`Budget "${budget.budgetName}" is open and active, ${budget.fiscalYear}, P-Balance ${budget.balance}, P-Usage ${budget.usage}`);

    const pr = await prPage.createPR({ ...data, product, department: budget.departmentName, budget: budget.budgetName });
    expect(pr.departmentName, 'PR should use the checked department').toBe(budget.departmentName);
    expect(pr.prProduct, 'PR should use the checked product').toContain(product);
    expect(pr.budgetName, 'PR should use the checked budget').toBe(budget.budgetName);
    expect(pr.approvals, 'PR should be approved at least once').toBeGreaterThan(0);
    expect(pr.finalStatus, 'PR status should move on from draft').not.toBe(pr.draftStatus);
    await expect(page.getByRole('button', { name: 'Approve', exact: true }), 'No PR approval should be pending').toBeHidden();
    saveRun({ prNumber: pr.prNumber, budgetName: pr.budgetName, budgetUrl: budget.url, usageBefore: budget.usage });
}

export async function createRfq(page) {
    const { prNumber } = loadRun('prNumber');
    const { rfqNumber, quotations, savedTotals } = await new RfqQuotationPage(page).createRfq(prNumber, data.vendors);
    expect(quotations.length, 'There should be more than one quotation').toBeGreaterThan(1);
    expect(new Set(quotations.map(q => q.vendor)).size, 'Every quotation should have its own vendor').toBe(data.vendors.length);
    expect(savedTotals, 'Saved quotation totals should be price x quantity').toEqual(quotations.map(q => q.price * data.qty));
    saveRun({ rfqNumber, quotations });
}

export async function selectLowestVendor(page) {
    const run = loadRun('prNumber', 'rfqNumber', 'quotations');
    const cs = await new ComparativeStatementPage(page).awardLowest({ ...run, qty: data.qty });
    expect(cs.winner.price, 'Winner should have the lowest price').toBe(Math.min(...run.quotations.map(q => q.price)));
    expect(cs.awardedQty, 'Winner should get the full quantity').toBe(data.qty);
    expect(cs.approvals, 'CS should be approved at least once').toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: 'Approve', exact: true }), 'No CS approval should be pending').toBeHidden();
    saveRun({ csNumber: cs.csNumber, winner: cs.winner });
}

export async function createLocalPO(page) {
    const run = loadRun('csNumber', 'winner', 'budgetName', 'budgetUrl', 'usageBefore');
    const { csNumber, winner } = run;
    const poPage = new LocalPOPage(page);
    const budgetPage = new BudgetUsagePage(page);
    const po = await poPage.openPO(csNumber);
    // Save first, so the PO can be found even when a check below fails
    saveRun({ poNumber: po.poNumber, poUrl: po.poUrl, poAmount: po.qty * po.unitPrice });
    expect(po.supplier, 'PO supplier should be the winning vendor').toContain(winner.vendor);
    expect(po.unitPrice, 'PO unit price should be the lowest price').toBeCloseTo(winner.price, 2);
    expect(po.qty, 'PO quantity should be the awarded quantity').toBe(data.qty);

    const usageBeforePo = await budgetPage.readUsage(run.budgetUrl, run.budgetName);
    saveRun({ usageBeforePo });
    const approved = await poPage.approvePO(po.poUrl);
    expect(approved.confirmPending, 'PO should be confirmed').toBe(false);
    expect(approved.status, 'PO status should be Purchase Order').toBe('Purchase Order');

    // Is P-Usage consumed by the Local PO? Compare with the values before the PR and before the PO.
    const usageAfterPo = await budgetPage.readUsage(run.budgetUrl, run.budgetName);
    saveRun({ usageAfterPo });
    const poAmount = po.qty * po.unitPrice;
    const figures = `before PR ${run.usageBefore}, before PO ${usageBeforePo}, after PO ${usageAfterPo}, PO amount ${poAmount}`;
    expect(usageAfterPo - run.usageBefore, `P-Usage since before the PR should rise by the PO amount (${figures})`).toBeCloseTo(poAmount, 2);
    expect(usageAfterPo - usageBeforePo, `P-Usage since before the PO should rise by the PO amount (${figures})`).toBeCloseTo(poAmount, 2);
    pass(`P-Usage consumed by ${po.poNumber}: ${figures}`);
}

export async function checkBudgetUsage(page) {
    const run = loadRun('budgetName', 'budgetUrl', 'usageBefore', 'poAmount');
    const usage = await new BudgetUsagePage(page).readUsage(run.budgetUrl, run.budgetName);
    saveRun({ usageAfter: usage });
    expect(usage - run.usageBefore, 'P-Usage should rise by the PO amount').toBeCloseTo(run.poAmount, 2);
}

export async function createMRR(page) {
    const run = loadRun('poNumber', 'productUrl');
    const productPage = new InventoryProductPage(page);
    // Previous stock, read right before receiving
    const onHandBefore = await productPage.readOnHand(run.productUrl);
    saveRun({ onHandBefore });
    const mrr = await new MRRPage(page).receive(run.poNumber);
    saveRun({ mrrNumber: mrr.mrrNumber });
    expect(mrr.fromThisPo, 'MRR should belong to the PO').toBe(true);
    expect(mrr.status, 'MRR should be approved').toBe('Approved');
    const onHand = await productPage.readOnHand(run.productUrl);
    saveRun({ onHandAfter: onHand });
    expect(onHand - onHandBefore, `Stock should rise by the received quantity (previous ${onHandBefore}, new ${onHand})`).toBeCloseTo(data.qty, 2);
    pass(`Stock updated by ${mrr.mrrNumber}: previous ${onHandBefore}, received ${data.qty}, new ${onHand}`);
}
