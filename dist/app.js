import {cents, emptyLedger, summarize, validateLedger} from './model.js';

const $ = selector => document.querySelector(selector);
const key = 'restaurant-ledger-v1';
const money = value => value === null ? '—' : new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'}).format(value / 100);
const dateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const shiftDate = (value, count) => { const date = new Date(`${value}T12:00:00`); date.setDate(date.getDate() + count); return dateKey(date); };
const readableDate = value => new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', year: 'numeric'}).format(new Date(`${value}T12:00:00`));
const today = dateKey(new Date());
let ledger = emptyLedger();
let example = false;
let currentTab = 'overview';
let loadError = false;

function notice(message, error = false) {
  $('#notice').textContent = message;
  $('#notice').hidden = !message;
  $('#notice').classList.toggle('error', error);
}

try {
  const saved = localStorage.getItem(key);
  if (saved) ledger = validateLedger(JSON.parse(saved));
} catch {
  loadError = true;
  notice('Saved records could not be read. Import a valid backup to restore them before adding entries.', true);
}

function persist(next) {
  validateLedger(next);
  try { localStorage.setItem(key, JSON.stringify(next)); }
  catch { throw new Error('Your browser could not save these records. Export a backup and check browser storage settings.'); }
  ledger = next;
  notice('');
}

function exampleLedger() {
  const data = emptyLedger();
  const menu = [['Chicken rice bowl', 1450, 470, 36], ['Vegetable curry', 1250, 320, 27], ['Grilled chicken wrap', 1150, 390, 23], ['Lentil soup', 650, 160, 19], ['Iced tea', 350, 60, 31]];
  for (let day = 0; day < 7; day++) {
    const date = shiftDate(today, day - 6);
    menu.forEach(([item, price, cost, base], index) => data.sales.push({id: `example-${day}-${index}`, date, item, price, cost, quantity: base + ((day * 7 + index * 3) % 13) - 5}));
    data.expenses.push({id: `example-expense-${day}`, date, description: 'Daily wages', category: 'Labor', amount: 28000 + day * 500});
  }
  data.expenses.push({id: 'example-utilities', date: today, description: 'Electricity bill', category: 'Utilities', amount: 18500});
  return data;
}
const sample = exampleLedger();

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function setNumber(selector, value) {
  $(selector).textContent = money(value);
  $(selector).classList.toggle('negative', value !== null && value < 0);
}

function range() {
  const end = $('#end').value;
  const start = $('#period').value === 'custom' ? $('#start').value : shiftDate(end, 1 - Number($('#period').value));
  if (!start || !end || start > end) throw new Error('Choose a valid date range with the start before the end.');
  return {start, end};
}

function renderTrend(result, start, end) {
  const container = $('#trend');
  container.replaceChildren();
  container.classList.toggle('empty', result.sales.length === 0);
  if (!result.sales.length) { container.append(element('p', 'No sales recorded for this period.')); return; }
  const span = Math.round((new Date(`${end}T12:00:00Z`) - new Date(`${start}T12:00:00Z`)) / 86400000) + 1;
  // Long custom ranges show recorded days rather than thousands of empty bars.
  const totals = new Map(result.days.map(day => [day.date, day.amount]));
  const days = span <= 31 ? Array.from({length: span}, (_, index) => ({date: shiftDate(start, index), amount: totals.get(shiftDate(start, index)) || 0})) : result.days;
  const shown = days.slice(-31);
  $('#trend-caption').textContent = days.length > 31 ? 'Last 31 recorded days' : '';
  const max = Math.max(...shown.map(day => day.amount), 1);
  shown.forEach((day, index) => {
    const wrapper = element('div', undefined, 'day-bar');
    const height = Math.round(day.amount / max * 135);
    wrapper.style.setProperty('--height', `${height}px`);
    wrapper.title = `${readableDate(day.date)}: ${money(day.amount)}`;
    wrapper.setAttribute('aria-label', wrapper.title);
    const bar = element('div', undefined, 'bar');
    bar.style.height = `${height}px`;
    const label = shown.length <= 10 || index % 5 === 0 || index === shown.length - 1 ? day.date.slice(5).replace('-', '/') : '';
    if (shown.length <= 7) wrapper.append(element('span', money(day.amount).replace('.00', ''), 'bar-value'));
    wrapper.append(bar, element('span', label, 'day-label'));
    container.append(wrapper);
  });
}

