// Steps and assertions of the Special Notesheet based Local PO flow.
// The single test cases in this folder and the suite tests/POM/specialNoteSheetBasedLocalPo.spec.js both use them.
import { test, expect } from '@playwright/test';
import fs from 'fs';
import LoginPage from '../../../Pages/LoginPage';
import InventoryProductPage from '../../../Pages/ProcurementAndInventory/specialNoteSheetBaseLocalPo/SpecialNotesheetInventoryProduct';
import PurchaseRequisitionPage from '../../../Pages/ProcurementAndInventory/specialNoteSheetBaseLocalPo/SpecialNotesheetPurchaseRequisition';
import SpecialNotesheetPage from '../../../Pages/ProcurementAndInventory/specialNoteSheetBaseLocalPo/SpecialNotesheet';
import LocalPOPage from '../../../Pages/ProcurementAndInventory/specialNoteSheetBaseLocalPo/SpecialNotesheetLocalPO';
import BudgetUsagePage from '../../../Pages/ProcurementAndInventory/specialNoteSheetBaseLocalPo/SpecialNotesheetBudgetUsage';
import MRRPage from '../../../Pages/ProcurementAndInventory/specialNoteSheetBaseLocalPo/SpecialNotesheetMRR';

const readJson = file => JSON.parse(fs.readFileSync(`./tests/resources/${file}`, 'utf8'));
const RUN_FILE = './tests/resources/SpecialNotesheetBasedPoRun.json';
const data = readJson('RfqCsBasedPoData.json');
// The notesheet is made with the first vendor of the input data, at that vendor's price
const notesheetVendor = data.vendors[0];
const input = data.specialNotesheet;

// The last status of a Special Notesheet. The ERP has no "Confirmed" here: its word is "Approved".
const CONFIRMED = 'Approved';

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

// What is typed in the notesheet form. Empty dates mean: valid from today for one year.
function notesheetValues() {
    const start = new Date();
    const end = new Date(start.getFullYear() + 1, start.getMonth(), start.getDate() - 1);
    return {
        startDate: input.startDate || SpecialNotesheetPage.toText(start),
        endDate: input.endDate || SpecialNotesheetPage.toText(end),
        subject: input.subject,
        body: input.body,
        attachment: `./tests/resources/${input.attachment}`,
    };
}

export async function createSpecialNotesheet(page) {
    const notesheetPage = new SpecialNotesheetPage(page);
    const values = notesheetValues();
    const { startDate, endDate } = values;
    const range = `${startDate} to ${endDate}`;

    // Duplicate check in the list, before anything is created.
    // With no vendor name, a vendor without any notesheet is taken, so nothing can overlap.
    const existing = await notesheetPage.listNotesheets();
    if (notesheetVendor.name) {
        const duplicates = await notesheetPage.findOverlapping(existing, notesheetVendor.name, startDate, endDate);
        expect(duplicates, `"${notesheetVendor.name}" should have no Special Notesheet yet in ${range}`).toEqual([]);
    }
    await notesheetPage.fillNotesheet({ ...values, vendor: notesheetVendor.name, usedVendors: existing.map(n => n.vendor) });
    const vendor = (await notesheetPage.vendor.inputValue()).trim();
    pass(`No other Special Notesheet for "${vendor}" in ${range}`);

    const { number, url } = await notesheetPage.saveNotesheet();
    saveRun({ notesheet: { number, url, vendor, startDate, endDate } });
    const approvals = await notesheetPage.approveNotesheet();
    const notesheet = await notesheetPage.readNotesheet(url);
    expect(notesheet.vendor, 'Notesheet should be with the chosen vendor').toBe(vendor);
    expect(notesheet.startDate, 'Notesheet should have the start date').toBe(startDate);
    expect(notesheet.endDate, 'Notesheet should have the end date').toBe(endDate);
    expect(notesheet.subject, 'Notesheet should have the subject').toBe(input.subject);
    expect(notesheet.body, 'Notesheet should have the body').toBe(input.body);
    expect(notesheet.attachments, 'Notesheet should have the attachment').toContain(input.attachment);
    expect(notesheet.active, 'Notesheet should be active').toBe(true);
    expect(notesheet.status, `Notesheet should be approved (done: ${approvals.join(', ')})`).toBe(CONFIRMED);
    pass(`Special Notesheet ${number} created for "${vendor}", ${range}, status ${notesheet.status} (${approvals.join(', ')})`);
}

