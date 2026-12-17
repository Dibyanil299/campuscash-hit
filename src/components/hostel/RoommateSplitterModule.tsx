import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Copy, Plus, UserPlus, Users } from 'lucide-react';
import { formatINR, rupeesToPaise, splitEquallyPaise, sumPaise } from '../../lib/money';
import { computeGroupBalances, validateSplitsSum } from '../../lib/splits';
import { useApp } from '../../context/AppContext';
import { backend } from '../../services/backend';
import { EmptyState, Modal } from '../ui/Primitives';

export function RoommateSplitterModule() {
  const { user, workspace, refreshWorkspace, notify } = useApp();
  const groups = workspace?.roommateGroups ?? [];
  const allMembers = workspace?.groupMembers ?? [];
  const allExpenses = workspace?.sharedExpenses ?? [];
  const allSettlements = workspace?.settlements ?? [];

  const [selectedGroupId, setSelectedGroupId] = useState<string>(groups[0]?.id ?? '');
  const activeGroup = groups.find((g) => g.id === selectedGroupId) ?? groups[0];

  // Modals
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [hostelRoom, setHostelRoom] = useState('');
  const [joinCode, setJoinCode] = useState('');

  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRoll, setMemberRoll] = useState('');

  const [addExpenseOpen, setAddExpenseOpen] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [paidById, setPaidById] = useState('');
  const [splitMode, setSplitMode] = useState<'equal' | 'custom'>('equal');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [customShares, setCustomShares] = useState<Record<string, string>>({});

  const [settleOpen, setSettleOpen] = useState(false);
  const [settleFrom, setSettleFrom] = useState('');
  const [settleTo, setSettleTo] = useState('');
  const [settleAmt, setSettleAmt] = useState('');
  const [recordPersonalTx, setRecordPersonalTx] = useState(true);

  const members = useMemo(
    () => (activeGroup ? allMembers.filter((m) => m.group_id === activeGroup.id) : []),
    [allMembers, activeGroup]
  );
  const expenses = useMemo(
    () => (activeGroup ? allExpenses.filter((e) => e.group_id === activeGroup.id) : []),
    [allExpenses, activeGroup]
  );
  const settlements = useMemo(
    () => (activeGroup ? allSettlements.filter((s) => s.group_id === activeGroup.id) : []),
    [allSettlements, activeGroup]
  );

  const { balances, instructions } = useMemo(
    () => computeGroupBalances(members, expenses, settlements),
    [members, expenses, settlements]
  );

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !groupName.trim()) return;
    const g = await backend.createRoommateGroup(user.id, groupName.trim(), hostelRoom.trim(), user.full_name);
    setSelectedGroupId(g.id);
    setGroupName('');
    setHostelRoom('');
    setCreateGroupOpen(false);
    await refreshWorkspace();
    notify(`Created roommate group "${g.name}".`);
  };

  const handleJoinGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !joinCode.trim()) return;
    try {
      const gid = await backend.joinRoommateGroup(user.id, joinCode.trim(), user.full_name);
      setSelectedGroupId(gid);
      setJoinCode('');
      setCreateGroupOpen(false);
      await refreshWorkspace();
      notify('Joined roommate group.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Invalid invite code', 'error');
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeGroup || !memberName.trim()) return;
    await backend.addGroupMember(user.id, activeGroup.id, {
      display_name: memberName,
      email: memberEmail,
      roll_number: memberRoll,
    });
    setMemberName('');
    setMemberEmail('');
    setMemberRoll('');
    setAddMemberOpen(false);
    await refreshWorkspace();
    notify('Roommate added to group.');
  };

  const openExpenseModal = () => {
    setPaidById(members[0]?.id ?? '');
    setSelectedMemberIds(members.map((m) => m.id));
    setCustomShares({});
    setSplitMode('equal');
    setExpTitle('');
    setExpAmount('');
    setAddExpenseOpen(true);
  };

  const handleAddSharedExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeGroup) return;
    const totalPaise = rupeesToPaise(expAmount);
    if (!expTitle.trim() || totalPaise <= 0 || !paidById) {
      notify('Enter expense title, valid ₹ amount, and payer.', 'error');
      return;
    }

    let splits: { member_id: string; share_amount_paise: number }[] = [];
    if (splitMode === 'equal') {
      const participants = selectedMemberIds.length > 0 ? selectedMemberIds : members.map((m) => m.id);
      const shares = splitEquallyPaise(totalPaise, participants.length);
      splits = participants.map((mid, idx) => ({ member_id: mid, share_amount_paise: shares[idx] }));
    } else {
      splits = members.map((m) => ({
        member_id: m.id,
        share_amount_paise: rupeesToPaise(customShares[m.id] ?? '0'),
      }));
    }

    if (!validateSplitsSum(totalPaise, splits)) {
      const sum = sumPaise(splits.map((s) => s.share_amount_paise));
      notify(`Custom split sum (${formatINR(sum)}) must equal total (${formatINR(totalPaise)}).`, 'error');
      return;
    }

    await backend.addSharedExpense(user.id, {
      group_id: activeGroup.id,
      paid_by_member_id: paidById,
      title: expTitle.trim(),
      total_amount_paise: totalPaise,
      split_mode: splitMode,
      occurred_at: new Date().toISOString(),
      splits,
    });
    setAddExpenseOpen(false);
    await refreshWorkspace();
    notify(`Shared expense "${expTitle.trim()}" recorded.`);
  };

  const handleSettle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeGroup) return;
    const amt = rupeesToPaise(settleAmt);
    if (amt <= 0 || !settleFrom || !settleTo || settleFrom === settleTo) {
      notify('Select two different roommates and a positive settlement amount.', 'error');
      return;
    }
    await backend.addSettlement(user.id, {
      group_id: activeGroup.id,
      from_member_id: settleFrom,
      to_member_id: settleTo,
      amount_paise: amt,
      settled_at: new Date().toISOString(),
      record_personal_tx: recordPersonalTx,
    });
    setSettleOpen(false);
    await refreshWorkspace();
    notify('Settlement recorded.');
  };

  const memberNameById = (id: string) => members.find((m) => m.id === id)?.display_name ?? 'Member';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg sm:text-xl font-bold text-ink">Roommate Expense Splitter</h3>
          <p className="text-xs text-muted">
            Split room groceries, Wi-Fi, water jars, and meals with exact integer ₹ precision. Private to group members.
          </p>
        </div>
        <button type="button" onClick={() => setCreateGroupOpen(true)} className="cc-btn-primary text-xs flex items-center gap-1.5 self-start">
          <Plus className="h-3.5 w-3.5" />
          <span>New / Join Group</span>
        </button>
      </div>

      {groups.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No roommate groups yet"
          description="Create a room group (e.g. Block B · Room 204) or join using a roommate's invite code."
          action={
            <button type="button" onClick={() => setCreateGroupOpen(true)} className="cc-btn-primary text-xs">
              Create Roommate Group
            </button>
          }
        />
      ) : (
        <>
          {/* Group Selector */}
          <div className="flex flex-wrap items-center gap-2">
            {groups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedGroupId(g.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  g.id === activeGroup?.id
                    ? 'bg-accent/15 border-accent text-accent'
                    : 'bg-card border-hairline text-muted hover:text-ink'
                }`}
              >
                {g.name} {g.hostel_room ? `· ${g.hostel_room}` : ''}
              </button>
            ))}
          </div>

          {activeGroup && (
            <div className="space-y-5">
              {/* Group Action Header */}
              <div className="cc-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-xs font-semibold text-ink">
                    {members.length} {members.length === 1 ? 'member' : 'members'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(activeGroup.invite_code);
                      notify(`Copied invite code: ${activeGroup.invite_code}`);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface border border-hairline text-[11px] text-muted hover:text-ink"
                  >
                    <span>Invite Code: <strong className="text-ink font-mono">{activeGroup.invite_code}</strong></span>
                    <Copy className="h-3 w-3" />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => setAddMemberOpen(true)} className="cc-btn-secondary text-xs flex items-center gap-1.5">
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Add Roommate</span>
                  </button>
                  <button type="button" onClick={openExpenseModal} className="cc-btn-primary text-xs flex items-center gap-1.5">
                    <Plus className="h-3.5 w-3.5" />
                    <span>Split Expense</span>
                  </button>
                </div>
              </div>

              {/* Balances & Who Owes Whom */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="cc-card p-5 lg:col-span-6 space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Individual Balances</h4>
                  <div className="space-y-2">
                    {balances.map((b) => (
                      <div key={b.memberId} className="p-3 rounded-xl bg-surface border border-hairline flex items-center justify-between">
                        <div>
                          <p className="text-xs font-semibold text-ink">{b.displayName}</p>
                          <p className="text-[11px] text-muted tabular-nums">
                            Paid {formatINR(b.paidPaise)} · Share {formatINR(b.owedSharePaise)}
                          </p>
                        </div>
                        <span
                          className={`text-sm font-bold tabular-nums ${
                            b.netBalancePaise > 0
                              ? 'text-accent'
                              : b.netBalancePaise < 0
                              ? 'text-red-400'
                              : 'text-muted'
                          }`}
                        >
                          {b.netBalancePaise > 0
                            ? `+${formatINR(b.netBalancePaise)}`
                            : b.netBalancePaise < 0
                            ? formatINR(b.netBalancePaise)
                            : 'Settled'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="cc-card p-5 lg:col-span-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Who Owes Whom</h4>
                    {members.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          const first = instructions[0];
                          setSettleFrom(first?.fromMemberId ?? members[0].id);
                          setSettleTo(first?.toMemberId ?? members[1].id);
                          setSettleAmt(first ? String(first.amountPaise / 100) : '');
                          setSettleOpen(true);
                        }}
                        className="text-xs font-semibold text-accent hover:underline"
                      >
                        Record Settlement
                      </button>
                    )}
                  </div>

                  {instructions.length === 0 ? (
                    <div className="p-6 rounded-xl bg-surface border border-hairline text-center space-y-1">
                      <CheckCircle2 className="h-5 w-5 text-accent mx-auto" />
                      <p className="text-xs font-semibold text-ink">All balances settled</p>
                      <p className="text-[11px] text-muted">No pending roommate payments in this group.</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {instructions.map((ins, idx) => (
                        <div
                          key={`${ins.fromMemberId}-${ins.toMemberId}-${idx}`}
                          className="p-3 rounded-xl bg-surface border border-hairline flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 text-xs font-medium text-ink">
                            <span>{ins.fromName}</span>
                            <ArrowRight className="h-3.5 w-3.5 text-muted" />
                            <span>{ins.toName}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-accent tabular-nums">
                              {formatINR(ins.amountPaise)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSettleFrom(ins.fromMemberId);
                                setSettleTo(ins.toMemberId);
                                setSettleAmt(String(ins.amountPaise / 100));
                                setSettleOpen(true);
                              }}
                              className="cc-btn-secondary py-1 px-2.5 text-[11px]"
                            >
                              Settle
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Group History */}
              <div className="cc-card p-5 space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Shared Expense & Settlement History</h4>
                {expenses.length === 0 && settlements.length === 0 ? (
                  <p className="text-xs text-muted py-4 text-center">No shared expenses recorded in this group yet.</p>
                ) : (
                  <div className="divide-y divide-hairline">
                    {expenses.map((exp) => (
                      <div key={exp.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-ink">{exp.title}</p>
                          <p className="text-xs text-muted">
                            Paid by <strong>{memberNameById(exp.paid_by_member_id)}</strong> · {exp.split_mode} split ·{' '}
                            {new Date(exp.occurred_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                          </p>
                        </div>
                        <span className="text-sm font-bold text-ink tabular-nums">
                          {formatINR(exp.total_amount_paise)}
                        </span>
                      </div>
                    ))}
                    {settlements.map((st) => (
                      <div key={st.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-accent">
                            Settlement: {memberNameById(st.from_member_id)} → {memberNameById(st.to_member_id)}
                          </p>
                          <p className="text-[11px] text-muted">
                            {new Date(st.settled_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                          </p>
                        </div>
                        <span className="text-sm font-bold text-accent tabular-nums">{formatINR(st.amount_paise)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Create / Join Group Modal */}
      <Modal open={createGroupOpen} onClose={() => setCreateGroupOpen(false)} title="Roommate Group">
        <div className="space-y-5">
          <form onSubmit={handleCreateGroup} className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Create New Group</h4>
            <input
              type="text"
              required
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Group name (e.g. Room 204 Boys)"
              className="cc-input"
            />
            <input
              type="text"
              value={hostelRoom}
              onChange={(e) => setHostelRoom(e.target.value)}
              placeholder="Hostel / Room (optional)"
              className="cc-input"
            />
            <button type="submit" className="cc-btn-primary w-full text-xs">
              Create Group
            </button>
          </form>

          <form onSubmit={handleJoinGroup} className="space-y-3 pt-4 border-t border-hairline">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Or Join via Invite Code</h4>
            <div className="flex gap-2">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="Enter 8-char invite code"
                className="cc-input flex-1 font-mono"
              />
              <button type="submit" className="cc-btn-secondary text-xs">
                Join
              </button>
            </div>
          </form>
        </div>
      </Modal>

      {/* Add Member Modal */}
      <Modal open={addMemberOpen} onClose={() => setAddMemberOpen(false)} title="Add Roommate">
        <form onSubmit={handleAddMember} className="space-y-3">
          <input
            type="text"
            required
            value={memberName}
            onChange={(e) => setMemberName(e.target.value)}
            placeholder="Roommate name *"
            className="cc-input"
          />
          <input
            type="email"
            value={memberEmail}
            onChange={(e) => setMemberEmail(e.target.value)}
            placeholder="Email (optional, for invite)"
            className="cc-input"
          />
          <input
            type="text"
            value={memberRoll}
            onChange={(e) => setMemberRoll(e.target.value)}
            placeholder="HIT Roll No. (optional)"
            className="cc-input uppercase"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddMemberOpen(false)} className="cc-btn-secondary">
              Cancel
            </button>
            <button type="submit" className="cc-btn-primary">
              Add Member
            </button>
          </div>
        </form>
      </Modal>

      {/* Split Expense Modal */}
      <Modal open={addExpenseOpen} onClose={() => setAddExpenseOpen(false)} title="Record Shared Expense">
        <form onSubmit={handleAddSharedExpense} className="space-y-3.5">
          <input
            type="text"
            required
            value={expTitle}
            onChange={(e) => setExpTitle(e.target.value)}
            placeholder="What was this for? (e.g. Drinking water & snacks)"
            className="cc-input"
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Total Amount (₹)</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="e.g. 300"
                className="cc-input tabular-nums font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Paid By</label>
              <select value={paidById} onChange={(e) => setPaidById(e.target.value)} className="cc-input">
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.display_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 p-1 rounded-xl bg-surface border border-hairline">
            {(['equal', 'custom'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSplitMode(m)}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                  splitMode === m ? 'bg-card text-ink border border-hairline' : 'text-muted'
                }`}
              >
                {m} Split
              </button>
            ))}
          </div>

          {splitMode === 'equal' ? (
            <div className="space-y-2">
              <p className="text-xs text-muted">Split equally among:</p>
              <div className="flex flex-wrap gap-2">
                {members.map((m) => {
                  const checked = selectedMemberIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        setSelectedMemberIds((prev) =>
                          prev.includes(m.id) ? prev.filter((x) => x !== m.id) : [...prev, m.id]
                        )
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs border ${
                        checked ? 'bg-accent/15 border-accent text-accent' : 'bg-surface border-hairline text-muted'
                      }`}
                    >
                      {m.display_name}
                    </button>
                  );
                })}
              </div>
              {expAmount && selectedMemberIds.length > 0 && (
                <p className="text-xs text-accent tabular-nums">
                  Per person share: ≈{' '}
                  {formatINR(splitEquallyPaise(rupeesToPaise(expAmount), selectedMemberIds.length)[0] ?? 0)}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {members.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-2">
                  <span className="text-xs text-ink">{m.display_name}</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={customShares[m.id] ?? ''}
                    onChange={(e) => setCustomShares((s) => ({ ...s, [m.id]: e.target.value }))}
                    placeholder="Share ₹"
                    className="cc-input w-28 text-right tabular-nums"
                  />
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddExpenseOpen(false)} className="cc-btn-secondary">
              Cancel
            </button>
            <button type="submit" className="cc-btn-primary">
              Save Split
            </button>
          </div>
        </form>
      </Modal>

      {/* Settlement Modal */}
      <Modal open={settleOpen} onClose={() => setSettleOpen(false)} title="Record Settlement">
        <form onSubmit={handleSettle} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">From (Payer)</label>
              <select value={settleFrom} onChange={(e) => setSettleFrom(e.target.value)} className="cc-input">
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.display_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">To (Receiver)</label>
              <select value={settleTo} onChange={(e) => setSettleTo(e.target.value)} className="cc-input">
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.display_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Amount (₹)</label>
            <input
              type="number"
              step="0.01"
              min="1"
              required
              value={settleAmt}
              onChange={(e) => setSettleAmt(e.target.value)}
              className="cc-input tabular-nums font-semibold"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-muted cursor-pointer">
            <input
              type="checkbox"
              checked={recordPersonalTx}
              onChange={(e) => setRecordPersonalTx(e.target.checked)}
              className="rounded"
            />
            <span>Also add a settlement entry to my personal transaction timeline</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSettleOpen(false)} className="cc-btn-secondary">
              Cancel
            </button>
            <button type="submit" className="cc-btn-primary">
              Confirm Settlement
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
