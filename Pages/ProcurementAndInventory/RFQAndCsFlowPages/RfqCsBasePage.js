// Shared helpers for the RFQ/CS based PO flow. Used only by the RfqCs*.js pages.
class RfqCsBasePage {
    constructor(page) {
        this.page = page;
        this.homeMenu = page.getByTitle('Home Menu');
        this.newButton = page.getByRole('button', { name: 'New', exact: true });
        this.saveManually = page.getByRole('button', { name: 'Save manually' });
        this.approveButton = page.getByRole('button', { name: 'Approve', exact: true });
        this.dropdownItems = page.locator('.o-autocomplete--dropdown-item:visible');
        this.rows = page.locator('.o_data_row');
        this.searchInput = page.locator('.o_searchview_input');
        this.currentStatus = page.locator('.o_statusbar_status .o_arrow_button_current').first();
    }

    // "1,250.00 Tk" -> 1250
    static toNumber(text) {
        const match = String(text ?? '').match(/-?\d[\d,]*(\.\d+)?/);
        return match ? Number(match[0].replace(/,/g, '')) : NaN;
    }

    // Only the app list: the open app's name in the top bar is a menu item too
    async openApp(app) {
        await this.homeMenu.click();
        await this.page.locator('a.o_app').getByText(app, { exact: true }).click();
    }

    async openMenu(app, root, sub) {
        await this.openApp(app);
        await this.page.getByRole('button', { name: root, exact: true }).click();
        await this.page.getByRole('menuitem', { name: sub, exact: true }).click();
        await this.settle();
    }

    // Input of a form field, by its technical name. The ERP's lookup inputs changed role
    // (textbox to combobox), so the field name is the stable way to find them.
    field(name) {
        return this.page.locator(`.o_form_view .o_field_widget[name="${name}"] input`).first();
    }

    async settle() {
        await this.page.waitForTimeout(700);
        // Odoo can show two fading indicators at once, so wait until none is left
        await this.page.waitForFunction(() => !document.querySelector('.o_loading_indicator'), null, { timeout: 30000 });
    }

    // Click, wait, and stop with the ERP's own message if it raised an error.
    // `confirm` is the text of a question that may be answered with Ok. Any other question stops the test.
    async act(locator, confirm) {
        await locator.click({ timeout: 30000 });
        await this.settle();
        if (confirm) {
            const question = this.page.locator('.modal-content:visible').filter({ hasText: confirm });
            if (await this.isVisible(question)) {
                await question.getByRole('button', { name: 'Ok', exact: true }).click();
                await question.waitFor({ state: 'hidden', timeout: 30000 });
                await this.settle();
            }
        }
        const dialog = this.page.locator('.modal-content:visible')
            .filter({ has: this.page.locator('.modal-title', { hasText: /error|invalid|warning|confirmation/i }) });
        const toast = this.page.locator('.o_notification:visible')
            .filter({ hasText: /error|invalid/i });
        for (const problem of [dialog, toast]) {
            if (await problem.count()) {
                throw new Error(`ERP message: ${(await problem.first().innerText()).trim()}`);
            }
        }
    }

    async isVisible(locator, timeout = 3000) {
        return locator.first().waitFor({ state: 'visible', timeout }).then(() => true, () => false);
    }

    async save() {
        await this.act(this.saveManually);
        // Odoo hides this button once the record is really saved.
        await this.saveManually.waitFor({ state: 'hidden', timeout: 15000 });
    }

    // Choose from an Odoo dropdown. With no value, take the first real option not in `exclude`.
    // `typed` is what to search for, when the ERP does not find the full text of the option.
    async pick(field, value = '', exclude = [], typed = value) {
        await field.click();
        if (value) await field.fill(typed);
        await this.page.waitForTimeout(1200);
        await this.dropdownItems.first().waitFor({ state: 'visible', timeout: 15000 });
        const texts = (await this.dropdownItems.allInnerTexts()).map(t => t.trim());
        const usable = t => t && !/^(search more|create|no records|start typing|loading)/i.test(t) && !exclude.includes(t);
        let index = value ? texts.findIndex(t => usable(t) && t === value) : -1;
        if (index < 0) index = texts.findIndex(t => usable(t) && t.toLowerCase().includes(value.toLowerCase()));
        if (index < 0) throw new Error(`"${value || 'any option'}" not found in dropdown. Options: ${texts.join(' | ')}`);
        await this.dropdownItems.nth(index).click();
        await this.settle();
        return texts[index].split('\n')[0].trim();
    }

    // Record number, e.g. PR/2026/0001, from the form title or the breadcrumb.
    async recordName() {
        const name = await this.page.evaluate(() => {
            const read = el => (el?.querySelector('input, textarea')?.value || el?.innerText || '').trim();
            return read(document.querySelector('.o_form_view h1 .o_field_widget'))
                || read(document.querySelector('.o_last_breadcrumb_item'));
        });
        if (!name || /^new$/i.test(name)) throw new Error(`Record has no number yet (found "${name}")`);
        return name;
    }

    async approveAll(max = 4) {
        let count = 0;
        while (count < max && await this.isVisible(this.approveButton, count ? 3000 : 10000)) {
            await this.act(this.approveButton.first());
            count++;
        }
        return count;
    }

    async status() {
        return (await this.currentStatus.innerText()).trim();
    }

    async search(text) {
        await this.searchInput.fill(text);
        await this.searchInput.press('Enter');
        await this.settle();
    }

    // All text of an element, including what is typed in its inputs.
    async fullText(locator) {
        return locator.evaluate(el =>
            [el.innerText, ...[...el.querySelectorAll('input, textarea')].map(i => i.value)].join(' '));
    }

    // Open a saved record again with fresh data.
    async openUrl(url) {
        // Leave the ERP first: its start page may still be loading and would replace the address
        await this.page.goto('about:blank');
        await this.page.goto(url);
        await this.page.locator('.o_form_view').waitFor({ state: 'visible', timeout: 30000 });
        await this.settle();
    }
}

export default RfqCsBasePage;
