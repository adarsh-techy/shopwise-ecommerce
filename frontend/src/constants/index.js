export const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];

export const NEXT_STATUS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

export const ORDER_STEPS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];

export const SORT_OPTIONS = [
  ['newest', 'Newest'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['discount_desc', 'Biggest discount'],
  ['name_asc', 'Name: A to Z'],
  ['name_desc', 'Name: Z to A'],
];

export const ROLES = ['admin', 'customer'];

export const LOW_STOCK_LIMIT = 5;
export const SHOP_PAGE_SIZE = 9;
export const ADMIN_PAGE_SIZE = 10;

export const PAYMENT_METHODS = [
  { value: 'cod', label: 'Cash on delivery', hint: 'Pay in cash when the order arrives' },
  { value: 'upi', label: 'UPI on delivery', hint: 'Pay by UPI to the delivery partner' },
  { value: 'card', label: 'Card on delivery', hint: 'Pay by card machine at your door' },
  { value: 'razorpay', label: 'Pay online', hint: 'UPI, cards, netbanking and wallets through Razorpay', online: true },
];

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

export const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
