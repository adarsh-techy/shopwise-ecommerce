const Product = require('../models/Product');

const firstImage = (p) => ({ $ifNull: [{ $first: { $ifNull: [p + '.images', []] } }, { $ifNull: [p + '.image', ''] }] });
const withItemImages = [
  { $lookup: { from: Product.collection.name, localField: 'items.product', foreignField: '_id', pipeline: [{ $project: { image: 1, images: 1 } }], as: 'itemProducts' } },
  {
    $addFields: {
      items: {
        $map: {
          input: '$items',
          as: 'it',
          in: {
            $mergeObjects: [
              '$$it',
              {
                image: {
                  $cond: [
                    { $gt: [{ $strLenCP: { $ifNull: ['$$it.image', ''] } }, 0] },
                    '$$it.image',
                    { $let: { vars: { p: { $first: { $filter: { input: '$itemProducts', cond: { $eq: ['$$this._id', '$$it.product'] } } } } }, in: firstImage('$$p') } },
                  ],
                },
              },
            ],
          },
        },
      },
    },
  },
  { $project: { itemProducts: 0 } },
];

const withProductImage = (current = '$image') => [
  { $lookup: { from: Product.collection.name, localField: '_id', foreignField: '_id', pipeline: [{ $project: { image: 1, images: 1 } }], as: 'product' } },
  { $set: { image: { $cond: [{ $gt: [{ $strLenCP: { $ifNull: [current, ''] } }, 0] }, current, { $let: { vars: { p: { $first: '$product' } }, in: firstImage('$$p') } }] } } },
  { $unset: 'product' },
];

module.exports = { firstImage, withItemImages, withProductImage };
