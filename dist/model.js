export const emptyLedger = () => ({version: 1, sales: [], expenses: []});

export function cents(value) {
  const text = String(value).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) throw new Error('Enter a positive amount with no more than two decimal places.');
  const [whole, fraction = ''] = text.split('.');
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(result) || result > 100000000) throw new Error('Amount must be no more than 1,000,000.');
  return result;
}

export function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateLedger(ledger) {
  if (!ledger || ledger.version !== 1 || !Array.isArray(ledger.sales) || !Array.isArray(ledger.expenses)) throw new Error('Choose a valid restaurant ledger backup.');
  if (ledger.sales.length + ledger.expenses.length > 20000) throw new Error('A backup can contain at most 20,000 records.');
  const ids = new Set();
  for (const row of [...ledger.sales, ...ledger.expenses]) {
    if (typeof row.id !== 'string' || !/^[\w-]{1,80}$/.test(row.id) || ids.has(row.id)) throw new Error('Records must have unique IDs.');
    ids.add(row.id);
    if (typeof row.date !== 'string' || !validDate(row.date)) throw new Error('A record has an invalid date.');
  }
  const amount = n => Number.isSafeInteger(n) && n >= 0 && n <= 100000000;
  for (const row of ledger.sales) {
    if (typeof row.item !== 'string' || !row.item.trim() || row.item.length > 100 || !Number.isInteger(row.quantity) || row.quantity < 1 || row.quantity > 100000 || !amount(row.price) || (row.cost !== null && !amount(row.cost))) throw new Error('A sales record has invalid values.');
  }
  for (const row of ledger.expenses) {
    if (typeof row.description !== 'string' || !row.description.trim() || row.description.length > 160 || typeof row.category !== 'string' || !row.category || row.category.length > 60 || !amount(row.amount) || row.amount === 0) throw new Error('An expense record has invalid values.');
  }
  const totals = [
    ledger.sales.reduce((sum, row) => sum + row.quantity * row.price, 0),
    ledger.sales.reduce((sum, row) => sum + row.quantity * (row.cost ?? 0), 0),
    ledger.expenses.reduce((sum, row) => sum + row.amount, 0),
  ];
  if (!Number.isSafeInteger(totals.reduce((sum, value) => sum + value, 0))) throw new Error('The ledger exceeds the supported amount range.');
  return ledger;
}

export function summarize(ledger, start, end) {
  const sales = ledger.sales.filter(row => row.date >= start && row.date <= end);
  const expenses = ledger.expenses.filter(row => row.date >= start && row.date <= end);
  let revenue = 0, cost = 0, units = 0, missingCostUnits = 0;
  const items = new Map();
  const days = new Map();
  for (const row of sales) {
    const key = row.item.trim().toLocaleLowerCase();
    const item = items.get(key) || {name: row.item.trim(), quantity: 0, revenue: 0, cost: 0, missing: false};
    const total = row.quantity * row.price;
    revenue += total;
    units += row.quantity;
    item.quantity += row.quantity;
    item.revenue += total;
    if (row.cost === null) {
      missingCostUnits += row.quantity;
      item.missing = true;
    } else {
      cost += row.quantity * row.cost;
      item.cost += row.quantity * row.cost;
    }
    items.set(key, item);
    days.set(row.date, (days.get(row.date) || 0) + total);
  }
  const operatingExpenses = expenses.reduce((sum, row) => sum + row.amount, 0);
  const complete = (sales.length > 0 || expenses.length > 0) && missingCostUnits === 0;
  const grossProfit = complete ? revenue - cost : null;
  return {
    sales, expenses, revenue, cost: complete ? cost : null, units, missingCostUnits,
    operatingExpenses, grossProfit, estimatedProfit: complete ? grossProfit - operatingExpenses : null,
    margin: complete && revenue > 0 ? grossProfit / revenue * 100 : null,
    days: [...days].map(([date, amount]) => ({date, amount})).sort((a, b) => a.date.localeCompare(b.date)),
    items: [...items.values()].map(item => ({...item, profit: item.missing ? null : item.revenue - item.cost})),
  };
}
