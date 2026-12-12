import jwt from 'jsonwebtoken';

export const getJwtSecret = () => {
  if (process.env.JWT_SECRET) {
    return process.env.JWT_SECRET;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production');
  }
  return 'dev_only_local_secret_change_me';
};

const generateToken = (id, role, extraData = {}) => {
  return jwt.sign(
    { id, role, ...extraData },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
};

export default generateToken;
