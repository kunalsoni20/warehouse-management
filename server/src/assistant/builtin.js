// Built-in assistant: answers common inventory questions WITHOUT any AI service or API key.
//
// How it works: it looks for keywords in the question ("low", "expire", "reorder"...),
// decides what the user is asking for, and builds the answer from the inventory snapshot.
// It is ordinary code, not an AI model, so it only understands the kinds of question
// listed in HELP below. When an API key is configured, routes/ai.js uses Claude instead.

const number = (n) => new Intl.NumberFormat('en-IN').format(n);
const rupees = (n) => `Rs. ${number(Math.round(n))}`;
const daysBetween = (from, to) => Math.round((new Date(to) - new Date(from)) / 86400000);

// Join lines into a list, cutting very long lists short.
function lines(items, max = 15) {
  if (items.length <= max) return items.join('\n');
  return [...items.slice(0, max), `...and ${items.length - max} more.`].join('\n');
}

const HELP = `I can answer questions like:
- Which products are low in stock?
- What is out of stock?
- What expires in the next 30 days?
- Which batches have expired?
- What should I reorder, and how many?
- What is the total stock value? (or the value of one category)
- Which products are moving fastest?
- How many units of Basmati Rice do we have? (or type a SKU such as FB-2001)
- Give me a summary.`;

// Words that are too common to identify a product.
const COMMON = new Set([
  'stock', 'many', 'much', 'have', 'what', 'which', 'where', 'product', 'products', 'units', 'unit',
  'left', 'there', 'show', 'tell', 'about', 'with', 'from', 'quantity', 'location', 'does', 'that',
  'this', 'pack', 'kept', 'rack', 'find', 'give', 'need', 'please', 'available', 'batch', 'batches',
]);

function describeProduct(p, batches) {
  const own = batches.filter((b) => b.sku === p.sku);
  const out = [
    `${p.name} (${p.sku}): ${number(p.quantity)} ${p.unit} in stock.`,
    `Reorder level ${p.reorder_level}, rack ${p.location || 'not set'}, supplier ${p.supplier || 'not set'}.`,
  ];
  if (p.quantity <= p.reorder_level) out.push('This product is at or below its reorder level.');
  if (own.length) out.push('Batches: ' + own.map((b) => `${b.batch_no} (${b.quantity}, expires ${b.expiry_date})`).join('; ') + '.');
  return out.join('\n');
}

