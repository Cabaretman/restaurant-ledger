# Restaurant sales

A browser-based prototype for entering restaurant sales and operating expenses,
then reviewing revenue, item costs, gross profit, estimated profit, and best-selling
items. The interface uses cream paper, serif typography, direct labels, and dark text.

## Run locally

Python 3 is sufficient to serve the site; no packages or build step are needed:

```sh
python -m http.server 8010 --bind 127.0.0.1 --directory dist
```

Open http://127.0.0.1:8010. For calculation tests, install Node.js 22+ and run:

```sh
node --test tests/model.test.js
```

## Use

1. Add one sales entry per menu item, price, and date. Enter the quantity sold,
   selling price per unit, and optional item cost per unit.
2. Enter operating expenses separately. Do not enter ingredient purchases again if
   they are already included in item costs.
3. Select a day, trailing seven/thirty days, or a custom range.
4. Review the overview or rank items by quantity, revenue, or gross profit.
5. Edit or delete entries in Sales and Expenses. Deletion asks for confirmation.
6. Export JSON backups or period-specific CSV reports. Importing a backup merges
   new records, skips identical IDs, and rejects conflicting entries without saving.

The example view is explicitly labelled and does not modify saved records.

## Calculations

- Revenue = quantity × unit selling price, summed across selected sales.
- Item costs = quantity × recorded unit cost.
- Gross profit = revenue − item costs.
- Gross margin = gross profit ÷ revenue, when revenue is greater than zero.
- Estimated profit = gross profit − recorded operating expenses.
- Average price per item sold = revenue ÷ quantity. This is not average order value.

Missing costs remain unknown, rather than being treated as zero. Total profit is
withheld until all selected sales entries have costs; individual complete items
still show their own profit. An explicit zero cost is valid. Expense-only periods
show a loss, and empty periods do not invent a margin or profit.

Money is stored as integer cents. Amounts are USD. Enter prices excluding tax and
tips and after discounts. Refund entries and payment reconciliation are not part
of this version. Estimated profit covers only recorded costs, not full accounting
profit, tax, or cash flow.

## Data and scope

Records are saved in localStorage in the current browser and site origin. They are
not uploaded to a backend or synchronized between devices. Clearing browser data
can remove them; export backups regularly. Switching from localhost to the hosted
site creates a separate storage location; use a backup to transfer records.

This is a single-user reporting prototype. Shared accounts, enforced RBAC, register
integration, ingredient recipes, invoice OCR, and payment processing are future
work. It does not present a role switcher as security.

The static site can be served by an ordinary static host. `.openai/hosting.json`
records its Sites deployment configuration. No secrets or restaurant records belong
in the source repository.
