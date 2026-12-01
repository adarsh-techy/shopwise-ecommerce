const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, trim: true, default: '' },
    price: { type: Number, required: true, min: 0 },
    salePrice: {
      type: Number,
      min: 0,
      validate: {
        validator(v) {
          return v == null || v <= this.price;
        },
        message: 'salePrice cannot be higher than price',
      },
    },
    image: { type: String, trim: true, default: '' },
    images: {
      type: [{ type: String, trim: true }],
      default: [],
      validate: { validator: (v) => v.length <= 10, message: 'A product can have at most 10 images' },
    },
    stock: { type: Number, required: true, min: 0, default: 0 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

productSchema.index({ status: 1, category: 1, createdAt: -1 });
productSchema.index({ status: 1, createdAt: -1 });

productSchema.pre('validate', function () {
  if (this.isModified('images')) this.image = this.images[0] || '';
  else if (this.isModified('image')) this.images = this.image ? [this.image, ...this.images.filter((u) => u !== this.image)].slice(0, 10) : [];
});

productSchema.virtual('effectivePrice').get(function () {
  return this.salePrice != null ? this.salePrice : this.price;
});

productSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => {
    delete ret.__v;
    delete ret.id;
    return ret;
  },
});

const categoryCache = require('../utils/categoryCache');

const forgetTrees = () => categoryCache.clearTrees();
productSchema.post('save', forgetTrees);
productSchema.post('deleteOne', { document: true, query: true }, forgetTrees);
productSchema.post(['findOneAndUpdate', 'findOneAndDelete', 'updateOne', 'updateMany', 'deleteMany', 'bulkWrite', 'insertMany'], forgetTrees);

module.exports = mongoose.model('Product', productSchema);
