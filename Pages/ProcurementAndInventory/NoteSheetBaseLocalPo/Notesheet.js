import RfqCsBasePage from '../RFQAndCsFlowPages/RfqCsBasePage';
import SpecialNotesheetPage from '../specialNoteSheetBaseLocalPo/SpecialNotesheet';

// Steps 3 and 4: create and approve a Notesheet in Purchase > Orders > Note sheet, from a PR or an RFQ.
// Subject, body, attachment and the approval buttons are the same as on the Special Notesheet page.
// This form has one Date instead of a start and end date, and no Active box.
class NotesheetPage extends SpecialNotesheetPage {
    constructor(page) {
        super(page);
        this.purchaseRequisitions = this.field('purchase_request_ids');
        this.rfq = this.field('rfq_id');
        this.quotation = this.field('quotation_id');
        this.date = this.field('date');
    }

    base(value) {
        return this.page.locator(`.o_form_view .o_field_widget[name="note_sheet_base"] input[data-value="${value}"]`);
    }

    async openNew(base) {
        await this.openMenu('Purchase', 'Orders', 'Note sheet');
        await this.newButton.click();
        await this.settle();
        await this.base(base).check();
        await this.settle();
    }

    async fillDetails({ date, subject, body, attachment }) {
        await this.setDate(this.date, date);
        await this.attachmentField.locator('input[type="file"]').setInputFiles(attachment);
        await this.attachmentField.locator('.o_attachment').first().waitFor({ state: 'visible', timeout: 30000 });
        await this.settle();
        await this.subject.fill(subject);
        await this.body.fill(body);
        await this.body.press('Tab');
        await this.settle();
    }

    // The ERP copies the products and quantities of the PR or the quotation.
    async onlyLine(source) {
        await this.rows.first().waitFor({ state: 'visible', timeout: 15000 });
        const count = await this.rows.count();
        if (count !== 1) throw new Error(`Expected one product line from ${source}, found ${count}`);
        return this.rows.first();
    }

    // With no vendor name, the first vendor the ERP offers is used.
    async fillFromPR({ prNumber, vendor, unitPrice, ...details }) {
        await this.openNew('pr');
        await this.pick(this.purchaseRequisitions, prNumber);
        await this.pick(this.vendor, vendor);
        await this.fillDetails(details);
        // Price last: while a product line is open for editing, the form drops what is typed in Body
        const price = (await this.onlyLine(prNumber)).locator('td[name="price_unit"]');
        await price.click();
        await price.locator('input').fill(String(unitPrice));
        await price.locator('input').press('Tab');
        await this.settle();
    }

    // Choose the RFQ on a new notesheet. Returns the ERP's message if it refuses the RFQ, else ''.
    async chooseRfq(rfqNumber) {
        await this.openNew('rfq');
        await this.pick(this.rfq, rfqNumber);
        if (!await this.isVisible(this.errorDialog, 1000)) return '';
        return (await this.errorDialog.locator('.modal-body').innerText()).trim();
    }

    async isRfqOffered(rfqNumber) {
        await this.openNew('rfq');
        await this.rfq.fill(rfqNumber);
        const offered = await this.isVisible(this.dropdownItems.filter({ hasText: rfqNumber }), 10000);
        await this.rfq.fill('');
        await this.discardButton.click();
        await this.settle();
        return offered;
    }

    // The ERP takes the vendor and the price from the quotation.
    async fillFromRfq({ rfqNumber, quotationNumber, ...details }) {
        const refused = await this.chooseRfq(rfqNumber);
        if (refused) throw new Error(`ERP message: ${refused}`);
        await this.pick(this.quotation, quotationNumber);
        await this.onlyLine(quotationNumber);
        await this.fillDetails(details);
    }

    // Read the saved notesheet back from the ERP.
    async readNotesheet(url) {
        await this.openUrl(url);
        const line = this.rows.first();
        const cell = async name => (await this.fullText(line.locator(`td[name="${name}"]`))).trim();
        const rfqBased = await this.base('rfq').isChecked();
        const saved = {
            base: rfqBased ? 'rfq' : 'pr',
            requisitions: await this.text('purchase_request_ids'),
            rfq: rfqBased ? await this.text('rfq_id') : '',
            quotation: rfqBased ? await this.text('quotation_id') : '',
            vendor: await this.text('vendor_id'),
            date: await this.text('date'),
            closeDate: await this.text('close_date'),
            subject: await this.text('subject'),
            body: await this.text('body'),
            product: await cell('product_tmpl_id'),
            qty: RfqCsBasePage.toNumber(await cell('product_qty')),
            unitPrice: RfqCsBasePage.toNumber(await cell('price_unit')),
            status: await this.status(),
        };
        await this.attachmentsButton.click();
        await this.attachmentCards.first().waitFor({ state: 'visible', timeout: 15000 });
        return { ...saved, attachments: (await this.attachmentCards.allInnerTexts()).join('\n') };
    }
}

export default NotesheetPage;