function cell(row, value, numeric = false) { row.append(element('td', value, numeric ? 'numeric' : '')); }

function renderItems(result) {
  const rank = $('#rank').value;
  const items = [...result.items].sort((a, b) => (b[rank] ?? -Infinity) - (a[rank] ?? -Infinity) || b.revenue - a.revenue || a.name.localeCompare(b.name));
  $('#items-body').replaceChildren();
  $('#items-empty').hidden = items.length > 0;
  items.forEach((item, index) => {
    const row = element('tr');
    const name = element('td');
    const content = element('span', undefined, 'item-name');
    content.append(element('span', String(index + 1).padStart(2, '0'), 'rank'), element('span', item.name));
    name.append(content);
    row.append(name);
    cell(row, item.quantity.toLocaleString(), true);
    cell(row, money(item.revenue), true);
    cell(row, item.missing ? 'Not entered' : money(item.cost), true);
    cell(row, money(item.profit), true);
    cell(row, item.profit !== null && item.revenue ? `${(item.profit / item.revenue * 100).toFixed(1)}%` : '—', true);
    $('#items-body').append(row);
  });
}

function actions(row, type) {
  const cell = element('td');
  const buttons = element('div', undefined, 'row-actions');
  const edit = element('button', 'Edit', 'text-button');
  edit.setAttribute('aria-label', `Edit ${row.item || row.description} on ${row.date}`);
  const remove = element('button', 'Delete', 'text-button danger');
  remove.setAttribute('aria-label', `Delete ${row.item || row.description} on ${row.date}`);
  edit.disabled = remove.disabled = example;
  edit.addEventListener('click', () => openForm(type, row));
  remove.addEventListener('click', () => confirmDelete(type, row));
  buttons.append(edit, remove);
  cell.append(buttons);
  return cell;
}

function renderEntries(result) {
  $('#sales-body').replaceChildren();
  $('#sales-empty').hidden = result.sales.length > 0;
  for (const entry of [...result.sales].sort((a, b) => b.date.localeCompare(a.date))) {
    const row = element('tr');
    cell(row, readableDate(entry.date)); cell(row, entry.item);
    cell(row, entry.quantity, true); cell(row, money(entry.price), true);
    cell(row, entry.cost === null ? 'Not entered' : money(entry.cost), true);
    cell(row, money(entry.price * entry.quantity), true);
    row.append(actions(entry, 'sale'));
    $('#sales-body').append(row);
  }
  $('#expenses-body').replaceChildren();
  $('#expenses-empty').hidden = result.expenses.length > 0;
  for (const entry of [...result.expenses].sort((a, b) => b.date.localeCompare(a.date))) {
    const row = element('tr');
    cell(row, readableDate(entry.date)); cell(row, entry.description); cell(row, entry.category); cell(row, money(entry.amount), true);
    row.append(actions(entry, 'expense'));
    $('#expenses-body').append(row);
  }
}

