import React, { useState, useEffect } from 'react';
import {
  X,
  CreditCard,
  Smartphone,
  Building2,
  ShieldCheck,
  Hourglass,
  CheckCircle2,
  ArrowLeft,
  Lock,
  Sparkles,
  Check,
  Wallet,
  Globe,
  Zap,
} from 'lucide-react';
import {
  BillingPlanId,
  PaymentApprovalRequest,
  PaymentMethodType,
  PremiumAddOnId,
  SubscriptionStatus,
} from '../types';
import { BILLING_PLANS, PREMIUM_ADDONS, calculatePlanTotalUsd } from '../utils/paymentGateway';

interface PaymentCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPlanId: BillingPlanId;
  initialAddOns?: PremiumAddOnId[];
  status: SubscriptionStatus;
  pendingRequest: PaymentApprovalRequest | null;
  isSubmitting: boolean;
  userName?: string;
  userIdentifier?: string;
  onBackToPlans: () => void;
  onSubmitPayment: (input: {
    planId: BillingPlanId;
    addOnIds?: PremiumAddOnId[];
    paymentMethod: PaymentMethodType;
    paymentReference: string;
    cardLast4?: string;
  }) => Promise<PaymentApprovalRequest>;
  onOpenAdminQueue: () => void;
}

export const PaymentCheckoutModal: React.FC<PaymentCheckoutModalProps> = ({
  isOpen,
  onClose,
  initialPlanId,
  initialAddOns = [],
  status,
  pendingRequest,
  isSubmitting,
  userName,
  userIdentifier,
  onBackToPlans,
  onSubmitPayment,
  onOpenAdminQueue,
}) => {
  const [planId, setPlanId] = useState<BillingPlanId>(initialPlanId);
  const [addOnIds, setAddOnIds] = useState<PremiumAddOnId[]>(initialAddOns);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('telebirr');

  // Card fields
  const [cardholderName, setCardholderName] = useState(userName || 'Getachew Wodajo');
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardCvc, setCardCvc] = useState('424');

  // PayPal fields
  const [paypalEmail, setPaypalEmail] = useState(
    userIdentifier?.includes('@') ? userIdentifier : 'gwodajo6@gmail.com'
  );

  // Ethiopia mobile & aggregator fields
  const [mobilePhone, setMobilePhone] = useState('+251 91 123 4567');
  const [ethiopiaAggregator, setEthiopiaAggregator] = useState<'Chapa' | 'SantimPay' | 'ArifPay'>('Chapa');
  const [aggregatorChannel, setAggregatorChannel] = useState('Telebirr / CBE / AwashBirr');
  const [ethiopianBank, setEthiopianBank] = useState('Commercial Bank of Ethiopia (CBE)');
  const [manualReference, setManualReference] = useState('');
  const [submittedRequest, setSubmittedRequest] = useState<PaymentApprovalRequest | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setPlanId(initialPlanId);
  }, [initialPlanId]);

  useEffect(() => {
    setAddOnIds(initialAddOns);
  }, [initialAddOns]);

  useEffect(() => {
    if (isOpen) {
      setFormError(null);
      if (status === 'pending_approval' && pendingRequest) {
        setSubmittedRequest(pendingRequest);
      } else if (status !== 'pending_approval') {
        setSubmittedRequest(null);
      }
    }
  }, [isOpen, status, pendingRequest]);

  if (!isOpen) return null;

  const activePlan = BILLING_PLANS[planId];
  const totalAmountUsd = calculatePlanTotalUsd(planId, addOnIds);
  const estimatedEtb = Math.round(totalAmountUsd * 126);
  const showingPendingScreen = status === 'pending_approval' && (submittedRequest || pendingRequest);
  const displayReq = submittedRequest || pendingRequest;

  const toggleAddOn = (id: PremiumAddOnId) => {
    setAddOnIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (paymentMethod === 'card') {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 12) {
        setFormError('Please enter a valid 16-digit card number.');
        return;
      }
      if (!cardExpiry.trim() || !cardCvc.trim()) {
        setFormError('Please enter card expiry date and security code.');
        return;
      }
      const req = await onSubmitPayment({
        planId,
        addOnIds,
        paymentMethod: 'card',
        paymentReference: `CARD-${digits.slice(-4)}-${Math.floor(1000 + Math.random() * 9000)}`,
        cardLast4: digits.slice(-4),
      });
      setSubmittedRequest(req);
      return;
    }

    if (paymentMethod === 'paypal') {
      if (!paypalEmail.trim() || !paypalEmail.includes('@')) {
        setFormError('Please enter a valid PayPal email address.');
        return;
      }
      const refCode =
        manualReference.trim() || `PAYPAL-${Math.floor(10000000 + Math.random() * 89999999)}`;
      const req = await onSubmitPayment({
        planId,
        addOnIds,
        paymentMethod: 'paypal',
        paymentReference: refCode,
      });
      setSubmittedRequest(req);
      return;
    }

    if (
      paymentMethod === 'telebirr' ||
      paymentMethod === 'cbe_birr' ||
      paymentMethod === 'mpesa_ethiopia' ||
      paymentMethod === 'mobile_money'
    ) {
      if (!mobilePhone.trim()) {
        setFormError('Please enter your Ethiopian mobile wallet phone number (+251...).');
        return;
      }
      const prefix =
        paymentMethod === 'telebirr'
          ? 'TELEBIRR'
          : paymentMethod === 'cbe_birr'
          ? 'CBEBIRR'
          : paymentMethod === 'mpesa_ethiopia'
          ? 'MPESA-ET'
          : 'MOBILE';
      const refCode =
        manualReference.trim() || `${prefix}-${Math.floor(100000 + Math.random() * 900000)}`;
      const req = await onSubmitPayment({
        planId,
        addOnIds,
        paymentMethod,
        paymentReference: refCode,
      });
      setSubmittedRequest(req);
      return;
    }

    if (paymentMethod === 'chapa') {
      const refCode =
        manualReference.trim() ||
        `${ethiopiaAggregator.toUpperCase()}-${Math.floor(100000 + Math.random() * 900000)}`;
      const req = await onSubmitPayment({
        planId,
        addOnIds,
        paymentMethod: 'chapa',
        paymentReference: refCode,
      });
      setSubmittedRequest(req);
      return;
    }

    const bankCode = ethiopianBank.split(' ')[0].toUpperCase();
    const bankRef =
      manualReference.trim() || `${bankCode}-FT${Math.floor(10000000 + Math.random() * 89999999)}`;
    const req = await onSubmitPayment({
      planId,
      addOnIds,
      paymentMethod: 'bank_transfer',
      paymentReference: bankRef,
    });
    setSubmittedRequest(req);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="relative px-11 py-4 border-b border-slate-800 flex flex-col items-center justify-center text-center gap-1.5 bg-slate-950/60">
          {!showingPendingScreen && (
            <button
              type="button"
              onClick={onBackToPlans}
              className="absolute left-3 top-3 p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              title="Back to plan selection"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <h2 className="font-display text-base font-bold text-white">
              {showingPendingScreen ? 'Payment Submitted — Waiting for Admin Approval' : 'Complete Premium Checkout'}
            </h2>
            <p className="text-[11px] text-slate-400">
              {showingPendingScreen
                ? 'Admin verification required before activating Premium access'
                : 'PayPal, Telebirr, CBE Birr, M-Pesa Ethiopia, Chapa, Local Banks & Cards'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            aria-label="Close checkout"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {showingPendingScreen && displayReq ? (
            <div className="space-y-5">
              <div className="bg-indigo-950/50 border border-indigo-500/40 rounded-2xl p-5 text-center space-y-3">
                <div className="w-12 h-12 rounded-xl bg-indigo-500/20 border border-indigo-400/40 text-indigo-300 flex items-center justify-center mx-auto">
                  <Hourglass className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                    Status: Pending Admin Approval
                  </span>
                  <h3 className="text-lg font-bold text-white">
                    Your Payment Was Received
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed max-w-md mx-auto">
                    Your subscription request has been logged and is waiting for administrator approval. As soon as an admin approves your payment, all Kids Guardian features unlock automatically.
                  </p>
                </div>
              </div>

              {/* Submitted Receipt Summary */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <span className="text-slate-400">Plan Selected</span>
                  <span className="font-semibold text-white">{displayReq.planName}</span>
                </div>
                {displayReq.addOnIds && displayReq.addOnIds.length > 0 && (
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <span className="text-slate-400">Add-Ons</span>
                    <span className="text-indigo-300 text-right">
                      {displayReq.addOnIds.map((id) => PREMIUM_ADDONS[id]?.name || id).join(', ')}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <span className="text-slate-400">Amount Submitted</span>
                  <span className="font-bold text-emerald-400 font-mono tabular-nums">
                    ${displayReq.amountUsd.toFixed(2)} USD
                  </span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <span className="text-slate-400">Payment Method</span>
                  <span className="text-slate-200">
                    {displayReq.paymentMethod === 'paypal'
                      ? 'PayPal'
                      : displayReq.paymentMethod === 'telebirr'
                      ? 'Telebirr (Ethio Telecom)'
                      : displayReq.paymentMethod === 'cbe_birr'
                      ? 'CBE Birr'
                      : displayReq.paymentMethod === 'mpesa_ethiopia'
                      ? 'M-Pesa Ethiopia'
                      : displayReq.paymentMethod === 'chapa'
                      ? 'Chapa / SantimPay / ArifPay'
                      : displayReq.paymentMethod === 'bank_transfer'
                      ? 'Ethiopian Bank Transfer'
                      : displayReq.paymentMethod === 'card'
                      ? 'Visa / Mastercard'
                      : displayReq.paymentMethod.replace('_', ' ')}
                    {displayReq.cardLast4 ? ` (•••• ${displayReq.cardLast4})` : ''}
                  </span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <span className="text-slate-400">Transaction Reference</span>
                  <span className="font-mono text-indigo-300 font-semibold">
                    {displayReq.paymentReference}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Submitted At</span>
                  <span className="font-mono text-slate-400 text-[11px] tabular-nums">
                    {new Date(displayReq.submittedAt).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAdminQueue();
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Open Admin Console</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
                >
                  Return to Dashboard
                </button>
              </div>
            </div>
          ) : status === 'premium' ? (
            <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-2xl p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center mx-auto">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white">Welcome to Kids Guardian Premium</h3>
              <p className="text-xs text-slate-300">
                Your plan has been activated by an administrator, all Premium safety features are unlocked, and your subscription is covered by our 30-day money-back guarantee.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition"
              >
                Continue to Dashboard
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Plan & Add-On Selector Summary */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] text-slate-400 block">Selected Plan</span>
                    <select
                      value={planId}
                      onChange={(e) => setPlanId(e.target.value as BillingPlanId)}
                      className="mt-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white outline-none focus:border-indigo-500"
                    >
                      {(['ad_supported', 'annual', 'monthly'] as BillingPlanId[]).map((id) => (
                        <option key={id} value={id}>
                          {BILLING_PLANS[id].name} (${BILLING_PLANS[id].priceUsd.toFixed(2)}{BILLING_PLANS[id].intervalLabel})
                        </option>
                      ))}
                    </select>
                    <span className="text-[11px] text-slate-400 block mt-1">
                      Account: {userIdentifier || 'gwodajo6@gmail.com'}
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-extrabold text-white font-mono tabular-nums">
                      ${totalAmountUsd.toFixed(2)}
                      <span className="text-xs font-normal text-slate-400">{activePlan.intervalLabel}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {activePlan.includesAds ? 'Ads Only · Core Tier' : 'Ad-Free Included'}
                    </span>
                  </div>
                </div>

                {/* Add-on chips */}
                <div className="pt-2.5 border-t border-slate-800/80">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                    Power Add-Ons
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(PREMIUM_ADDONS) as PremiumAddOnId[]).map((id) => {
                      const active = addOnIds.includes(id);
                      const opt = PREMIUM_ADDONS[id];
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleAddOn(id)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1 transition ${
                            active
                              ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-200'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {active && <Check className="w-3 h-3 text-indigo-300" />}
                          <span>{opt.name} (+${opt.priceUsd.toFixed(2)})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Payment Method Tabs — Ethiopia & PayPal + Card */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-slate-300">
                    Choose Payment System (Ethiopia &amp; Global)
                  </label>
                  <span className="text-[11px] font-mono tabular-nums text-emerald-300">
                    ≈ {estimatedEtb.toLocaleString()} ETB
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'telebirr' as const, label: 'Telebirr', sub: 'Ethio Telecom', icon: Smartphone },
                    { id: 'cbe_birr' as const, label: 'CBE Birr', sub: 'CBE Mobile', icon: Wallet },
                    { id: 'mpesa_ethiopia' as const, label: 'M-Pesa ET', sub: 'Safaricom ET', icon: Smartphone },
                    { id: 'chapa' as const, label: 'Chapa / Santim', sub: 'Local Gateway', icon: Zap },
                    { id: 'bank_transfer' as const, label: 'ET Banks', sub: 'CBE/Awash/BOA', icon: Building2 },
                    { id: 'paypal' as const, label: 'PayPal', sub: 'Global USD', icon: Globe },
                    { id: 'card' as const, label: 'Visa / MC', sub: 'Debit / Credit', icon: CreditCard },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex items-center gap-2 ${
                          active
                            ? 'bg-indigo-600/20 border-indigo-500 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-indigo-300' : 'text-slate-400'}`} />
                        <div className="min-w-0">
                          <span className="text-[11px] font-bold block truncate">{m.label}</span>
                          <span className="text-[9px] text-slate-400 block truncate">{m.sub}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* PayPal Inputs */}
              {paymentMethod === 'paypal' && (
                <div className="space-y-3">
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-300 space-y-1">
                    <p className="font-semibold text-white">PayPal International USD Checkout</p>
                    <p className="text-slate-400">
                      Pay <strong className="text-white">${totalAmountUsd.toFixed(2)} USD</strong> via your PayPal balance, linked Visa/Mastercard, or PayPal.Me.
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">PayPal Account Email</label>
                    <input
                      type="email"
                      value={paypalEmail}
                      onChange={(e) => setPaypalEmail(e.target.value)}
                      placeholder="your-email@example.com"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:ring-2 focus:ring-indigo-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      PayPal Transaction ID (Optional)
                    </label>
                    <input
                      type="text"
                      value={manualReference}
                      onChange={(e) => setManualReference(e.target.value)}
                      placeholder="Auto-generated if left blank"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              )}

              {/* Ethiopian Mobile Wallets: Telebirr / CBE Birr / M-Pesa Ethiopia */}
              {(paymentMethod === 'telebirr' ||
                paymentMethod === 'cbe_birr' ||
                paymentMethod === 'mpesa_ethiopia' ||
                paymentMethod === 'mobile_money') && (
                <div className="space-y-3">
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-300 space-y-1">
                    <p className="font-semibold text-white">
                      {paymentMethod === 'telebirr'
                        ? 'Telebirr SuperApp / *127# Payment'
                        : paymentMethod === 'cbe_birr'
                        ? 'CBE Birr Mobile Wallet / *847#'
                        : 'Safaricom M-Pesa Ethiopia / *733#'}
                    </p>
                    <p className="text-slate-400 font-mono text-[11px]">
                      Payable amount: ${totalAmountUsd.toFixed(2)} USD (≈ {estimatedEtb.toLocaleString()} ETB)
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Ethiopian Mobile Number (+251)
                    </label>
                    <input
                      type="tel"
                      value={mobilePhone}
                      onChange={(e) => setMobilePhone(e.target.value)}
                      placeholder={paymentMethod === 'mpesa_ethiopia' ? '+251 7X XXX XXXX' : '+251 9X XXX XXXX'}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono outline-none focus:ring-2 focus:ring-indigo-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      SMS Receipt / Transaction Reference (Optional)
                    </label>
                    <input
                      type="text"
                      value={manualReference}
                      onChange={(e) => setManualReference(e.target.value)}
                      placeholder="Auto-generated if left blank"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              )}

              {/* Chapa / SantimPay / ArifPay Aggregator */}
              {paymentMethod === 'chapa' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Ethiopian Gateway</label>
                      <select
                        value={ethiopiaAggregator}
                        onChange={(e) => setEthiopiaAggregator(e.target.value as 'Chapa' | 'SantimPay' | 'ArifPay')}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="Chapa">Chapa Checkout</option>
                        <option value="SantimPay">SantimPay Gateway</option>
                        <option value="ArifPay">ArifPay QR / Wallet</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Connected Wallet / Bank</label>
                      <select
                        value={aggregatorChannel}
                        onChange={(e) => setAggregatorChannel(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="Telebirr / CBE">Telebirr / CBE Birr</option>
                        <option value="AwashBirr Pro">AwashBirr Pro</option>
                        <option value="Dashen Amole">Dashen Bank Amole</option>
                        <option value="BOA Apollo">Bank of Abyssinia Apollo</option>
                        <option value="COOPay-Ebirr">COOPay-Ebirr (Oromia)</option>
                        <option value="EthSwitch Card">EthSwitch Local Debit Card</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Gateway Reference Code (Optional)
                    </label>
                    <input
                      type="text"
                      value={manualReference}
                      onChange={(e) => setManualReference(e.target.value)}
                      placeholder="e.g. CHAPA-TX-894120 (auto-generated if blank)"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              )}

              {/* Ethiopian Bank Transfer */}
              {paymentMethod === 'bank_transfer' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Select Ethiopian Bank
                    </label>
                    <select
                      value={ethiopianBank}
                      onChange={(e) => setEthiopianBank(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="Commercial Bank of Ethiopia (CBE)">Commercial Bank of Ethiopia (CBE)</option>
                      <option value="Awash Bank (AwashBirr)">Awash Bank (AwashBirr)</option>
                      <option value="Dashen Bank (Amole)">Dashen Bank (Amole)</option>
                      <option value="Bank of Abyssinia (Apollo)">Bank of Abyssinia (Apollo)</option>
                      <option value="Cooperative Bank of Oromia (COOPay)">Cooperative Bank of Oromia (COOPay)</option>
                      <option value="Nib International Bank">Nib International Bank</option>
                      <option value="Wegagen Bank">Wegagen Bank</option>
                      <option value="Hibret Bank">Hibret Bank</option>
                      <option value="Zemen Bank">Zemen Bank</option>
                      <option value="Berhan / Oromia / Bunna Bank">Berhan / Oromia / Bunna Bank</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Bank Transfer FT / Reference Number
                    </label>
                    <input
                      type="text"
                      value={manualReference}
                      onChange={(e) => setManualReference(e.target.value)}
                      placeholder="e.g. FT2611904821 (auto-generated if blank)"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              )}

              {/* Card Inputs */}
              {paymentMethod === 'card' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Cardholder Name</label>
                    <input
                      type="text"
                      value={cardholderName}
                      onChange={(e) => setCardholderName(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:ring-2 focus:ring-indigo-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Card Number</label>
                    <input
                      type="text"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      placeholder="4242 4242 4242 4242"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono outline-none focus:ring-2 focus:ring-indigo-500"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Expiry (MM/YY)</label>
                      <input
                        type="text"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono outline-none focus:ring-2 focus:ring-indigo-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">CVC</label>
                      <input
                        type="text"
                        maxLength={4}
                        value={cardCvc}
                        onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, ''))}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono outline-none focus:ring-2 focus:ring-indigo-500"
                        required
                      />
                    </div>
                  </div>
                </div>
              )}

              {formError && (
                <p className="text-xs text-rose-300 bg-rose-950/60 border border-rose-500/40 rounded-lg px-3 py-2">
                  {formError}
                </p>
              )}

              <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-[11px] text-emerald-200">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  <strong>30-Day Money-Back Guarantee:</strong> Request a full refund anytime within 30 days.
                </span>
              </div>

              <div className="bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-[11px] text-slate-400">
                <Lock className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span>
                  Submitting payment creates a verification request. Admin approval unlocks your account.
                </span>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? 'Submitting Payment...'
                    : `Submit $${totalAmountUsd.toFixed(2)} Payment for Admin Approval`}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
