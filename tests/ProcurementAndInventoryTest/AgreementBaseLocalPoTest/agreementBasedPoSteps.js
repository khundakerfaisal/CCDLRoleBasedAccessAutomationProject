// Steps and assertions of the Agreement based Local PO flow.
// The single test cases in this folder and the suite tests/POM/AgreementBasedLocalPo.spec.js both use them.
import { test, expect } from '@playwright/test';
import fs from 'fs';
import LoginPage from '../../../Pages/LoginPage';
import InventoryProductPage from '../../../Pages/ProcurementAndInventory/AgreementBaseLocalPo/AgreementInventoryProduct';
import PurchaseRequisitionPage from '../../../Pages/ProcurementAndInventory/AgreementBaseLocalPo/AgreementPurchaseRequisition';
import VendorAgreementPage from '../../../Pages/ProcurementAndInventory/AgreementBaseLocalPo/AgreementVendorAgreement';
import LocalPOPage from '../../../Pages/ProcurementAndInventory/AgreementBaseLocalPo/AgreementLocalPO';
import BudgetUsagePage from '../../../Pages/ProcurementAndInventory/AgreementBaseLocalPo/AgreementBudgetUsage';
import MRRPage from '../../../Pages/ProcurementAndInventory/AgreementBaseLocalPo/AgreementMRR';

const readJson = file => JSON.parse(fs.readFileSync(`./tests/resources/${file}`, 'utf8'));
const RUN_FILE = './tests/resources/AgreementBasedPoRun.json';
const data = readJson('RfqCsBasedPoData.json');
// The agreement is made with the first vendor of the input data, at that vendor's price
const agreementVendor = data.vendors[0];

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
    pass(`Product "${result.product}" found, On Hand ${result.onHand}`);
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
    pass(`${pr.prNumber} submitted and approved, status ${pr.finalStatus}`);
}

// Empty dates mean: valid from today for one year.
function agreementDates() {
    const start = new Date();
    const end = new Date(start.getFullYear() + 1, start.getMonth(), start.getDate() - 1);
    return {
        startDate: data.agreement.startDate || VendorAgreementPage.toText(start),
        endDate: data.agreement.endDate || VendorAgreementPage.toText(end),
    };
}

export async function createAgreement(page) {
    const agreementPage = new VendorAgreementPage(page);
    const { startDate, endDate } = agreementDates();
    const range = `${startDate} to ${endDate}`;

    // Duplicate check, before anything is created
    const overlapping = await agreementPage.findOverlapping(startDate, endDate);
    if (agreementVendor.name) {
        const duplicates = overlapping.filter(a => a.vendor.toLowerCase().includes(agreementVendor.name.toLowerCase()));
        expect(duplicates, `"${agreementVendor.name}" should have no agreement yet in ${range}`).toEqual([]);
    }
    await agreementPage.fillAgreement({
        vendor: agreementVendor.name,
        usedVendors: overlapping.map(a => a.vendor),
        startDate, endDate,
        attachment: `./tests/resources/${data.agreement.attachment}`,
    });
    const vendor = (await agreementPage.vendor.inputValue()).trim();
    expect(overlapping.map(a => a.vendor), `${vendor} should have no agreement yet in ${range}`).not.toContain(vendor);
    pass(`No duplicate agreement for "${vendor}" in ${range}`);

    const agreement = await agreementPage.confirmAgreement();
    saveRun({ agreement: { number: agreement.agreementNumber, url: agreement.agreementUrl, vendor, startDate, endDate } });
    expect(agreement.vendor, 'Agreement should be with the chosen vendor').toBe(vendor);
    expect(agreement.startDate, 'Agreement should have the start date').toBe(startDate);
    expect(agreement.endDate, 'Agreement should have the end date').toBe(endDate);
    expect(agreement.attachments, 'Agreement should have the attachment').toContain(data.agreement.attachment);
    expect(agreement.active, 'Agreement should be active').toBe(true);
    expect(agreement.status, 'Agreement should be confirmed').toBe('Confirmed');
    pass(`Agreement ${agreement.agreementNumber} created and confirmed for "${vendor}", ${range}`);
}

export async function createLocalPO(page) {
    const run = loadRun('product', 'prNumber', 'agreement', 'budgetName', 'budgetUrl', 'usageBefore');
    const poPage = new LocalPOPage(page);
    const budgetPage = new BudgetUsagePage(page);
    const { toDate } = VendorAgreementPage;

    // Is the agreement valid today?
    const agreement = await new VendorAgreementPage(page).readAgreement(run.agreement.url);
    const today = toDate(VendorAgreementPage.toText(new Date()));
    expect(agreement.status, 'Agreement should be confirmed').toBe('Confirmed');
    expect(agreement.active, 'Agreement should be active').toBe(true);
    expect(toDate(agreement.startDate) <= today, `Agreement should have started (${agreement.startDate})`).toBe(true);
    expect(toDate(agreement.endDate) >= today, `Agreement should not have ended (${agreement.endDate})`).toBe(true);

    await poPage.fillPO({
        vendor: run.agreement.vendor, agreementNumber: run.agreement.number,
        prNumber: run.prNumber, unitPrice: agreementVendor.price,
    });
    const po = await poPage.savePO();
    // Save first, so the PO can be found even when a check below fails
    const poAmount = po.qty * po.unitPrice;
    saveRun({ poNumber: po.poNumber, poUrl: po.poUrl, poAmount });
    expect(po.supplier, 'PO supplier should be the agreement vendor').toBe(run.agreement.vendor);
    expect(po.agreement, 'PO should use the agreement').toContain(run.agreement.number);
    expect(po.requisition, 'PO should use the PR').toContain(run.prNumber);
    expect(po.product, 'PO should have the checked product').toContain(run.product);
    expect(po.qty, 'PO quantity should be the PR quantity').toBe(data.qty);
    expect(po.unitPrice, 'PO unit price should be the entered price').toBeCloseTo(agreementVendor.price, 2);
    expect(toDate(po.poDate) >= toDate(agreement.startDate) && toDate(po.poDate) <= toDate(agreement.endDate),
        `PO date ${po.poDate} should be within the agreement`).toBe(true);
    pass(`Agreement ${run.agreement.number} is valid on PO date ${po.poDate} (${agreement.startDate} to ${agreement.endDate})`);
    pass(`${po.poNumber} created from the agreement, ${po.qty} x ${po.unitPrice} = ${poAmount}`);

    const usageBeforePo = await budgetPage.readUsage(run.budgetUrl, run.budgetName);
    saveRun({ usageBeforePo });
    const approved = await poPage.approvePO(po.poUrl);
    expect(approved.confirmPending, 'PO should be confirmed').toBe(false);
    expect(approved.status, 'PO status should be Purchase Order').toBe('Purchase Order');

    // Is P-Usage consumed by the Local PO? Compare with the values before the PR and before the PO.
    const usageAfterPo = await budgetPage.readUsage(run.budgetUrl, run.budgetName);
    saveRun({ usageAfterPo });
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
    pass(`P-Usage rose from ${run.usageBefore} to ${usage}, PO amount ${run.poAmount}`);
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
