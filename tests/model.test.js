import test from 'node:test';
import assert from 'node:assert/strict';
import {cents, emptyLedger, summarize, validateLedger, validDate} from '../dist/model.js';

const sale = (values = {}) => ({id: 'a', date: '2026-10-24', item: 'Rice bowl', quantity: 10, price: 1200, cost: 400, ...values});
test('money uses exact cents and rejects malformed values', () => {
  assert.equal(cents('12.30'), 1230);
  assert.equal(cents('0.01'), 1);
  for (const input of ['-1', '1.999', 'Infinity', '1e4', '', '1000001']) assert.throws(() => cents(input));
});
test('revenue, costs, expenses, profit and margins reconcile', () => {
  const ledger = {version: 1, sales: [sale(), sale({id: 'b', item: 'rice bowl', quantity: 5, price: 1000, cost: 500})], expenses: [{id: 'e', date: '2026-10-24', description: 'Labor', category: 'Labor', amount: 2000}]};
  validateLedger(ledger);
  const result = summarize(ledger, '2026-10-24', '2026-10-24');
  assert.equal(result.revenue, 17000);
  assert.equal(result.cost, 6500);
  assert.equal(result.grossProfit, 10500);
  assert.equal(result.estimatedProfit, 8500);
  assert.equal(result.units, 15);
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].profit, 10500);
});
test('missing costs never silently become zero', () => {
  const result = summarize({sales: [sale({cost: null})], expenses: []}, '2026-10-24', '2026-10-24');
  assert.equal(result.revenue, 12000);
  assert.equal(result.grossProfit, null);
  assert.equal(result.estimatedProfit, null);
  assert.equal(result.items[0].profit, null);
  assert.equal(result.missingCostUnits, 10);
});
test('zero cost is valid and losses remain visible', () => {
  assert.equal(summarize({sales: [sale({cost: 0})], expenses: []}, '2026-10-24', '2026-10-24').grossProfit, 12000);
  assert.equal(summarize({sales: [sale({cost: 1500})], expenses: []}, '2026-10-24', '2026-10-24').grossProfit, -3000);
});
test('date filtering and empty periods', () => {
  const result = summarize({sales: [sale()], expenses: []}, '2026-10-01', '2026-10-23');
  assert.equal(result.revenue, 0);
  assert.equal(result.margin, null);
  assert.equal(result.estimatedProfit, null);
  assert.deepEqual(result.items, []);
});
test('backups reject duplicate IDs and invalid records', () => {
  assert.deepEqual(validateLedger(emptyLedger()), emptyLedger());
  assert.throws(() => validateLedger({version: 1, sales: [sale(), sale()], expenses: []}));
  assert.throws(() => validateLedger({version: 1, sales: [sale({cost: -1})], expenses: []}));
  assert.throws(() => validateLedger({version: 1, sales: [sale({date: '2026-02-30'})], expenses: []}));
  assert.equal(validDate('2024-02-29'), true);
  assert.equal(validDate('2026-02-29'), false);
  assert.equal(validDate('2026-99-99'), false);
});
test('expenses without sales show a recorded loss', () => {
  const ledger = {version: 1, sales: [], expenses: [{id: 'a', date: '2026-10-24', description: 'Rent', category: 'Rent', amount: 20000}]};
  const result = summarize(ledger, '2026-10-24', '2026-10-24');
  assert.equal(result.grossProfit, 0);
  assert.equal(result.estimatedProfit, -20000);
});
test('excessive totals cannot lose integer precision', () => {
  const ledger = {version: 1, sales: Array.from({length: 1000}, (_, index) => sale({id: String(index), quantity: 100000, price: 100000000, cost: 0})), expenses: []};
  assert.throws(() => validateLedger(ledger), /supported amount/);
});