// Find products whose name shares a meaningful word with the question.
function matchByName(q, products) {
  const words = q.split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !COMMON.has(w));
  if (!words.length) return [];
  const scored = products
    .map((p) => ({ p, score: words.filter((w) => p.name.toLowerCase().includes(w)).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  if (!scored.length) return [];
  return scored.filter((x) => x.score === scored[0].score).map((x) => x.p);
}

export function answerBuiltin(question, snapshot) {
  const q = question.toLowerCase();
  const { products, batches, today } = snapshot;
  const low = products.filter((p) => p.quantity <= p.reorder_level);

  // 1. A SKU in the question always means "tell me about this product".
  const bySku = products.find((p) => q.includes(p.sku.toLowerCase()));
  if (bySku) return describeProduct(bySku, batches);

  // 2. Already expired.
  if (/\bexpired\b/.test(q)) {
    const expired = batches.filter((b) => b.expiry_date < today);
    if (!expired.length) return 'No batch in stock has expired.';
    return `${expired.length} batch(es) in stock have expired:\n` +
      lines(expired.map((b) => `- ${b.sku} batch ${b.batch_no}: ${b.quantity} units, expired ${b.expiry_date}`));
  }

  // 3. Expiring soon. "in 60 days" changes the window; the default is 30 days.
  if (/expir/.test(q)) {
    const match = q.match(/(\d+)\s*(day|week|month)/);
    let days = 30;
    if (match) days = Number(match[1]) * (match[2] === 'week' ? 7 : match[2] === 'month' ? 30 : 1);
    const soon = batches.filter((b) => {
      const left = daysBetween(today, b.expiry_date);
      return left >= 0 && left <= days;
    });
    if (!soon.length) return `No batch expires in the next ${days} days.`;
    return `${soon.length} batch(es) expire in the next ${days} days:\n` +
      lines(soon.map((b) => `- ${b.sku} batch ${b.batch_no}: ${b.quantity} units, expires ${b.expiry_date} (${daysBetween(today, b.expiry_date)} days left)`));
  }

  // 4. Reorder suggestions: bring stock up to twice the reorder level,
  //    or to last month's usage if that is higher.
  if (/reorder|re-order|restock|order more|purchase|buy/.test(q)) {
    if (!low.length) return 'Nothing needs reordering. Every product is above its reorder level.';
    return 'Suggested reorder (target = twice the reorder level, or last 30 days of usage if higher):\n' +
      lines(low.map((p) => {
        const target = Math.max(p.reorder_level * 2, p.issued_last_30_days);
        return `- ${p.name} (${p.sku}): have ${p.quantity}, order about ${Math.max(target - p.quantity, 1)} ${p.unit}`;
      }));
  }

  // 5. Out of stock, then low stock.
  if (/out of stock|no stock|zero stock|finished/.test(q)) {
    const out = products.filter((p) => p.quantity === 0);
    if (!out.length) return 'Nothing is out of stock.';
    return `${out.length} product(s) are out of stock:\n` + lines(out.map((p) => `- ${p.name} (${p.sku})`));
  }
  if (/\blow\b|running out|shortage|short of|below/.test(q)) {
    if (!low.length) return 'No product is low. Everything is above its reorder level.';
    return `${low.length} product(s) are at or below their reorder level:\n` +
      lines(low.sort((a, b) => a.quantity - b.quantity)
        .map((p) => `- ${p.name} (${p.sku}): ${p.quantity} ${p.unit}, reorder level ${p.reorder_level}`));
  }

  // 6. Stock value: one category if it is named, otherwise the total with a breakdown.
  if (/value|worth|valuation/.test(q)) {
    const byCategory = {};
    for (const p of products) {
      const key = p.category || 'Uncategorised';
      byCategory[key] = (byCategory[key] || 0) + p.quantity * p.price;
    }
    const named = Object.keys(byCategory).find((c) =>
      c.toLowerCase().split(/[^a-z]+/).some((w) => w.length > 3 && q.includes(w)));
    if (named) return `Stock value of ${named}: ${rupees(byCategory[named])}.`;
    const total = Object.values(byCategory).reduce((a, b) => a + b, 0);
    return `Total stock value: ${rupees(total)}.\n` +
      lines(Object.entries(byCategory).sort((a, b) => b[1] - a[1]).map(([c, v]) => `- ${c}: ${rupees(v)}`));
  }

  // 7. Fast-moving products.
  if (/fast|most issued|top|best sell|moving|popular|most sold/.test(q)) {
    const top = products.filter((p) => p.issued_last_30_days > 0)
      .sort((a, b) => b.issued_last_30_days - a.issued_last_30_days).slice(0, 5);
    if (!top.length) return 'No stock has been issued in the last 30 days.';
    return 'Most issued in the last 30 days:\n' +
      lines(top.map((p, i) => `${i + 1}. ${p.name} (${p.sku}): ${number(p.issued_last_30_days)} ${p.unit}`));
  }

  // 8. A product mentioned by name.
  const named = matchByName(q, products);
  if (named.length === 1) return describeProduct(named[0], batches);
  if (named.length > 1) {
    return 'Several products match:\n' +
      lines(named.map((p) => `- ${p.name} (${p.sku}): ${p.quantity} ${p.unit}`), 8);
  }

  // 9. Overview.
  if (/summary|overview|status|how many products|total products|report/.test(q)) {
    const units = products.reduce((sum, p) => sum + p.quantity, 0);
    const value = products.reduce((sum, p) => sum + p.quantity * p.price, 0);
    const expired = batches.filter((b) => b.expiry_date < today).length;
    return [
      `${products.length} products, ${number(units)} units in stock, worth ${rupees(value)}.`,
      `${low.length} product(s) at or below reorder level.`,
      `${expired} expired batch(es) in stock.`,
    ].join('\n');
  }

  return `I did not understand that question.\n${HELP}`;
}
