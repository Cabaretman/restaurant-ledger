# Restaurant ledger

Log a restaurant's sales and expenses in the browser and see revenue, gross profit, estimated profit and best sellers for any date range. Single user, no backend. Data lives in localStorage.

## Run

```sh
python -m http.server 8010 --directory dist
```

Then open http://127.0.0.1:8010. Tests (Node 22+): `node --test tests/model.test.js`

## Using it

Add one sales entry per item, price and date, with quantity sold and optionally the unit cost. Add operating expenses separately, and don't count ingredients twice if they're already in item costs. Pick a day, the last 7 or 30 days, or a custom range.

You can export a JSON backup or a CSV for the selected period. Importing a backup merges new records and skips duplicates. Back up regularly: clearing browser data wipes everything, and localhost and the hosted site keep separate data.

## Math

- Revenue = quantity × price
- Gross profit = revenue − item costs
- Estimated profit = gross profit − operating expenses

If any sale is missing a cost, total profit isn't shown instead of treating the missing cost as zero. Money is stored in cents, in USD, before tax and tips. No refunds, taxes or cash flow.
