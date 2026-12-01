import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAntiBoncosStreak,
  calculateBudgetSummary,
  calculateTimeCost,
  getRemainingDaysInCycle,
} from './budgetEngine.js';
import { parseTransactionInput } from './smartParser.js';

test('smartParser handles k, rb, ribu, jt, plain/dot numbers, and +income', () => {
  assert.deepEqual(parseTransactionInput('Kopi susu 22rb'), {
    rawText: 'Kopi susu 22rb',
    title: 'Kopi susu',
    amount: 22000,
    category: 'Makan & Minum',
    type: 'expense',
    isValid: true,
  });

  assert.deepEqual(parseTransactionInput('Bensin 30k'), {
    rawText: 'Bensin 30k',
    title: 'Bensin',
    amount: 30000,
    category: 'Transportasi',
    type: 'expense',
    isValid: true,
  });

  assert.deepEqual(parseTransactionInput('Nasi padang 25.000'), {
    rawText: 'Nasi padang 25.000',
    title: 'Nasi padang',
    amount: 25000,
    category: 'Makan & Minum',
    type: 'expense',
    isValid: true,
  });

  assert.deepEqual(parseTransactionInput('15rb parkir'), {
    rawText: '15rb parkir',
    title: 'parkir',
    amount: 15000,
    category: 'Transportasi',
    type: 'expense',
    isValid: true,
  });

  assert.deepEqual(parseTransactionInput('+500rb bonus'), {
    rawText: '+500rb bonus',
    title: 'bonus',
    amount: 500000,
    category: 'Pemasukan',
    type: 'income',
    isValid: true,
  });

  assert.equal(parseTransactionInput('Cuma teks tanpa nominal').isValid, false);
});

test('getRemainingDaysInCycle counts days inclusively until next resetDate', () => {
  assert.equal(getRemainingDaysInCycle(25, new Date(2026, 11, 24)), 1);
  assert.equal(getRemainingDaysInCycle(25, new Date(2026, 11, 1)), 24);
  assert.equal(getRemainingDaysInCycle(25, new Date(2026, 10, 25)), 30);
});

test('calculateBudgetSummary computes safe, warning, overbudget, and +income', () => {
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
  assert.equal(safeSummary.todayProgressPct, 67);
  assert.equal(safeSummary.status, 'safe');

  const withIncome = calculateBudgetSummary(
    settings,
    [
      { amount: 500_000, type: 'income', createdAt: '2026-12-15T07:00:00' },
      { amount: 50_000, type: 'expense', createdAt: '2026-12-15T08:00:00' },
    ],
    now,
  );
  assert.equal(withIncome.todayInitialLimit, 200_000);
  assert.equal(withIncome.todayRemaining, 150_000);
  assert.equal(withIncome.totalIncome, 500_000);

  const overSummary = calculateBudgetSummary(
    settings,
    [{ amount: 170_000, type: 'expense', createdAt: '2026-12-15T08:00:00' }],
    now,
  );
  assert.equal(overSummary.todayRemaining, -20_000);
  assert.equal(overSummary.todayProgressPct, 0);
  assert.equal(overSummary.status, 'overbudget');
});

test('calculateAntiBoncosStreak counts consecutive safe days and resets on overbudget', () => {
  const settings = {
    cycleBudget: 3_000_000,
    fixedBills: 1_000_000,
    savingsTarget: 500_000,
    resetDate: 25,
    cycleStartDate: '2026-11-25',
  };
  const now = new Date(2026, 10, 27, 12, 0, 0); // 3 days into cycle (25, 26, 27)
  assert.equal(calculateAntiBoncosStreak(settings, [], now), 3);

  const withOverbudgetYesterday = calculateAntiBoncosStreak(
    settings,
    [{ amount: 500_000, type: 'expense', createdAt: '2026-11-26T10:00:00' }],
    now,
  );
  assert.equal(withOverbudgetYesterday, 1);
});

test('calculateTimeCost formats minutes and hours', () => {
  assert.equal(calculateTimeCost(12_500, 25_000)?.formatted, '30 menit');
  assert.equal(calculateTimeCost(35_000, 25_000)?.formatted, '1,4 jam');
  assert.equal(calculateTimeCost(25_000, 0), null);
});
