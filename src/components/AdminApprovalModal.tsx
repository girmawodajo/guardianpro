import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  Check,
  Ban,
  Hourglass,
  CheckCircle2,
  XCircle,
  UserCheck,
  Mail,
  Phone,
  Search,
  Crown,
  RotateCcw,
} from 'lucide-react';
import {
  BillingPlanId,
  CustomerPremiumGrant,
  PaymentApprovalRequest,
  PremiumAddOnId,
} from '../types';
import { BILLING_PLANS, PREMIUM_ADDONS } from '../utils/paymentGateway';

interface AdminApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  paymentRequests: PaymentApprovalRequest[];
  customerGrants: CustomerPremiumGrant[];
  currentUserIdentifier?: string;
  onApprove: (requestId: string, adminNote?: string) => Promise<void>;
  onDecline: (requestId: string, reason?: string) => Promise<void>;
  onGrantCustomerPremium: (input: {
    contact: string;
    customerName?: string;
    planId: BillingPlanId;
    addOnIds?: PremiumAddOnId[];
    durationDays: number;
    note?: string;
    applyToCurrentSession?: boolean;
  }) => Promise<CustomerPremiumGrant>;
  onRevokeGrant: (grantId: string) => Promise<void>;
  onReactivateGrant: (grantId: string) => Promise<void>;
}

