// Steps and assertions of the Notesheet based Local PO flow, with the Notesheet made from a PR or from an RFQ.
// The single test cases in this folder and the suites tests/POM/NoteSheetBasedLocalPoWithPR.spec.js and
// tests/POM/NoteSheetBasedLocalPoWithRFQ.spec.js use them.
import { test, expect } from '@playwright/test';
import fs from 'fs';
import LoginPage from '../../../Pages/LoginPage';
import InventoryProductPage from '../../../Pages/ProcurementAndInventory/NoteSheetBaseLocalPo/NotesheetInventoryProduct';
import PurchaseRequisitionPage from '../../../Pages/ProcurementAndInventory/NoteSheetBaseLocalPo/NotesheetPurchaseRequisition';
import RfqQuotationPage from '../../../Pages/ProcurementAndInventory/NoteSheetBaseLocalPo/NotesheetRfqQuotation';
import NotesheetPage from '../../../Pages/ProcurementAndInventory/NoteSheetBaseLocalPo/Notesheet';
import LocalPOPage from '../../../Pages/ProcurementAndInventory/NoteSheetBaseLocalPo/NotesheetLocalPO';
import BudgetUsagePage from '../../../Pages/ProcurementAndInventory/NoteSheetBaseLocalPo/NotesheetBudgetUsage';
import MRRPage from '../../../Pages/ProcurementAndInventory/NoteSheetBaseLocalPo/NotesheetMRR';

const readJson = file => JSON.parse(fs.readFileSync(`./tests/resources/${file}`, 'utf8'));
const data = readJson('RfqCsBasedPoData.json');
// The first vendor of the input data is the notesheet vendor, and its price is the PO unit price
const notesheetVendor = data.vendors[0];
const input = data.specialNotesheet;

// An RFQ with more than one quotation, kept for the validation check of step 4
const MULTIPLE_NAME = 'NoteSheetMultipleQuotationRfq.json';
const MULTIPLE_FILE = `./tests/resources/${MULTIPLE_NAME}`;

export const STEP_TIMEOUT = 240000;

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

// What is typed in the notesheet form. An empty start date means today.
function notesheetValues() {
    return {
        date: input.startDate || NotesheetPage.toText(new Date()),
        subject: input.subject,
        body: input.body,
        attachment: `./tests/resources/${input.attachment}`,
    };
}

