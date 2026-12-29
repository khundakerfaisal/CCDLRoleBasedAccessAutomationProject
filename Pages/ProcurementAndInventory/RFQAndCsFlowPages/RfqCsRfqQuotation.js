import RfqCsBasePage from './RfqCsBasePage';

// Step 3: create the RFQ and one priced quotation per vendor.
class RfqCsRfqQuotationPage extends RfqCsBasePage {
    constructor(page) {
        super(page);
        this.selectPR = this.field('purchase_request_ids');
        this.confirmButton = page.getByRole('button', { name: 'Confirm' });
        this.createQuotation = page.getByRole('button', { name: 'Create Quotation' }).first();
        this.quotationList = page.getByRole('button', { name: 'Quotation List' });
        this.modal = page.locator('div.modal-content');
        this.partner = this.modal.getByRole('combobox', { name: 'Partner' });
        this.priceRows = this.modal.locator('tr').filter({ has: page.locator('td[name="price_unit"]') });
        this.submitQuotations = this.modal.locator('button[name="action_create_quotations"]:visible');
    }

    // vendors: [{ name, price }]. An empty name takes the next vendor in the dropdown.
    async createRfq(prNumber, vendors) {
        await this.openMenu('Purchase', 'Orders', 'Request For Quotation');
        await this.newButton.click();
        await this.settle();
        await this.pick(this.selectPR, prNumber);
        await this.save();
        const rfqNumber = await this.recordName();
        await this.act(this.confirmButton);

        await this.createQuotation.click();
        await this.modal.waitFor({ state: 'visible' });
        const quotations = [];
        for (const { name, price } of vendors) {
            const vendor = await this.pick(this.partner, name, quotations.map(q => q.vendor));
            quotations.push({ vendor, price });
        }

        for (const { vendor, price } of quotations) {
            const cell = (await this.rowOf(vendor)).locator('td[name="price_unit"]');
            await cell.click();
            // Odoo opens the row for editing a moment after the click. Typing earlier loses the price.
            const input = cell.locator('input');
            await input.waitFor({ state: 'visible', timeout: 10000 });
            await input.fill(String(price));
            await input.press('Tab');
            await this.page.waitForTimeout(500);
        }

        // Stop before submitting if a price did not stay in its row
        for (const { vendor, price } of quotations) {
            const text = await this.fullText((await this.rowOf(vendor)).locator('td[name="price_unit"]'));
            const shown = RfqCsBasePage.toNumber(text);
            if (shown !== price) throw new Error(`Price of "${vendor}" shows ${shown}, expected ${price}`);
        }

        await this.act(this.submitQuotations);
        await this.modal.waitFor({ state: 'hidden', timeout: 15000 });
        return { rfqNumber, quotations, savedTotals: await this.readSavedTotals(quotations) };
    }

    // Totals of the quotations as the ERP saved them, in the order of `quotations`.
    async readSavedTotals(quotations) {
        await this.act(this.quotationList);
        await this.rows.first().waitFor({ state: 'visible', timeout: 15000 });
        const totals = [];
        for (const { vendor } of quotations) {
            const row = this.rows.filter({
                has: this.page.locator('td[name="partner_id"]').getByText(vendor, { exact: true }),
            });
            totals.push(RfqCsBasePage.toNumber(await row.locator('td[name="amount_total"]').innerText()));
        }
        return totals;
    }

    // The price must go on the right vendor, so match the row by vendor name.
    async rowOf(vendor) {
        const seen = [];
        for (const row of await this.priceRows.all()) {
            const text = await this.fullText(row);
            if (text.includes(vendor)) return row;
            seen.push(text.replace(/\s+/g, ' ').trim());
        }
        throw new Error(`No quotation row for vendor "${vendor}". Rows: ${seen.join(' | ')}`);
    }
}

export default RfqCsRfqQuotationPage;
