import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBackupPayload,
  transactionsToCsv,
  validateBackupPayload,
} from './dataTransfer.js';

test('validateBackupPayload accepts valid backup JSON and rejects malformed input', () => {
  const payload = buildBackupPayload(
    { id: 1, cycleBudget: 3000000, fixedBills: 1000000, savingsTarget: 500000, resetDate: 25 },
    [
      {
        id: 10,
        rawText: 'Kopi susu 22rb',
        title: 'Kopi susu',
        amount: 22000,
        category: 'Makan & Minum',
        type: 'expense',
        createdAt: '2026-12-01T08:30:00.000Z',
      },
    ],
  );

  const validated = validateBackupPayload(JSON.stringify(payload));
  assert.equal(validated.transactions.length, 1);
  assert.equal(validated.transactions[0].amount, 22000);
  assert.equal(validated.settings?.cycleBudget, 3000000);

  assert.throws(() => validateBackupPayload('{broken json'), /JSON/);
  assert.throws(() => validateBackupPayload({ foo: 'bar' }), /transaksi/);
});

test('transactionsToCsv formats rows and escapes commas and quotes', () => {
  const csv = transactionsToCsv([
    {
      title: 'Kopi, "Gula Aren"',
      category: 'Makan & Minum',
      type: 'expense',
      amount: 22000,
      rawText: 'Kopi 22rb',
      createdAt: '2026-12-01T08:30:00.000Z',
    },
  ]);

  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^Tanggal,Judul,Kategori,Tipe,Nominal,Catatan Asli$/);
  assert.match(lines[1], /"Kopi, ""Gula Aren"""/);
});

