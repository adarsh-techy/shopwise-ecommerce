const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['order_placed', 'order_cancelled'], required: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, trim: true, default: '' },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    readBy: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], default: [] },
  },
  { timestamps: true }
);

notificationSchema.index({ createdAt: -1 });
notificationSchema.index({ readBy: 1, createdAt: -1 });

notificationSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    delete ret.readBy;
    return ret;
  },
});

module.exports = mongoose.model('Notification', notificationSchema);