function render() {
  let dates;
  try { dates = range(); }
  catch (error) { notice(error.message, true); return; }
  if (!loadError) notice('');
  const data = example ? sample : ledger;
  const result = summarize(data, dates.start, dates.end);
  $('#period-title').textContent = currentTab === 'overview' ? ($('#period').value === '1' ? 'Daily overview' : 'Period overview') : currentTab === 'sales' ? 'Sales records' : 'Expense records';
  $('#period-description').textContent = dates.start === dates.end ? readableDate(dates.end) : `${readableDate(dates.start)} – ${readableDate(dates.end)}`;
  $('#start-label').hidden = $('#period').value !== 'custom';
  $('#end-label').textContent = $('#period').value === '1' ? 'Date' : 'Through';
  $('#demo-notice').hidden = !example;
  $('#example').textContent = example ? 'Your data' : 'View example';
  $('#backup').disabled = example || loadError;
  setNumber('#revenue', result.revenue);
  setNumber('#gross', result.grossProfit);
  setNumber('#expenses-total', result.operatingExpenses);
  setNumber('#profit', result.estimatedProfit);
  $('#units').textContent = `${result.units.toLocaleString()} items sold`;
  $('#expense-count').textContent = `${result.expenses.length} ${result.expenses.length === 1 ? 'entry' : 'entries'}`;
  $('#gross-detail').textContent = result.cost !== null ? `${money(result.cost)} in item costs` : 'Revenue less item costs';
  $('#cost-warning').hidden = !result.missingCostUnits;
  $('#cost-warning').textContent = `Costs are missing for ${result.missingCostUnits.toLocaleString()} items sold. Add unit costs to calculate total profit and margin.`;
  $('#margin').textContent = result.margin === null ? '—' : `${result.margin.toFixed(1)}%`;
  $('#average').textContent = result.units ? money(Math.round(result.revenue / result.units)) : '—';
  const top = [...result.items].sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)[0];
  $('#top-item').textContent = top ? `${top.name} (${top.quantity})` : '—';
  $('#analysis-note').textContent = result.estimatedProfit === null ? (result.sales.length ? 'Complete item costs to see whether recorded sales cover costs and expenses.' : 'Add sales and operating expenses to review the day.') : result.estimatedProfit >= 0 ? `Recorded revenue exceeds recorded costs and expenses by ${money(result.estimatedProfit)}.` : `Recorded costs and expenses exceed revenue by ${money(-result.estimatedProfit)}.`;
  $('#trend-caption').textContent = '';
  renderTrend(result, dates.start, dates.end);
  renderItems(result);
  renderEntries(result);
  for (const tab of ['overview', 'sales', 'expenses']) {
    $(`#${tab}-panel`).hidden = currentTab !== tab;
    const button = $(`[data-tab="${tab}"]`);
    button.classList.toggle('selected', currentTab === tab);
    if (currentTab === tab) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
  }
  $('#menu-items').replaceChildren(...[...new Set(ledger.sales.map(row => row.item))].map(name => { const option = element('option'); option.value = name; return option; }));
}

function openForm(type, record = null) {
  if (loadError) { notice('Import a valid backup before editing records.', true); return; }
  if (example) { example = false; render(); }
  const form = $(`#${type}-form`);
  form.reset();
  form.elements.id.value = record?.id || '';
  form.elements.date.value = record?.date || $('#end').value || today;
  $(`#${type}-title`).textContent = `${record ? 'Edit' : 'Add'} ${type === 'sale' ? 'sales' : 'expense'}`;
  $(`#${type}-error`).hidden = true;
  if (record) for (const [field, value] of Object.entries(record)) {
    if (!form.elements.namedItem(field)) continue;
    form.elements.namedItem(field).value = ['price', 'cost', 'amount'].includes(field) ? value === null ? '' : (value / 100).toFixed(2) : value;
  }
  $(`#${type}-dialog`).showModal();
}

function saveForm(type, event) {
  event.preventDefault();
  const fields = new FormData(event.target);
  try {
    const record = {id: fields.get('id') || crypto.randomUUID(), date: fields.get('date')};
    if (type === 'sale') Object.assign(record, {item: fields.get('item').trim(), quantity: Number(fields.get('quantity')), price: cents(fields.get('price')), cost: fields.get('cost') === '' ? null : cents(fields.get('cost'))});
    else Object.assign(record, {description: fields.get('description').trim(), category: fields.get('category'), amount: cents(fields.get('amount'))});
    const collection = type === 'sale' ? 'sales' : 'expenses';
    const records = ledger[collection].filter(row => row.id !== record.id);
    persist({...ledger, [collection]: [...records, record]});
    $('#end').value = record.date;
    if ($('#period').value === 'custom' && $('#start').value > record.date) $('#start').value = record.date;
    $(`#${type}-dialog`).close();
    render();
  } catch (error) {
    const output = $(`#${type}-error`);
    output.textContent = error.message;
    output.hidden = false;
  }
}

