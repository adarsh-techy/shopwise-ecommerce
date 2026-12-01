const request = require('supertest');

const loadApp = (env) => {
  const saved = { ...process.env };
  Object.assign(process.env, env);
  let app;
  jest.isolateModules(() => {
    app = require('../src/app');
  });
  process.env = saved;
  return app;
};

describe('password reset availability', () => {
  test('with no email service and no test flag, reset is switched off and says so', async () => {
    const app = loadApp({ EXPOSE_RESET_TOKEN: 'false', RESEND_API_KEY: '' });
    const config = await request(app).get('/api/config');
    expect(config.body.data.passwordReset).toBe(false);
    const res = await request(app).post('/api/auth/forgot-password').send({ email: 'a@test.com' });
    expect(res.status).toBe(503);
    expect(res.body.message).toMatch(/not available/);
  });

  test('config reports reset as available when the test flag is on', async () => {
    const app = loadApp({ EXPOSE_RESET_TOKEN: 'true' });
    const config = await request(app).get('/api/config');
    expect(config.body.data.passwordReset).toBe(true);
  });

  test('an API key without MAIL_FROM or APP_URL is refused at start-up', () => {
    expect(() => loadApp({ RESEND_API_KEY: 're_test', MAIL_FROM: '', APP_URL: '' })).toThrow(/MAIL_FROM and APP_URL/);
  });
});

describe('reset email', () => {
  test('sends one email with a link to the app, built from APP_URL', async () => {
    const calls = [];
    const realFetch = global.fetch;
    global.fetch = async (url, opts) => {
      calls.push({ url, body: JSON.parse(opts.body), auth: opts.headers.Authorization });
      return { ok: true, text: async () => '' };
    };
    try {
      let mailService;
      const saved = { ...process.env };
      Object.assign(process.env, { RESEND_API_KEY: 're_test', MAIL_FROM: 'Shop <no-reply@shop.test>', APP_URL: 'https://shop.test/' });
      jest.isolateModules(() => {
        mailService = require('../src/services/mailService');
      });
      process.env = saved;

      expect(mailService.isEnabled()).toBe(true);
      await mailService.sendPasswordReset({ to: 'a@test.com', name: '<Asha>', token: 'abc123' });
      expect(calls).toHaveLength(1);
      expect(calls[0].url).toBe('https://api.resend.com/emails');
      expect(calls[0].auth).toBe('Bearer re_test');
      expect(calls[0].body).toMatchObject({ to: 'a@test.com', from: 'Shop <no-reply@shop.test>' });
      expect(calls[0].body.text).toContain('https://shop.test/reset-password?token=abc123');
      expect(calls[0].body.html).toContain('&lt;Asha&gt;');
    } finally {
      global.fetch = realFetch;
    }
  });
});