// Second part of step 3: does the ERP itself refuse a second notesheet with the same vendor and dates?
// Kept as a test of its own, so that a failure here does not skip the steps after step 3.
export async function checkDuplicateBlocked(page) {
    const { notesheet } = loadRun('notesheet');
    const { vendor, startDate, endDate } = notesheet;
    const duplicate = await new SpecialNotesheetPage(page).tryDuplicate({ ...notesheetValues(), vendor, startDate, endDate });
    saveRun({ duplicate });
    expect(duplicate.blocked, `The ERP should refuse a second Special Notesheet for "${vendor}", ${startDate} to ${endDate}, `
        + `the same as ${notesheet.number}. It accepted ${duplicate.number}, which the test then cancelled`).toBe(true);
    pass(`The ERP refused a duplicate of ${notesheet.number}: ${duplicate.message}`);
}

export async function createLocalPO(page) {
    const run = loadRun('product', 'prNumber', 'notesheet', 'budgetName', 'budgetUrl', 'usageBefore');
    const poPage = new LocalPOPage(page);
    const budgetPage = new BudgetUsagePage(page);
    const { toDate } = SpecialNotesheetPage;

    // Is the notesheet valid today?
    const notesheet = await new SpecialNotesheetPage(page).readNotesheet(run.notesheet.url);
    const today = toDate(SpecialNotesheetPage.toText(new Date()));
    expect(notesheet.status, 'Notesheet should be approved').toBe(CONFIRMED);
    expect(notesheet.active, 'Notesheet should be active').toBe(true);
    expect(toDate(notesheet.startDate) <= today, `Notesheet should have started (${notesheet.startDate})`).toBe(true);
    expect(toDate(notesheet.endDate) >= today, `Notesheet should not have ended (${notesheet.endDate})`).toBe(true);

    await poPage.fillPO({
        vendor: run.notesheet.vendor, notesheetNumber: run.notesheet.number,
        prNumber: run.prNumber, unitPrice: notesheetVendor.price,
    });
    const po = await poPage.savePO();
    // Save first, so the PO can be found even when a check below fails
    const poAmount = po.qty * po.unitPrice;
    saveRun({ poNumber: po.poNumber, poUrl: po.poUrl, poAmount });
    expect(po.supplier, 'PO supplier should be the notesheet vendor').toBe(run.notesheet.vendor);
    expect(po.specialNotesheet, 'PO should use the Special Notesheet').toContain(run.notesheet.number);
    expect(po.requisition, 'PO should use the PR').toContain(run.prNumber);
    expect(po.product, 'PO should have the checked product').toContain(run.product);
    expect(po.qty, 'PO quantity should be the PR quantity').toBe(data.qty);
    expect(po.unitPrice, 'PO unit price should be the entered price').toBeCloseTo(notesheetVendor.price, 2);
    expect(toDate(po.poDate) >= toDate(notesheet.startDate) && toDate(po.poDate) <= toDate(notesheet.endDate),
        `PO date ${po.poDate} should be within the notesheet`).toBe(true);
    pass(`Special Notesheet ${run.notesheet.number} is valid on PO date ${po.poDate} (${notesheet.startDate} to ${notesheet.endDate})`);
    pass(`${po.poNumber} created from the Special Notesheet, ${po.qty} x ${po.unitPrice} = ${poAmount}`);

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
