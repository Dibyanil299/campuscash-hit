import { describe, expect, it } from 'vitest';
import { formatINR, multiplyPaise, rupeesToPaise, splitEquallyPaise, sumPaise } from '../lib/money';
import { computeGroupBalances, validateSplitsSum } from '../lib/splits';
import type { GroupMember, Settlement, SharedExpense } from '../types/domain';

describe('Integer Paise Monetary Arithmetic', () => {
  it('parses decimal rupee strings into exact paise without floating-point drift', () => {
    expect(rupeesToPaise('70')).toBe(7000);
    expect(rupeesToPaise('90')).toBe(9000);
    expect(rupeesToPaise('45.50')).toBe(4550);
    expect(rupeesToPaise('19.99')).toBe(1999);
    expect(rupeesToPaise('₹1,250.5')).toBe(125050);
  });

  it('multiplies unit price and quantity cleanly', () => {
    expect(multiplyPaise(rupeesToPaise('40'), 2)).toBe(8000);
    expect(multiplyPaise(rupeesToPaise('90'), 3)).toBe(27000);
  });

  it('formats INR properly with Indian numbering system', () => {
    expect(formatINR(9000)).toBe('₹90');
    expect(formatINR(120000)).toBe('₹1,200');
    expect(formatINR(15000000)).toBe('₹1,50,000');
    expect(formatINR(-4550)).toBe('-₹45.50');
  });

  it('splits odd paise amounts deterministically so sum equals exact total', () => {
    const shares = splitEquallyPaise(10000, 3); // ₹100 among 3 roommates
    expect(shares).toEqual([3334, 3333, 3333]);
    expect(sumPaise(shares)).toBe(10000);

    const equalThreeHundred = splitEquallyPaise(30000, 3); // ₹300 among 3
    expect(equalThreeHundred).toEqual([10000, 10000, 10000]);
  });
});

describe('Roommate Expense Split & Settlement Accuracy', () => {
  const members: GroupMember[] = [
    { id: 'm1', group_id: 'g1', user_id: 'u1', display_name: 'Arnab', email: '', roll_number: '', role: 'admin', status: 'active', created_at: '' },
    { id: 'm2', group_id: 'g1', user_id: 'u2', display_name: 'Rohan', email: '', roll_number: '', role: 'member', status: 'active', created_at: '' },
    { id: 'm3', group_id: 'g1', user_id: 'u3', display_name: 'Sayan', email: '', roll_number: '', role: 'member', status: 'active', created_at: '' },
  ];

  it('validates split sums strictly', () => {
    expect(
      validateSplitsSum(30000, [
        { member_id: 'm1', share_amount_paise: 10000 },
        { member_id: 'm2', share_amount_paise: 10000 },
        { member_id: 'm3', share_amount_paise: 10000 },
      ])
    ).toBe(true);
    expect(
      validateSplitsSum(30000, [
        { member_id: 'm1', share_amount_paise: 10000 },
        { member_id: 'm2', share_amount_paise: 10000 },
        { member_id: 'm3', share_amount_paise: 9900 },
      ])
    ).toBe(false);
  });

  it('computes balances and settlement instructions accurately for 3 roommates sharing ₹300', () => {
    const expenses: SharedExpense[] = [
      {
        id: 'e1',
        group_id: 'g1',
        paid_by_member_id: 'm1',
        created_by_user_id: 'u1',
        title: 'Room Groceries',
        total_amount_paise: 30000,
        split_mode: 'equal',
        occurred_at: '2026-12-17T12:00:00Z',
        notes: '',
        created_at: '',
        updated_at: '',
        splits: [
          { id: 's1', shared_expense_id: 'e1', member_id: 'm1', share_amount_paise: 10000 },
          { id: 's2', shared_expense_id: 'e1', member_id: 'm2', share_amount_paise: 10000 },
          { id: 's3', shared_expense_id: 'e1', member_id: 'm3', share_amount_paise: 10000 },
        ],
      },
    ];

    const { balances, instructions } = computeGroupBalances(members, expenses, []);
    expect(balances.find((b) => b.memberId === 'm1')?.netBalancePaise).toBe(20000);
    expect(balances.find((b) => b.memberId === 'm2')?.netBalancePaise).toBe(-10000);
    expect(balances.find((b) => b.memberId === 'm3')?.netBalancePaise).toBe(-10000);

    expect(instructions).toHaveLength(2);
    expect(instructions.every((i) => i.toMemberId === 'm1' && i.amountPaise === 10000)).toBe(true);

    // After Rohan settles ₹100
    const settlements: Settlement[] = [
      {
        id: 'st1',
        group_id: 'g1',
        from_member_id: 'm2',
        to_member_id: 'm1',
        amount_paise: 10000,
        settled_at: '2026-12-17T14:00:00Z',
        notes: '',
        created_by_user_id: 'u1',
        transaction_id: null,
        created_at: '',
      },
    ];
    const after = computeGroupBalances(members, expenses, settlements);
    expect(after.balances.find((b) => b.memberId === 'm2')?.netBalancePaise).toBe(0);
    expect(after.balances.find((b) => b.memberId === 'm1')?.netBalancePaise).toBe(10000);
    expect(after.instructions).toEqual([
      { fromMemberId: 'm3', fromName: 'Sayan', toMemberId: 'm1', toName: 'Arnab', amountPaise: 10000 },
    ]);
  });
});
