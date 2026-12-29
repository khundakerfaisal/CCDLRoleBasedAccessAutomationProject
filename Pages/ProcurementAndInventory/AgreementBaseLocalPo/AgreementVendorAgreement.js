import RfqCsBasePage from '../RFQAndCsFlowPages/RfqCsBasePage';

// Step 3: create and confirm a vendor agreement in Purchase > Orders > Agreement.
class AgreementVendorAgreementPage extends RfqCsBasePage {
    constructor(page) {
        super(page);
        this.vendor = this.field('vendor_id');
        this.startDate = this.field('start_date');
        this.endDate = this.field('end_date');
        this.active = this.field('active');
        this.attachmentField = page.locator('.o_form_view .o_field_widget[name="attachment"]');
        this.confirmButton = page.getByRole('button', { name: 'Confirm', exact: true });
    }

    // "31/12/2026" -> Date
    static toDate(text) {
        const [day, month, year] = String(text).trim().split('/').map(Number);
        return new Date(year, month - 1, day);
    }

    // Date -> "31/12/2026", the way the ERP shows dates
    static toText(date) {
        const two = n => String(n).padStart(2, '0');
        return `${two(date.getDate())}/${two(date.getMonth() + 1)}/${date.getFullYear()}`;
    }

    // Agreements in the ERP whose dates overlap this range, the same range included.
    async findOverlapping(startDate, endDate) {
        await this.openMenu('Purchase', 'Orders', 'Agreement');
        await this.newButton.waitFor({ state: 'visible', timeout: 15000 });
        const { toDate } = AgreementVendorAgreementPage;
        const cell = async (row, name) => (await row.locator(`td[name="${name}"]`).innerText()).trim();
        const found = [];
        for (const row of await this.rows.all()) {
            const agreement = {
                agreementNumber: await cell(row, 'name'),
                vendor: await cell(row, 'vendor_id'),
                startDate: await cell(row, 'start_date'),
                endDate: await cell(row, 'end_date'),
            };
            if (toDate(agreement.startDate) <= toDate(endDate) && toDate(agreement.endDate) >= toDate(startDate)) {
                found.push(agreement);
            }
        }
        return found;
    }

    // With no name, take the first vendor that has no agreement in this range yet.
    async chooseVendor(name, usedVendors) {
        if (name) return this.pick(this.vendor, name);
        await this.vendor.click();
        await this.dropdownItems.filter({ hasText: 'Search More...' }).waitFor({ state: 'visible', timeout: 15000 });
        const offered = (await this.dropdownItems.allInnerTexts()).map(t => t.trim());
        const free = offered.findIndex(t => t !== 'Search More...' && !usedVendors.includes(t));
        if (free >= 0) {
            await this.dropdownItems.nth(free).click();
            await this.settle();
            return (await this.vendor.inputValue()).trim();
        }
        // The short list holds only used vendors, so continue in the full list
        await this.dropdownItems.filter({ hasText: 'Search More...' }).click();
        const rows = this.page.locator('.modal-content .o_data_row');
        await rows.first().waitFor({ state: 'visible', timeout: 15000 });
        for (const row of await rows.all()) {
            const vendor = (await row.locator('td[name="complete_name"]').innerText()).trim();
            if (vendor && !usedVendors.includes(vendor)) {
                await row.locator('td[name="complete_name"]').click();
                await this.settle();
                return (await this.vendor.inputValue()).trim();
            }
        }
        throw new Error('Every offered vendor already has an agreement in this date range');
    }

    async setDate(field, value) {
        await field.fill(value);
        await field.press('Tab');
        await this.settle();
    }

    async fillAgreement({ vendor, usedVendors, startDate, endDate, attachment }) {
        await this.newButton.click();
        await this.settle();
        await this.chooseVendor(vendor, usedVendors);
        await this.setDate(this.startDate, startDate);
        await this.setDate(this.endDate, endDate);
        await this.attachmentField.locator('input[type="file"]').setInputFiles(attachment);
        await this.attachmentField.locator('.o_attachment').first().waitFor({ state: 'visible', timeout: 30000 });
        await this.settle();
    }

    // Save and confirm the filled agreement, then read it back from the ERP.
    async confirmAgreement() {
        await this.save();
        const agreementNumber = await this.recordName();
        const agreementUrl = this.page.url();
        await this.act(this.confirmButton);
        return { agreementNumber, agreementUrl, ...await this.readAgreement(agreementUrl) };
    }

    async readAgreement(url) {
        await this.openUrl(url);
        const text = async name => (await this.fullText(
            this.page.locator(`.o_form_view .o_field_widget[name="${name}"]`).first())).trim();
        return {
            vendor: await text('vendor_id'),
            startDate: await text('start_date'),
            endDate: await text('end_date'),
            active: await this.active.isChecked(),
            attachments: await this.attachmentField.innerText(),
            status: await this.status(),
        };
    }
}

export default AgreementVendorAgreementPage;
