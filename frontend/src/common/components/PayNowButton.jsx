import { useState } from 'react';
import { FiCreditCard } from 'react-icons/fi';
import { useAppSelector } from '../../app/hooks';
import { selectUser } from '../../features/auth/authSlice';
import { PaymentNotCompleted, retryPayment } from '../payments/razorpay';
import { money } from '../utils/format';
import { useToast } from './Toast.jsx';
import { cn } from '../utils/cn';

export const needsPayment = (order) =>
  order?.paymentMethod === 'razorpay' && order.status === 'pending' && ['pending', 'failed'].includes(order.payment?.status);

export function PaymentStatus({ order }) {
  if (order?.paymentMethod !== 'razorpay') return null;
  const s = order.payment?.status;
  const tone = { paid: 'bg-green-50 text-green-700', refunded: 'bg-slate-100 text-slate-600', failed: 'bg-red-50 text-red-700' }[s] || 'bg-amber-50 text-amber-800';
  const label = { paid: 'Paid online', refunded: 'Refunded', failed: 'Payment failed' }[s] || (order.status === 'cancelled' ? 'Not paid' : 'Awaiting payment');
  return <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', tone)}>{label}</span>;
}

export default function PayNowButton({ order, onPaid, className = '' }) {
  const user = useAppSelector(selectUser);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (!needsPayment(order)) return null;

  async function pay() {
    setBusy(true);
    try {
      const paid = await retryPayment(order, user);
      toast.success('Payment received. Thank you!');
      onPaid?.(paid);
    } catch (e) {
      if (e instanceof PaymentNotCompleted) toast.warning(e.message);
      else toast.error(e);
    } finally {
      setBusy(false);
    }
  }

  const expires = order.payment?.expiresAt ? new Date(order.payment.expiresAt) : null;
  return (
    <div className={cn('rounded-card border border-amber-200 bg-amber-50 p-4', className)}>
      <p className="m-0 text-sm font-semibold text-amber-900">This order is waiting for payment</p>
      <p className="mt-1 mb-3 text-[13px] text-amber-800">
        {expires ? `Pay before ${expires.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}, or the order is cancelled and the items go back on sale.` : 'Pay to confirm the order.'}
      </p>
      <button type="button" className="btn btn-primary" onClick={pay} disabled={busy}>
        <FiCreditCard size={16} /> {busy ? 'Opening Razorpay…' : `Pay ${money(order.totalAmount)} now`}
      </button>
    </div>
  );
}
