import jwt from 'jsonwebtoken';

const generateToken = (id, role, extraData = {}) => {
  return jwt.sign(
    { id, role, ...extraData },
    process.env.JWT_SECRET || 'fallback_secret',
    { expiresIn: '7d' }
  );
};

export default generateToken;
