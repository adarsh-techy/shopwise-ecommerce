const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { bcryptRounds } = require('../config/env');

const ROLES = ['admin', 'customer'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'customer' },
    phone: { type: String, trim: true },
    address: { type: String, trim: true, default: '' },
    resetTokenHash: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
    isActive: { type: Boolean, default: true },
    mustChangePassword: { type: Boolean, default: false },
    passwordChangedAt: { type: Date },
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, isActive: 1, createdAt: -1 });
userSchema.index({ createdAt: -1 });
userSchema.index({ resetTokenHash: 1 }, { sparse: true });

userSchema.pre('save', async function () {
  if (this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, bcryptRounds);
    this.passwordChangedAt = new Date();
    if (!this.isNew) this.tokenVersion = (this.tokenVersion || 0) + 1;
  }
});

userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.resetTokenHash;
    delete ret.resetTokenExpires;
    delete ret.tokenVersion;
    delete ret.__v;
    return ret;
  },
});

const userCache = require('../utils/userCache');

userSchema.post('save', (doc) => userCache.drop(doc._id));
userSchema.post(['findOneAndUpdate', 'findOneAndDelete', 'updateOne', 'updateMany', 'deleteOne', 'deleteMany'], function () {
  const id = this.getFilter()._id;
  if (typeof id === 'string' || id?._bsontype === 'ObjectId') userCache.drop(id);
  else userCache.clear();
});

const User = mongoose.model('User', userSchema);
User.ROLES = ROLES;
module.exports = User;
