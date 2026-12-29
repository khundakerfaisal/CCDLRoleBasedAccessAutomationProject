import AgreementVendorAgreementPage from '../AgreementBaseLocalPo/AgreementVendorAgreement';

// Step 3: create and approve a Special Notesheet in Purchase > Orders > Special Note sheet.
// The ERP keeps notesheets and agreements in the same kind of record, so the vendor, date and
// attachment fields are reused from the agreement page.
class SpecialNotesheetPage extends AgreementVendorAgreementPage {
    constructor(page) {
        super(page);
        this.subject = page.locator('.o_form_view .o_field_widget[name="subject"] textarea').first();
        this.body = page.locator('.o_form_view .o_field_widget[name="body"] textarea').first();
        // Submit to Layer-1, Submit to Layer-2, Submit to SCM-HOD, Approve (SCM-HOD), Approve (MD)
        this.nextApproval = page.locator('.o_form_statusbar button:visible').filter({ hasText: /^\s*(Submit to .+|Approve)\s*$/ });
        this.cancelButton = page.locator('.o_form_statusbar button:visible').filter({ hasText: /^\s*Cancel\s*$/ });
        this.attachmentsButton = page.locator('button[name="show_all_attachments"]');
        this.attachmentCards = page.locator('.o_kanban_record:not(.o_kanban_ghost)');
        this.discardButton = page.getByRole('button', { name: 'Discard changes' });
        this.errorDialog = page.locator('.modal-content:visible');
        this.nextPage = page.locator('.o_pager_next');
        this.pagerValue = page.locator('.o_pager_value');
        this.pagerLimit = page.locator('.o_pager_limit');
    }

    async openList() {
        await this.openMenu('Purchase', 'Orders', 'Special Note sheet');
        await this.newButton.waitFor({ state: 'visible', timeout: 15000 });
    }

    // Every notesheet that is still in use, on all pages of the list.
    async listNotesheets() {
        await this.openList();
        const cell = async (row, name) => (await row.locator(`td[name="${name}"]`).innerText()).trim();
        const found = [];
        for (;;) {
            for (const row of await this.rows.all()) {
                found.push({
                    number: await cell(row, 'name'),
                    vendor: await cell(row, 'vendor_id'),
                    status: await cell(row, 'state_sn'),
                });
            }
            if (!await this.pagerLimit.count()) break;
            const last = Number((await this.pagerValue.innerText()).split('-').pop());
            if (last >= Number(await this.pagerLimit.innerText())) break;
            await this.nextPage.click();
            await this.settle();
        }
        return found.filter(n => !/^(cancelled|closed)$/i.test(n.status));
    }

    // Notesheets of this vendor whose dates overlap the range, the same range included.
    // The list does not show the dates, so each notesheet of the vendor is opened.
    async findOverlapping(notesheets, vendor, startDate, endDate) {
        const { toDate } = SpecialNotesheetPage;
        const found = [];
        for (const notesheet of notesheets.filter(n => n.vendor.toLowerCase().includes(vendor.toLowerCase()))) {
            await this.openList();
            await this.search(notesheet.number);
            await this.rows.filter({ hasText: notesheet.number }).first().click();
            await this.page.locator('.o_form_view').waitFor({ state: 'visible', timeout: 15000 });
            await this.settle();
            const dates = { startDate: await this.text('start_date'), endDate: await this.text('end_date') };
            if (toDate(dates.startDate) <= toDate(endDate) && toDate(dates.endDate) >= toDate(startDate)) {
                found.push({ ...notesheet, ...dates });
            }
        }
        return found;
    }

    async text(name) {
        return (await this.fullText(this.page.locator(`.o_form_view .o_field_widget[name="${name}"]`).first())).trim();
    }

    async fillNotesheet({ vendor, usedVendors = [], startDate, endDate, subject, body, attachment }) {
        await this.openList();
        await this.fillAgreement({ vendor, usedVendors, startDate, endDate, attachment });
        await this.subject.fill(subject);
        await this.body.fill(body);
        await this.body.press('Tab');
        await this.settle();
    }

    async saveNotesheet() {
        await this.save();
        return { number: await this.recordName(), url: this.page.url() };
    }

    // Submit and approve through every layer until no button is left.
    async approveNotesheet(max = 6) {
        const steps = [];
        while (steps.length < max && await this.isVisible(this.nextApproval, 5000)) {
            steps.push((await this.nextApproval.first().innerText()).trim());
            await this.act(this.nextApproval.first());
        }
        return steps;
    }

    // Read the saved notesheet back from the ERP. The form hides its attachment field once the
    // notesheet is submitted, so the file names come from the Attachments button.
    async readNotesheet(url) {
        await this.openUrl(url);
        const saved = {
            vendor: await this.text('vendor_id'),
            startDate: await this.text('start_date'),
            endDate: await this.text('end_date'),
            subject: await this.text('subject'),
            body: await this.text('body'),
            active: await this.active.isChecked(),
            status: await this.status(),
        };
        await this.attachmentsButton.click();
        await this.attachmentCards.first().waitFor({ state: 'visible', timeout: 15000 });
        return { ...saved, attachments: (await this.attachmentCards.allInnerTexts()).join('\n') };
    }

    // Try to make a second notesheet with the same values, and tell whether the ERP refuses it.
    // If the ERP saves it, it is submitted once, then cancelled so that no usable duplicate stays behind.
    async tryDuplicate(values) {
        await this.fillNotesheet(values);
        let duplicate;
        try {
            duplicate = await this.saveNotesheet();
            await this.act(this.nextApproval.first());
        } catch (error) {
            // Only a message of the ERP is a refusal. A form left incomplete by the test is not.
            if (!/^ERP message:/.test(error.message) || /invalid fields/i.test(error.message)) throw error;
            await this.errorDialog.getByRole('button').last().click();
            if (duplicate) await this.cancelNotesheet(duplicate.url);
            else if (await this.isVisible(this.discardButton, 1000)) await this.discardButton.click();
            return { blocked: true, message: error.message.replace(/\s+/g, ' '), ...duplicate };
        }
        await this.cancelNotesheet(duplicate.url);
        return { blocked: false, ...duplicate, status: await this.status() };
    }

    async cancelNotesheet(url) {
        await this.openUrl(url);
        await this.act(this.cancelButton.first(), 'cancel this Note sheet');
    }
}

export default SpecialNotesheetPage;
