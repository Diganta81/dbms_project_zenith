const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

// At most 10 wrong passwords per account and address in 15 minutes.
// account is the field in the body that names the account.
const loginLimit = (account) => rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)} ${req.body?.[account]}`,
  message: 'Too many wrong passwords. Try again in 15 minutes.',
});

module.exports = { loginLimit };
