require('./config'); // loads .env
const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET;
if (!SECRET || SECRET.length < 32) {
  throw new Error('Set JWT_SECRET in .env to a random text of at least 32 characters (see README.md).');
}

// role is "customer" (id = phone number) or "shop" (id = license number).
function createToken(role, id) {
  return jwt.sign({ role }, SECRET, {
    subject: id,
    algorithm: 'HS256',
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });
}

// Only lets a request through with a valid token of one of these roles.
// Routes must take the identity from req.user, never from the request body.
function requireRole(...roles) {
  return (req, res, next) => {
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
    req.user = { role: claims.role, id: claims.sub };
    next();
  };
}

module.exports = {
  createToken,
  requireCustomer: requireRole('customer'),
  requireShop: requireRole('shop'),
  requireLogin: requireRole('customer', 'shop'),
};
