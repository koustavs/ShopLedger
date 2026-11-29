'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Saved order lines carry HSN but no gstRate. Keep the field present and null
// to characterize the current fallback behavior in both calculation paths.
function line(name, sku, hsn, price, qty) {
  return { name, sku, hsn, gstRate: null, price, qty };
}

function assertInvoiceOutput(order, expectedInvoice, expectedPricing) {
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const pricingTotals = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(invoiceFigures, expectedInvoice);
  assert.deepEqual(
    {
      subtotal: pricingTotals.subtotal,
      discount: pricingTotals.discount,
      tax: pricingTotals.tax,
      total: pricingTotals.total
    },
    expectedPricing
  );
}

test('FIX: invoice matches checkout GST, coupon discount, and total for modeled orders', () => {
  const cases = [
    {
      order: {
        id: 1001,
        coupon: '',
        items: [
          line('Assam CTC Masala Chai 250g', 'BEV-001', '0902', 140, 2),
          line('Unpolished Toor Dal 1kg', 'GRN-002', '0713', 165, 2)
        ]
      },
      expected: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9, gst: [18, 5], lineTax: [50.4, 16.5] }
    },
    {
      order: {
        id: 1002,
        coupon: 'SAVE10',
        items: [
          line('Indrayani Basmati Rice 5kg', 'GRN-001', '1006', 640, 1),
          line('Cold-Pressed Sunflower Oil 1L', 'OIL-001', '1512', 190, 2)
        ]
      },
      expected: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, gst: [5, 5], lineTax: [28.8, 17.1] }
    },
    {
      order: {
        id: 1004,
        coupon: 'SAVE10',
        items: [line('Cold-Pressed Groundnut Oil 5L', 'OIL-002', '1508', 1120, 2)]
      },
      expected: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, gst: [5], lineTax: [104.5] }
    },
    {
      order: {
        id: 1008,
        coupon: '',
        items: [
          line('Assam CTC Masala Chai 250g', 'BEV-001', '0902', 140, 1),
          line('Kokum Sherbet Concentrate 750ml', 'BEV-003', '2106', 180, 2)
        ]
      },
      expected: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, gst: [18, 18], lineTax: [25.2, 64.8] }
    }
  ];

  for (const { order, expected } of cases) {
    const figures = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual(
      {
        subtotal: figures.subtotal,
        discount: figures.discount,
        tax: figures.tax,
        cgst: figures.cgst,
        sgst: figures.sgst,
        total: figures.total
      },
      {
        subtotal: checkout.subtotal,
        discount: checkout.discount,
        tax: checkout.tax,
        cgst: checkout.cgst,
        sgst: checkout.sgst,
        total: checkout.total
      }
    );
    const { gst, lineTax, ...expectedTotals } = expected;
    assert.deepEqual(
      {
        subtotal: figures.subtotal,
        discount: figures.discount,
        tax: figures.tax,
        cgst: figures.cgst,
        sgst: figures.sgst,
        total: figures.total
      },
      expectedTotals
    );
    assert.deepEqual(figures.rows.map((row) => row.gstPercent), expected.gst);
    assert.deepEqual(figures.rows.map((row) => row.lineTax), expected.lineTax);
  }
});

test('invoice order #1001 uses HSN GST slabs for 5% and 18% lines', () => {
  const order = {
    id: 1001,
    coupon: '',
    items: [
      line('Assam CTC Masala Chai 250g', 'BEV-001', '0902', 140, 2),
      line('Unpolished Toor Dal 1kg', 'GRN-002', '0713', 165, 2)
    ]
  };

  assertInvoiceOutput(order, {
    subtotal: 610,
    discount: 0,
    tax: 66.9,
    cgst: 33.45,
    sgst: 33.45,
    total: 676.9,
    rows: [
      { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', qty: 2, price: 140, gstPercent: 18, line: 280, lineTax: 50.4 },
      { name: 'Unpolished Toor Dal 1kg', sku: 'GRN-002', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 }
    ]
  }, { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 });
});

test('invoice order #1002 applies SAVE10 to subtotal before HSN GST', () => {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      line('Indrayani Basmati Rice 5kg', 'GRN-001', '1006', 640, 1),
      line('Cold-Pressed Sunflower Oil 1L', 'OIL-001', '1512', 190, 2)
    ]
  };

  assertInvoiceOutput(order, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      { name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-001', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  }, { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 });
});

test('invoice order #1004 applies the SAVE10 cap before HSN GST', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [line('Cold-Pressed Groundnut Oil 5L', 'OIL-002', '1508', 1120, 2)]
  };

  assertInvoiceOutput(order, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  }, { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 });
});

test('CURRENT BEHAVIOUR: order #1008 all-18% lines produce matching invoice and pricing totals', () => {
  const order = {
    id: 1008,
    coupon: '',
    items: [
      line('Assam CTC Masala Chai 250g', 'BEV-001', '0902', 140, 1),
      line('Kokum Sherbet Concentrate 750ml', 'BEV-003', '2106', 180, 2)
    ]
  };

  assertInvoiceOutput(order, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
      { name: 'Kokum Sherbet Concentrate 750ml', sku: 'BEV-003', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  }, { subtotal: 500, discount: 0, tax: 90, total: 590 });
});
