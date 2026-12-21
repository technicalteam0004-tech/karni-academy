import mongoose from 'mongoose';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Recursively strips MongoDB operators ($-prefixed keys), dot-notation keys,
 * and prototype-pollution keys from objects/arrays.
 */
export const sanitizeValue = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item));
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const clean = Object.create(null);
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_KEYS.has(key) || key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = sanitizeValue(value[key]);
    }
    return clean;
  }
  return value;
};

const replaceObjectPropsInPlace = (target, cleanObj) => {
  if (!target || typeof target !== 'object') return;
  for (const key of Object.keys(target)) {
    delete target[key];
  }
  for (const key of Object.keys(cleanObj)) {
    target[key] = cleanObj[key];
  }
};

export const mongoSanitizeMiddleware = (req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    replaceObjectPropsInPlace(req.query, sanitizeValue(req.query));
  }
  if (req.params && typeof req.params === 'object') {
    replaceObjectPropsInPlace(req.params, sanitizeValue(req.params));
  }
  next();
};

export const validateObjectIdParam = (...paramNames) => (req, res, next) => {
  const names = paramNames.length > 0 ? paramNames : ['id'];
  for (const name of names) {
    const val = req.params?.[name];
    if (val !== undefined && !mongoose.isValidObjectId(String(val))) {
      return res.status(400).json({ message: `Invalid ${name} format` });
    }
  }
  next();
};
