const mongoose = require('mongoose');

const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];

const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    sku: { type: String, required: true },
    image: { type: String, default: '' },
    unitPrice: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: { type: [orderItemSchema], validate: (v) => v.length > 0 },
    totalAmount: { type: Number, required: true },
    status: { type: String, enum: ORDER_STATUSES, default: 'pending' },
    shippingAddress: { type: String, trim: true },
    shipping: {
      type: new mongoose.Schema(
        {
          phone: { type: String, trim: true },
          address: { type: String, trim: true },
          district: { type: String, trim: true },
          state: { type: String, trim: true },
          pincode: { type: String, trim: true },
        },
        { _id: false }
      ),
      default: undefined,
    },
    paymentMethod: { type: String, enum: ['cod', 'upi', 'card', 'razorpay'], default: 'cod' },
    payment: {
      status: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'] },
      razorpayOrderId: { type: String },
      razorpayPaymentId: { type: String },
      paidAt: { type: Date },
      expiresAt: { type: Date },
      refundId: { type: String },
      error: { type: String },
    },
    statusHistory: [
      {
        status: String,
        by: { type: String, enum: ['customer', 'admin', 'system'] },
        changedAt: { type: Date, default: Date.now },
        _id: false,
      },
    ],
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ 'payment.razorpayOrderId': 1 }, { sparse: true });
orderSchema.index({ 'payment.status': 1, 'payment.expiresAt': 1 }, { sparse: true });

orderSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Order = mongoose.model('Order', orderSchema);
Order.STATUSES = ORDER_STATUSES;
module.exports = Order;
