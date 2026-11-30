// pure unit tests, no database needed
const { TRANSITIONS } = require('../src/services/orderService');
const { getPaging, pageMeta } = require('../src/utils/pagination');
const { errorHandler } = require('../src/middleware/error');
const AppError = require('../src/utils/AppError');
const validate = require('../src/middleware/validate');
const { auth } = require('../src/validators/schemas');

describe('order status rules', () => {
  test('delivered and cancelled are final', () => {
    expect(TRANSITIONS.delivered).toEqual([]);
    expect(TRANSITIONS.cancelled).toEqual([]);
  });

  test('every status can only move forward or cancel', () => {
    expect(TRANSITIONS.pending).toContain('confirmed');
    expect(TRANSITIONS.pending).not.toContain('shipped');
    expect(TRANSITIONS.shipped).toContain('delivered');
  });
});

describe('pagination helpers', () => {
  test('defaults and limits', () => {
    expect(getPaging({})).toEqual({ page: 1, limit: 10, skip: 0 });
    expect(getPaging({ page: '3', limit: '20' })).toEqual({ page: 3, limit: 20, skip: 40 });
    expect(getPaging({ page: '-4', limit: '5000' }).limit).toBe(100);
  });

  test('meta', () => {
    expect(pageMeta(25, 2, 10)).toEqual({ total: 25, page: 2, limit: 10, pages: 3 });
  });
});

describe('error handler', () => {
  const run = (err) => {
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    jest.spyOn(console, 'error').mockImplementation(() => {});
    errorHandler(err, {}, res, () => {});
    return res;
  };

  test('uses the status of an AppError', () => {
    const res = run(new AppError('nope', 403));
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json.mock.calls[0][0]).toMatchObject({ success: false, message: 'nope' });
  });

  test('duplicate key becomes 409', () => {
    const res = run(Object.assign(new Error('dup'), { code: 11000, keyPattern: { email: 1 } }));
    expect(res.status).toHaveBeenCalledWith(409);
  });

  test('unknown errors become 500', () => {
    expect(run(new Error('boom')).status).toHaveBeenCalledWith(500);
  });
});

describe('validate middleware', () => {
  test('passes cleaned data on and rejects bad data', () => {
    const next = jest.fn();
    const req = { body: { email: 'a@b.com', password: 'Password1', name: 'Asha', role: 'admin' } };
    validate(auth.register)(req, {}, next);
    expect(next).toHaveBeenCalledWith();
    expect(req.body.role).toBeUndefined(); // unknown keys are stripped

    const bad = jest.fn();
    validate(auth.register)({ body: { email: 'x' } }, {}, bad);
    expect(bad.mock.calls[0][0].statusCode).toBe(400);
  });
});
