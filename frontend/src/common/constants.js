export const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];

// the statuses an order can move to from each status (mirrors the API rules)
export const NEXT_STATUS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

// the happy path, used for the progress bar
export const ORDER_STEPS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];

export const SORT_OPTIONS = [
  ['newest', 'Newest'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['name_asc', 'Name: A to Z'],
  ['name_desc', 'Name: Z to A'],
];

export const LOW_STOCK_LIMIT = 5;
export const SHOP_PAGE_SIZE = 9;
export const ADMIN_PAGE_SIZE = 10;
