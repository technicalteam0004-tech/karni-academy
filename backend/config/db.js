import dns from 'node:dns';
import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';

mongoose.set('strictQuery', true);
mongoose.set('sanitizeFilter', true);
// Fail fast with 503 Retry-After when DB is disconnected instead of queueing unbounded ops in RAM
mongoose.set('bufferCommands', false);

const DEFAULT_FALLBACK_DNS_SERVERS = ['1.1.1.1', '8.8.8.8'];

let lastReportedState = 'disconnected';
let listenersAttached = false;
let retryTimer = null;

export const parseDnsServers = (raw) =>
  String(raw || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

export const isSrvDnsRefusalError = (error) => {
  if (!error) return false;
  if (error.syscall === 'querySrv' && error.code === 'ECONNREFUSED') {
    return true;
  }
  return /\bquerySrv\s+ECONNREFUSED\b/i.test(String(error.message || ''));
};

const safeGetDnsServers = (dnsModule) => {
  try {
    return dnsModule.getServers();
  } catch {
    return [];
  }
};

export const applyConfiguredMongoDns = (
  mongoUri,
  rawServers = process.env.MONGO_DNS_SERVERS,
  dnsModule = dns
) => {
  if (!String(mongoUri || '').startsWith('mongodb+srv://')) {
    return { configured: false, servers: [] };
  }
  const servers = parseDnsServers(rawServers);
  if (servers.length === 0) {
    return { configured: false, servers: [] };
  }
  dnsModule.setServers(servers);
  logger.info({ dnsServers: servers }, 'mongodb_dns_servers_configured');
  return { configured: true, servers };
};

export const tryApplySrvDnsFallback = ({
  mongoUri,
  error,
  nodeEnv,
  explicitDnsConfigured,
  fallbackAlreadyApplied,
  dnsModule = dns,
}) => {
  if (
    !String(mongoUri || '').startsWith('mongodb+srv://') ||
    !isSrvDnsRefusalError(error) ||
    explicitDnsConfigured ||
    fallbackAlreadyApplied
  ) {
    return false;
  }

  const previousServers = safeGetDnsServers(dnsModule);
  const usesLoopbackOnly =
    previousServers.length > 0 &&
    previousServers.every((s) => s === '127.0.0.1' || s === '::1');

  if (nodeEnv === 'production' && !usesLoopbackOnly) {
    return false;
  }

  try {
    dnsModule.setServers(DEFAULT_FALLBACK_DNS_SERVERS);
    logger.warn(
      {
        previousServers,
        fallbackServers: DEFAULT_FALLBACK_DNS_SERVERS,
        errorMessage: error?.message,
      },
      'mongodb_dns_fallback_applied'
    );
    return true;
  } catch (dnsErr) {
    logger.warn(
      { errorMessage: dnsErr?.message },
      'mongodb_dns_fallback_failed'
    );
    return false;
  }
};

const attachConnectionListeners = () => {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('connected', () => {
    if (lastReportedState !== 'connected') {
      lastReportedState = 'connected';
      logger.info({ host: mongoose.connection.host }, 'mongodb_connected');
    }
  });

  mongoose.connection.on('disconnected', () => {
    if (lastReportedState !== 'disconnected') {
      lastReportedState = 'disconnected';
      logger.warn('mongodb_disconnected');
    }
  });

  mongoose.connection.on('reconnected', () => {
    if (lastReportedState !== 'reconnected') {
      lastReportedState = 'reconnected';
      logger.info({ host: mongoose.connection.host }, 'mongodb_reconnected');
    }
  });

  mongoose.connection.on('error', (err) => {
    logger.error({ errorName: err?.name, errorMessage: err?.message }, 'mongodb_error');
  });
};

export const getDbStateLabel = () => {
  switch (mongoose.connection.readyState) {
    case 1:
      return 'connected';
    case 2:
      return 'connecting';
    case 3:
      return 'disconnecting';
    default:
      return 'disconnected';
  }
};

/**
 * Connects to MongoDB with Atlas-M0-friendly pool bounds (max 10, min 1)
 * and exponential backoff retry (1s -> 30s) without crashing the HTTP server.
 */
const connectDB = async (onConnected = null) => {
  const nodeEnv = process.env.NODE_ENV || 'production';
  const mongoUri =
    process.env.MONGO_URI ||
    (nodeEnv === 'development' || nodeEnv === 'test'
      ? 'mongodb://127.0.0.1:27017/karni_academy'
      : '');

  if (!mongoUri) {
    logger.error('MONGO_URI environment variable is missing');
    return false;
  }

  attachConnectionListeners();

  const { configured: explicitDnsConfigured } = applyConfiguredMongoDns(mongoUri);
  let fallbackDnsApplied = false;
  let attempt = 0;

  const tryConnect = async () => {
    try {
      await mongoose.connect(mongoUri, {
        autoIndex: nodeEnv !== 'production',
        // Prefer IPv4 to avoid Docker/container IPv6 ETIMEDOUT/ENETUNREACH stalls
        family: 4,
        // Each pooled socket costs RAM on both Node (512MB) and Atlas M0 (connection-limited)
        maxPoolSize: Math.max(2, Number(process.env.MONGO_MAX_POOL_SIZE || 10)),
        minPoolSize: Math.max(0, Number(process.env.MONGO_MIN_POOL_SIZE || 2)),
        maxIdleTimeMS: 60_000,
        serverSelectionTimeoutMS: 5_000,
        socketTimeoutMS: 30_000,
        connectTimeoutMS: 10_000,
        heartbeatFrequencyMS: 10_000,
      });
      if (typeof onConnected === 'function') {
        await onConnected();
      }
      return true;
    } catch (error) {
      attempt += 1;
      const didFallback = tryApplySrvDnsFallback({
        mongoUri,
        error,
        nodeEnv,
        explicitDnsConfigured,
        fallbackAlreadyApplied: fallbackDnsApplied,
      });
      if (didFallback) {
        fallbackDnsApplied = true;
      }

      const baseDelay = Math.min(30_000, 1000 * 2 ** Math.min(attempt - 1, 5));
      const jitter = Math.round(Math.random() * 500);
      const delayMs = didFallback ? 250 : Math.min(30_000, baseDelay + jitter);
      const warnPayload = { attempt, delayMs, errorMessage: error?.message };
      if (isSrvDnsRefusalError(error) && !didFallback) {
        warnPayload.hint =
          'DNS SRV lookup refused. Check Wi-Fi/VPN/firewall, set MONGO_DNS_SERVERS=1.1.1.1,8.8.8.8, or use the standard non-SRV mongodb:// URI from Atlas.';
      }
      logger.warn(warnPayload, 'mongodb_initial_connect_retry');
      await new Promise((resolve) => {
        retryTimer = setTimeout(resolve, delayMs);
        retryTimer.unref();
      });
      return tryConnect();
    }
  };

  return tryConnect();
};

export const stopDbRetry = () => {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
};

export default connectDB;
