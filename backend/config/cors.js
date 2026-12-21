export const buildAllowedOrigins = () => {
  const configuredOrigins = (process.env.FRONTEND_URL || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const isProd = process.env.NODE_ENV === 'production';
  const devOrigins = isProd
    ? []
    : ['http://localhost:5173', 'http://localhost:5174', 'http://127.0.0.1:5173'];

  return new Set([...devOrigins, ...configuredOrigins]);
};
