import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBudgetSummary,
  calculateTimeCost,
  getRemainingDaysInCycle,
} from './budgetEngine.js';
import { parseTransactionInput } from './smartParser.js';

test('smartParser handles k, rb, ribu, jt, and plain/dot numbers', () => {
  assert.deepEqual(parseTransactionInput('Kopi susu 22rb'), {
    rawText: 'Kopi susu 22rb',
    title: 'Kopi susu',
    amount: 22000,
    category: 'Makan & Minum',
    isValid: true,
  });

  assert.deepEqual(parseTransactionInput('Bensin 30k'), {
    rawText: 'Bensin 30k',
    title: 'Bensin',
    amount: 30000,
    category: 'Transportasi',
    isValid: true,
  });

  assert.deepEqual(parseTransactionInput('Nasi padang 25.000'), {
    rawText: 'Nasi padang 25.000',
    title: 'Nasi padang',
    amount: 25000,
    category: 'Makan & Minum',
    isValid: true,
  });

  assert.deepEqual(parseTransactionInput('15rb parkir'), {
    rawText: '15rb parkir',
    title: 'parkir',
    amount: 15000,
    category: 'Transportasi',
    isValid: true,
  });

  assert.deepEqual(parseTransactionInput('Sepatu lari 1,5jt'), {
    rawText: 'Sepatu lari 1,5jt',
    title: 'Sepatu lari',
    amount: 1500000,
    category: 'Belanja',
    isValid: true,
  });

  assert.equal(parseTransactionInput('Cuma teks tanpa nominal').isValid, false);
});

test('getRemainingDaysInCycle counts days inclusively until next resetDate', () => {
  assert.equal(getRemainingDaysInCycle(25, new Date(2026, 11, 24)), 1);
  assert.equal(getRemainingDaysInCycle(25, new Date(2026, 11, 1)), 24);
  assert.equal(getRemainingDaysInCycle(25, new Date(2026, 10, 25)), 30);
});

test('calculateBudgetSummary computes safe, warning, and overbudget states', () => {
  const settings = {
    cycleBudget: 3_000_000,
    fixedBills: 1_000_000,
    savingsTarget: 500_000,
    resetDate: 25,
    cycleStartDate: '2026-11-25',
    hourlyRate: 25_000,
  };
  const now = new Date(2026, 11, 15, 10, 0, 0); // 10 days left to Dec 25 -> 150.000/day

  const safeSummary = calculateBudgetSummary(
    settings,
    [{ amount: 50_000, type: 'expense', createdAt: '2026-12-15T08:00:00' }],
    now,
  );
  assert.equal(safeSummary.todayInitialLimit, 150_000);
  assert.equal(safeSummary.todayRemaining, 100_000);
  assert.equal(safeSummary.status, 'safe');

  const warningSummary = calculateBudgetSummary(
    settings,
    [{ amount: 130_000, type: 'expense', createdAt: '2026-12-15T08:00:00' }],
    now,
  );
  assert.equal(warningSummary.todayRemaining, 20_000);
  assert.equal(warningSummary.status, 'warning');

  const overSummary = calculateBudgetSummary(
    settings,
    [{ amount: 170_000, type: 'expense', createdAt: '2026-12-15T08:00:00' }],
    now,
  );
  assert.equal(overSummary.todayRemaining, -20_000);
  assert.equal(overSummary.status, 'overbudget');
});

test('calculateTimeCost formats minutes and hours', () => {
  assert.equal(calculateTimeCost(12_500, 25_000)?.formatted, '30 menit');
  assert.equal(calculateTimeCost(35_000, 25_000)?.formatted, '1,4 jam');
  assert.equal(calculateTimeCost(25_000, 0), null);
});