export const AdminApprovalModal: React.FC<AdminApprovalModalProps> = ({
  isOpen,
  onClose,
  paymentRequests,
  customerGrants,
  currentUserIdentifier = 'gwodajo6@gmail.com',
  onApprove,
  onDecline,
  onGrantCustomerPremium,
  onRevokeGrant,
  onReactivateGrant,
}) => {
  const [activeTab, setActiveTab] = useState<'grants' | 'payments'>('grants');
  const [declineNote, setDeclineNote] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Direct Admin Grant Customer Privilege form
  const [contactInput, setContactInput] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [grantPlanId, setGrantPlanId] = useState<BillingPlanId>('annual');
  const [durationDays, setDurationDays] = useState<number>(365);
  const [grantAddOns, setGrantAddOns] = useState<PremiumAddOnId[]>([]);
  const [grantNote, setGrantNote] = useState('');
  const [grantSearch, setGrantSearch] = useState('');
  const [isGranting, setIsGranting] = useState(false);
  const [grantSuccessMsg, setGrantSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const pendingList = paymentRequests.filter((r) => r.status === 'pending');
  const reviewedList = paymentRequests.filter((r) => r.status !== 'pending');

  const isEmailInput = contactInput.includes('@');

  const filteredGrants = customerGrants.filter((g) => {
    if (!grantSearch.trim()) return true;
    const q = grantSearch.toLowerCase();
    return (
      g.customerName.toLowerCase().includes(q) ||
      g.contactValue.toLowerCase().includes(q) ||
      g.planName.toLowerCase().includes(q)
    );
  });

  const toggleGrantAddOn = (id: PremiumAddOnId) => {
    setGrantAddOns((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleGrantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactInput.trim()) return;
    setIsGranting(true);
    setGrantSuccessMsg(null);
    try {
      const granted = await onGrantCustomerPremium({
        contact: contactInput.trim(),
        customerName: customerName.trim() || undefined,
        planId: grantPlanId,
        addOnIds: grantAddOns,
        durationDays,
        note: grantNote.trim() || undefined,
      });
      setGrantSuccessMsg(
        `Granted ${granted.planName} access to ${granted.contactValue} (${
          granted.durationDays === 0 ? 'Lifetime' : `${granted.durationDays} days`
        }).`
      );
      setContactInput('');
      setCustomerName('');
      setGrantNote('');
      setGrantAddOns([]);
    } finally {
      setIsGranting(false);
    }
  };

  const handleApprove = async (id: string) => {
    setProcessingId(id);
    try {
      await onApprove(id, 'Approved by Administrator');
    } finally {
      setProcessingId(null);
    }
  };

  const handleDecline = async (id: string) => {
    setProcessingId(id);
    try {
      await onDecline(id, declineNote.trim() || undefined);
      setDeclineNote('');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="relative px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Admin Privileges &amp; Payment Approval Console
              </h2>
              <p className="text-[11px] text-slate-400">
                Grant direct customer premium access by phone/email or approve pending checkouts
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition shrink-0"
            aria-label="Close admin console"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="px-6 pt-3 pb-0 border-b border-slate-800 flex items-center gap-2 bg-slate-950/35">
          <button
            type="button"
            onClick={() => setActiveTab('grants')}
            className={`px-3.5 py-2 rounded-t-xl text-xs font-semibold flex items-center gap-2 border-b-2 transition whitespace-nowrap shrink-0 ${
              activeTab === 'grants'
                ? 'border-emerald-400 text-white bg-slate-900/70'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Grant Access by Phone / Email</span>
            <span className="px-1.5 py-0.5 leading-none rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-mono tabular-nums">
              {customerGrants.filter((g) => g.status === 'active').length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('payments')}
            className={`px-3.5 py-2 rounded-t-xl text-xs font-semibold flex items-center gap-2 border-b-2 transition whitespace-nowrap shrink-0 ${
              activeTab === 'payments'
                ? 'border-indigo-400 text-white bg-slate-900/70'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Hourglass className="w-3.5 h-3.5 text-indigo-400" />
            <span>Payment Approval Queue</span>
            {pendingList.length > 0 && (
              <span className="px-1.5 py-0.5 leading-none rounded bg-indigo-600 text-white text-[10px] font-mono tabular-nums">
                {pendingList.length}
              </span>
            )}
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {activeTab === 'grants' ? (
            <div className="space-y-6">
              {/* Privileged Grant Form */}
              <form
                onSubmit={handleGrantSubmit}
                className="bg-slate-950/70 border border-emerald-500/30 rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                    <h3 className="font-display text-sm font-bold text-white">
                      Direct Customer Premium Privilege
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setContactInput(currentUserIdentifier);
                      if (!customerName) setCustomerName('Current Account');
                    }}
                    className="text-[11px] font-mono text-indigo-300 hover:text-indigo-200 underline text-left sm:text-right cursor-pointer"
                  >
                    Fill current account ({currentUserIdentifier})
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Customer Phone Number or Email *
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                        {isEmailInput ? <Mail className="w-3.5 h-3.5" /> : <Phone className="w-3.5 h-3.5" />}
                      </span>
                      <input
                        type="text"
                        value={contactInput}
                        onChange={(e) => setContactInput(e.target.value)}
                        placeholder="+1 555-234-5678 or parent@email.com"
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white font-mono outline-none focus:border-emerald-500"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Customer Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Sarah Johnson"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Plan Tier to Grant
                    </label>
                    <select
                      value={grantPlanId}
                      onChange={(e) => setGrantPlanId(e.target.value as BillingPlanId)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                    >
                      <option value="annual">Annual Family Pro ($60.00/yr · Ad-Free)</option>
                      <option value="monthly">Monthly Pro ($7.99/mo · Ad-Free)</option>
                      <option value="ad_supported">Free (With Ads · Core Safety Tools)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Privilege Duration
                    </label>
                    <select
                      value={durationDays}
                      onChange={(e) => setDurationDays(Number(e.target.value))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                    >
                      <option value={30}>30 Days (1 Month)</option>
                      <option value={90}>90 Days (Quarter)</option>
                      <option value={365}>365 Days (1 Year)</option>
                      <option value={0}>Lifetime Privilege</option>
                    </select>
                  </div>
                </div>

                {/* Add-Ons Checkboxes */}
                <div>
                  <span className="block text-[11px] font-semibold text-slate-300 mb-1.5">
                    Include Optional Add-Ons
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(PREMIUM_ADDONS) as PremiumAddOnId[]).map((id) => {
                      const active = grantAddOns.includes(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleGrantAddOn(id)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1 transition ${
                            active
                              ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-200'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {active && <Check className="w-3 h-3 text-emerald-300" />}
                          <span>{PREMIUM_ADDONS[id].name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={grantNote}
                    onChange={(e) => setGrantNote(e.target.value)}
                    placeholder="Admin reason / note (e.g., Cash verified, VIP family pass)"
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    disabled={isGranting || !contactInput.trim()}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>{isGranting ? 'Granting...' : 'Grant Premium Access'}</span>
                  </button>
                </div>

                {grantSuccessMsg && (
                  <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-xl px-3.5 py-2 text-xs text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{grantSuccessMsg}</span>
                  </div>
                )}
              </form>

              {/* Granted Customers Directory */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Granted Customers Directory ({filteredGrants.length})
                  </h3>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={grantSearch}
                      onChange={(e) => setGrantSearch(e.target.value)}
                      placeholder="Filter by phone, email, or name..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                {filteredGrants.length === 0 ? (
                  <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-6 text-center text-xs text-slate-400">
                    No customer grants found matching your filter.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredGrants.map((grant) => (
                      <div
                        key={grant.id}
                        className={`bg-slate-950/75 border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          grant.status === 'active'
                            ? 'border-emerald-500/35'
                            : 'border-slate-800 opacity-75'
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-white">{grant.customerName}</span>
                            <span className="px-2 py-0.5 leading-none rounded bg-slate-900 border border-slate-700 font-mono text-[11px] text-indigo-300">
                              {grant.contactValue}
                            </span>
                            <span
                              className={`px-2 py-0.5 leading-none rounded text-[10px] font-mono font-bold uppercase ${
                                grant.status === 'active'
                                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                  : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                              }`}
                            >
                              {grant.status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300">
                            {grant.planName} · {grant.durationDays === 0 ? 'Lifetime Access' : `${grant.durationDays} days`}
                            {grant.addOnIds.length > 0
                              ? ` · +${grant.addOnIds.map((id) => PREMIUM_ADDONS[id]?.name || id).join(', ')}`
                              : ''}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {grant.note || 'Granted by admin'} · Granted {new Date(grant.grantedAt).toLocaleDateString()}
                            {grant.expiresAt ? ` · Expires ${new Date(grant.expiresAt).toLocaleDateString()}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {grant.status === 'active' ? (
                            <button
                              type="button"
                              onClick={() => onRevokeGrant(grant.id)}
                              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/70 text-rose-300 border border-slate-700 hover:border-rose-500/40 text-xs font-semibold flex items-center gap-1 transition whitespace-nowrap"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>Revoke</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onReactivateGrant(grant.id)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/35 text-xs font-semibold flex items-center gap-1 transition whitespace-nowrap"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Re-Grant</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Pending Queue */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <Hourglass className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Pending Payment Approval ({pendingList.length})</span>
                </h3>

                {pendingList.length === 0 ? (
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 text-center text-xs text-slate-400">
                    No payment requests are waiting for admin approval right now.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pendingList.map((req) => (
                      <div
                        key={req.id}
                        className="bg-slate-950 border border-indigo-500/40 rounded-xl p-4 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-white">{req.userName}</span>
                              <span className="text-[11px] font-mono text-slate-400">{req.userIdentifier}</span>
                            </div>
                            <p className="text-xs text-indigo-300 mt-0.5">
                              {req.planName}
                              {req.addOnIds && req.addOnIds.length > 0
                                ? ` + ${req.addOnIds.map((id) => PREMIUM_ADDONS[id]?.name || id).join(', ')}`
                                : ''}
                            </p>
                          </div>

                          <div className="sm:text-right">
                            <span className="text-base font-extrabold text-emerald-400 font-mono tabular-nums">
                              ${req.amountUsd.toFixed(2)}
                            </span>
                            <p className="text-[11px] text-slate-400 font-mono">
                              Ref: {req.paymentReference}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
                          <span>
                            Method:{' '}
                            {req.paymentMethod === 'telebirr'
                              ? 'Telebirr (Ethio Telecom)'
                              : req.paymentMethod === 'cbe_birr'
                              ? 'CBE Birr'
                              : req.paymentMethod === 'mpesa_ethiopia'
                              ? 'M-Pesa Ethiopia'
                              : req.paymentMethod === 'chapa'
                              ? 'Chapa / SantimPay / ArifPay'
                              : req.paymentMethod === 'paypal'
                              ? 'PayPal'
                              : req.paymentMethod === 'bank_transfer'
                              ? 'Ethiopian Bank Transfer'
                              : req.paymentMethod === 'card'
                              ? 'Visa / Mastercard'
                              : req.paymentMethod.replace('_', ' ')}
                            {req.cardLast4 ? ` (•••• ${req.cardLast4})` : ''}
                          </span>
                          <span className="font-mono tabular-nums">
                            {new Date(req.submittedAt).toLocaleString()}
                          </span>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <input
                            type="text"
                            value={declineNote}
                            onChange={(e) => setDeclineNote(e.target.value)}
                            placeholder="Optional admin note / decline reason"
                            className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={processingId === req.id}
                              onClick={() => handleDecline(req.id)}
                              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-rose-950 hover:text-rose-200 border border-slate-700 hover:border-rose-500/40 text-xs font-semibold text-slate-300 flex items-center gap-1.5 transition"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>Decline</span>
                            </button>
                            <button
                              type="button"
                              disabled={processingId === req.id}
                              onClick={() => handleApprove(req.id)}
                              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Approve Payment</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Review History */}
              {reviewedList.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Recent Decisions ({reviewedList.length})
                  </h3>
                  <div className="space-y-2">
                    {reviewedList.slice(0, 6).map((req) => (
                      <div
                        key={req.id}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {req.status === 'approved' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-white truncate">
                              {req.planName} · <span className="font-mono tabular-nums">${req.amountUsd.toFixed(2)}</span>
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">
                              Ref: {req.paymentReference} {req.adminNote ? `· ${req.adminNote}` : ''}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-bold uppercase shrink-0 ${
                            req.status === 'approved' ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
