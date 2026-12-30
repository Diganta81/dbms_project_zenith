require('./config'); // loads .env
const jwt = require('jsonwebtoken');
const db = require('./database');

const SECRET = process.env.JWT_SECRET;
if (!SECRET || SECRET.length < 32) {
  throw new Error('Set JWT_SECRET in .env to a random text of at least 32 characters (see README.md).');
}

// role is "customer" (id = phone number), "shop" (id = license number) or
// "admin" (id = username).
function createToken(role, id) {
  return jwt.sign({ role }, SECRET, {
    subject: id,
    algorithm: 'HS256',
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });
}

// A token stays valid for a while, so look up whether a customer was suspended
// or an admin was removed after it was created.
const ACTIVE = {
  customer: 'SELECT 1 FROM customer WHERE phone_number=$1 AND suspended_at IS NULL',
  admin: 'SELECT 1 FROM admin WHERE username=$1',
};

// Only lets a request through with a valid token of one of these roles.
// Routes must take the identity from req.user, never from the request body.
function requireRole(...roles) {
  return async (req, res, next) => {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    let claims;
    try {
      if (scheme !== 'Bearer') throw new Error('No token');
      claims = jwt.verify(token, SECRET, { algorithms: ['HS256'] });
    } catch (error) {
      return res.status(401).send('Please log in again.');
    }
    if (!roles.includes(claims.role)) {
      return res.status(403).send('This account cannot do that.');
    }
    try {
      const query = ACTIVE[claims.role];
      if (query && !(await db.oneOrNone(query, [claims.sub]))) {
        return res.status(401).send('This account is not active.');
      }
    } catch (error) {
      console.error('Error checking the account', error);
      return res.status(500).send('Error checking the account.');
    }
    req.user = { role: claims.role, id: claims.sub };
    next();
  };
}

module.exports = {
  createToken,
  requireCustomer: requireRole('customer'),
  requireShop: requireRole('shop'),
  requireAdmin: requireRole('admin'),
  requireLogin: requireRole('customer', 'shop', 'admin'),
};