function confirmDelete(type, record) {
  const dialog = $('#delete-dialog');
  $('#delete-description').textContent = `${record.item || record.description} · ${readableDate(record.date)}`;
  dialog.returnValue = '';
  dialog.addEventListener('close', () => {
    if (dialog.returnValue !== 'delete') return;
    const collection = type === 'sale' ? 'sales' : 'expenses';
    try { persist({...ledger, [collection]: ledger[collection].filter(row => row.id !== record.id)}); render(); }
    catch (error) { notice(error.message, true); }
  }, {once: true});
  dialog.showModal();
}

function download(filename, contents, type) {
  const url = URL.createObjectURL(new Blob([contents], {type}));
  const link = element('a');
  link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportCSV(type) {
  const {start, end} = range();
  const result = summarize(example ? sample : ledger, start, end);
  const rows = type === 'sales' ? [['Date', 'Item', 'Quantity', 'Unit price USD', 'Unit cost USD', 'Revenue USD'], ...result.sales.map(row => [row.date, row.item, row.quantity, (row.price / 100).toFixed(2), row.cost === null ? '' : (row.cost / 100).toFixed(2), (row.price * row.quantity / 100).toFixed(2)])] : [['Date', 'Description', 'Category', 'Amount USD'], ...result.expenses.map(row => [row.date, row.description, row.category, (row.amount / 100).toFixed(2)])];
  const escape = value => {
    let text = String(value);
    if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
    return `"${text.replaceAll('"', '""')}"`;
  };
  download(`restaurant-${type}-${start}-${end}.csv`, rows.map(row => row.map(escape).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
}

$('#end').value = today;
$('#start').value = shiftDate(today, -6);
for (const id of ['period', 'start', 'end', 'rank']) $(`#${id}`).addEventListener('change', render);
document.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => { currentTab = button.dataset.tab; render(); }));
document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => $(`#${button.dataset.close}`).close()));
$('#add-sale').addEventListener('click', () => openForm('sale'));
$('#add-expense').addEventListener('click', () => openForm('expense'));
$('#sale-form').addEventListener('submit', event => saveForm('sale', event));
$('#expense-form').addEventListener('submit', event => saveForm('expense', event));
$('#example').addEventListener('click', () => { example = !example; if (example) { $('#end').value = today; $('#period').value = '7'; } render(); });
$('#leave-example').addEventListener('click', () => { example = false; render(); });
$('#backup').addEventListener('click', () => download(`restaurant-backup-${today}.json`, JSON.stringify(ledger, null, 2), 'application/json'));
$('#import').addEventListener('click', () => $('#backup-file').click());
$('#backup-file').addEventListener('change', async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size > 10 * 1024 * 1024) throw new Error('Choose a backup smaller than 10 MB.');
    const incoming = validateLedger(JSON.parse(await file.text()));
    const merged = structuredClone(ledger);
    let added = 0;
    for (const type of ['sales', 'expenses']) for (const row of incoming[type]) {
      const existing = merged[type].find(item => item.id === row.id);
      if (existing && JSON.stringify(existing) !== JSON.stringify(row)) throw new Error('This backup contains a changed version of an existing entry. Import was cancelled to preserve your records.');
      if (!existing) { merged[type].push(row); added++; }
    }
    persist(merged);
    loadError = false; example = false;
    const latest = [...merged.sales, ...merged.expenses].map(row => row.date).sort().at(-1);
    if (latest) { $('#end').value = latest; $('#period').value = '7'; }
    render(); notice(`Imported ${added} ${added === 1 ? 'record' : 'records'}. Existing entries were kept.`);
  } catch (error) { notice(error.message, true); }
  event.target.value = '';
});
$('#export-sales').addEventListener('click', () => exportCSV('sales'));
$('#export-expenses').addEventListener('click', () => exportCSV('expenses'));
render();