// `runFile` keeps the document numbers of one flow, so that the PR and the RFQ flow do not mix.
function createSteps(runFile) {
    const RUN_FILE = `./tests/resources/${runFile}`;

    function loadRun(...needed) {
        const run = fs.existsSync(RUN_FILE) ? JSON.parse(fs.readFileSync(RUN_FILE, 'utf8')) : {};
        const missing = needed.filter(key => run[key] === undefined);
        if (missing.length) throw new Error(`Run the earlier steps first. Missing: ${missing.join(', ')}`);
        return run;
    }

    // Each step saves its document numbers so the next step continues the same purchase.
    function saveRun(values, reset = false) {
        const run = reset ? {} : loadRun();
        fs.writeFileSync(RUN_FILE, JSON.stringify({ ...run, ...values }, null, 2));
    }

    async function checkProduct(page) {
        const result = await new InventoryProductPage(page).checkProduct(data.product);
        expect(result.product, 'Product should be found in Inventory').toContain(data.product);
        expect(result.onHand, 'On Hand quantity should be a number').not.toBeNaN();
        saveRun({ product: result.product, productUrl: result.productUrl, onHandBefore: result.onHand }, true);
        pass(`Product "${result.product}" found, On Hand ${result.onHand}`);
    }

    async function createPR(page) {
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

    // Only in the RFQ flow: the notesheet of step 4 needs an RFQ with exactly one quotation.
    async function createRfq(page) {
        const { prNumber } = loadRun('prNumber');
        const rfqPage = new RfqQuotationPage(page);
        const { rfqNumber, quotation, savedTotal, quotationCount } = await rfqPage.createRfqWithOneQuotation(prNumber, notesheetVendor);
        saveRun({ rfqNumber, quotation });
        expect(quotationCount, 'RFQ should have only one quotation').toBe(1);
        expect(savedTotal, 'Saved quotation total should be price x quantity').toBeCloseTo(notesheetVendor.price * data.qty, 2);
        pass(`${rfqNumber} created from ${prNumber} with one quotation: ${quotation.number}, "${quotation.vendor}" at ${quotation.price}`);
    }

    // Save and approve the filled notesheet, then check what the ERP kept.
    async function finishNotesheet(notesheetPage, values, vendor) {
        const { product, prNumber } = loadRun('product', 'prNumber');
        const { number, url } = await notesheetPage.saveNotesheet();
        saveRun({ notesheet: { number, url, vendor } });
        const approvals = await notesheetPage.approveNotesheet();
        const notesheet = await notesheetPage.readNotesheet(url);
        expect(notesheet.requisitions, 'Notesheet should use the PR').toContain(prNumber);
        expect(notesheet.vendor, 'Notesheet should be with the chosen vendor').toBe(vendor);
        expect(notesheet.date, 'Notesheet should have the date').toBe(values.date);
        expect(notesheet.subject, 'Notesheet should have the subject').toBe(values.subject);
        expect(notesheet.body, 'Notesheet should have the body').toBe(values.body);
        expect(notesheet.attachments, 'Notesheet should have the attachment').toContain(input.attachment);
        expect(notesheet.product, 'Notesheet should have the checked product').toContain(product);
        expect(notesheet.qty, 'Notesheet quantity should be the PR quantity').toBe(data.qty);
        expect(notesheet.unitPrice, 'Notesheet price should be the vendor price').toBeCloseTo(notesheetVendor.price, 2);
        expectValid(notesheet, `done: ${approvals.join(', ')}`);
        pass(`Notesheet ${number} created for "${vendor}", ${notesheet.qty} x ${notesheet.unitPrice}, date ${notesheet.date}, `
            + `status ${notesheet.status} (${approvals.join(', ')})`);
        return notesheet;
    }

    // This form has no Active box and no end date. Active means here: Approved and not closed.
    function expectValid(notesheet, note) {
        const { toDate, toText } = NotesheetPage;
        expect(notesheet.status, `Notesheet should be approved (${note})`).toBe('Approved');
        expect(notesheet.closeDate, 'Notesheet should be active, so it has no Close Date').toBe('');
        expect(toDate(notesheet.date) <= toDate(toText(new Date())), `Notesheet date ${notesheet.date} should not be in the future`).toBe(true);
    }

    async function createNotesheetFromPR(page) {
        const { prNumber } = loadRun('prNumber');
        const notesheetPage = new NotesheetPage(page);
        const values = notesheetValues();
        await notesheetPage.fillFromPR({ ...values, prNumber, vendor: notesheetVendor.name, unitPrice: notesheetVendor.price });
        const vendor = (await notesheetPage.vendor.inputValue()).trim();
        const notesheet = await finishNotesheet(notesheetPage, values, vendor);
        expect(notesheet.base, 'Notesheet should be based on the PR').toBe('pr');
    }

    async function createNotesheetFromRfq(page) {
        const { rfqNumber, quotation } = loadRun('rfqNumber', 'quotation');
        const notesheetPage = new NotesheetPage(page);
        const values = notesheetValues();
        const { number: quotationNumber, vendor } = quotation;
        await notesheetPage.fillFromRfq({ ...values, rfqNumber, quotationNumber });
        const notesheet = await finishNotesheet(notesheetPage, values, vendor);
        expect(notesheet.base, 'Notesheet should be based on the RFQ').toBe('rfq');
        expect(notesheet.rfq, 'Notesheet should use the RFQ').toContain(rfqNumber);
        expect(notesheet.quotation, 'Notesheet should use the quotation').toContain(quotationNumber);
        pass(`Notesheet uses quotation ${notesheet.quotation} of ${rfqNumber}`);
    }

    // Second part of step 4: the ERP must refuse a notesheet for an RFQ with more than one quotation.
    // Nothing is saved here, so the same RFQ is used again in the next run. A new one is made only when needed.
    async function checkMultipleQuotationsBlocked(page) {
        const notesheetPage = new NotesheetPage(page);
        let rfqNumber = fs.existsSync(MULTIPLE_FILE) ? readJson(MULTIPLE_NAME).rfqNumber : '';
        if (!rfqNumber || !await notesheetPage.isRfqOffered(rfqNumber)) {
            const { product } = loadRun('product');
            const { prNumber } = await new PurchaseRequisitionPage(page).createPR({ ...data, product });
            ({ rfqNumber } = await new RfqQuotationPage(page).createRfq(prNumber, data.vendors));
            fs.writeFileSync(MULTIPLE_FILE, JSON.stringify({ prNumber, rfqNumber }, null, 2));
        }
        const message = await notesheetPage.chooseRfq(rfqNumber);
        expect(message, `The ERP should refuse ${rfqNumber}, which has more than one quotation`).toMatch(/multiple quotation/i);
        pass(`The ERP refused a Notesheet for ${rfqNumber}: ${message}`);
    }

    async function createLocalPO(page) {
        const run = loadRun('product', 'prNumber', 'notesheet', 'budgetName', 'budgetUrl', 'usageBefore');
        const poPage = new LocalPOPage(page);
        const budgetPage = new BudgetUsagePage(page);
        const { toDate } = NotesheetPage;

        // Is the notesheet valid today?
        const notesheet = await new NotesheetPage(page).readNotesheet(run.notesheet.url);
        expectValid(notesheet, 'before the PO');

        await poPage.fillPO({ notesheetNumber: run.notesheet.number });
        const po = await poPage.savePO();
        // Save first, so the PO can be found even when a check below fails
        const poAmount = po.qty * po.unitPrice;
        saveRun({ poNumber: po.poNumber, poUrl: po.poUrl, poAmount });
        expect(po.supplier, 'PO supplier should be the notesheet vendor').toBe(run.notesheet.vendor);
        expect(po.notesheet, 'PO should use the Notesheet').toContain(run.notesheet.number);
        expect(po.requisition, 'PO should use the PR').toContain(run.prNumber);
        expect(po.product, 'PO should have the checked product').toContain(run.product);
        expect(po.qty, 'PO quantity should be the PR quantity').toBe(data.qty);
        expect(po.unitPrice, 'PO unit price should be the price entered on the notesheet').toBeCloseTo(notesheetVendor.price, 2);
        expect(toDate(po.poDate) >= toDate(notesheet.date), `PO date ${po.poDate} should not be before the notesheet date ${notesheet.date}`).toBe(true);
        pass(`Notesheet ${run.notesheet.number} of ${notesheet.date} is valid on PO date ${po.poDate}`);
        pass(`${po.poNumber} created from the Notesheet, ${po.qty} x ${po.unitPrice} = ${poAmount}`);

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

    async function checkBudgetUsage(page) {
        const run = loadRun('budgetName', 'budgetUrl', 'usageBefore', 'poAmount');
        const usage = await new BudgetUsagePage(page).readUsage(run.budgetUrl, run.budgetName);
        saveRun({ usageAfter: usage });
        expect(usage - run.usageBefore, 'P-Usage should rise by the PO amount').toBeCloseTo(run.poAmount, 2);
        pass(`P-Usage rose from ${run.usageBefore} to ${usage}, PO amount ${run.poAmount}`);
    }

    async function createMRR(page) {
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

    return {
        checkProduct, createPR, createRfq, createNotesheetFromPR, createNotesheetFromRfq,
        checkMultipleQuotationsBlocked, createLocalPO, checkBudgetUsage, createMRR,
    };
}

export const withPR = createSteps('NoteSheetBasedPoWithPRRun.json');
export const withRFQ = createSteps('NoteSheetBasedPoWithRFQRun.json');
