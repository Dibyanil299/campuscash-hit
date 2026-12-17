import type { GroupMember, Settlement, SharedExpense } from '../types/domain';

export interface MemberBalance {
  memberId: string;
  displayName: string;
  paidPaise: number;
  owedSharePaise: number;
  settledOutPaise: number;
  settledInPaise: number;
  /** Positive = others owe this member; Negative = this member owes others */
  netBalancePaise: number;
}

export interface DebtInstruction {
  fromMemberId: string;
  fromName: string;
  toMemberId: string;
  toName: string;
  amountPaise: number;
}

export function validateSplitsSum(totalPaise: number, splits: { member_id: string; share_amount_paise: number }[]): boolean {
  if (totalPaise <= 0) return false;
  let sum = 0;
  for (const s of splits) {
    if (s.share_amount_paise < 0 || !Number.isInteger(s.share_amount_paise)) return false;
    sum += s.share_amount_paise;
  }
  return sum === Math.trunc(totalPaise);
}

export function computeGroupBalances(
  members: GroupMember[],
  expenses: SharedExpense[],
  settlements: Settlement[]
): { balances: MemberBalance[]; instructions: DebtInstruction[] } {
  const map = new Map<string, MemberBalance>();

  for (const m of members) {
    map.set(m.id, {
      memberId: m.id,
      displayName: m.display_name,
      paidPaise: 0,
      owedSharePaise: 0,
      settledOutPaise: 0,
      settledInPaise: 0,
      netBalancePaise: 0,
    });
  }

  for (const exp of expenses) {
    const payer = map.get(exp.paid_by_member_id);
    if (payer) {
      payer.paidPaise += Math.trunc(exp.total_amount_paise);
    }
    for (const sp of exp.splits) {
      const m = map.get(sp.member_id);
      if (m) {
        m.owedSharePaise += Math.trunc(sp.share_amount_paise);
      }
    }
  }

  for (const st of settlements) {
    const from = map.get(st.from_member_id);
    const to = map.get(st.to_member_id);
    const amt = Math.trunc(st.amount_paise);
    if (from) from.settledOutPaise += amt;
    if (to) to.settledInPaise += amt;
  }

  const balances: MemberBalance[] = [];
  for (const b of map.values()) {
    // Net balance = (what I paid + what I settled out to creditors) - (my fair share + repayments I received)
    b.netBalancePaise = b.paidPaise + b.settledOutPaise - b.owedSharePaise - b.settledInPaise;
    balances.push(b);
  }

  // Greedy minimum-transfer settlement matching
  const debtors = balances
    .filter((b) => b.netBalancePaise < 0)
    .map((b) => ({ id: b.memberId, name: b.displayName, amount: -b.netBalancePaise }))
    .sort((a, b) => b.amount - a.amount);

  const creditors = balances
    .filter((b) => b.netBalancePaise > 0)
    .map((b) => ({ id: b.memberId, name: b.displayName, amount: b.netBalancePaise }))
    .sort((a, b) => b.amount - a.amount);

  const instructions: DebtInstruction[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i];
    const c = creditors[j];
    const settleAmt = Math.min(d.amount, c.amount);
    if (settleAmt > 0) {
      instructions.push({
        fromMemberId: d.id,
        fromName: d.name,
        toMemberId: c.id,
        toName: c.name,
        amountPaise: settleAmt,
      });
    }
    d.amount -= settleAmt;
    c.amount -= settleAmt;
    if (d.amount === 0) i++;
    if (c.amount === 0) j++;
  }

  return { balances, instructions };
}
