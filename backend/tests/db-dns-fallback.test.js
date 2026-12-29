import { describe, it, expect, vi } from 'vitest';
import {
  parseDnsServers,
  isSrvDnsRefusalError,
  applyConfiguredMongoDns,
  tryApplySrvDnsFallback,
} from '../config/db.js';

describe('MongoDB SRV DNS configuration and fallback', () => {
  it('parses comma-separated DNS servers', () => {
    expect(parseDnsServers(' 1.1.1.1, 8.8.8.8 , , 9.9.9.9 ')).toEqual([
      '1.1.1.1',
      '8.8.8.8',
      '9.9.9.9',
    ]);
    expect(parseDnsServers('')).toEqual([]);
  });

  it('detects querySrv ECONNREFUSED errors accurately', () => {
    expect(
      isSrvDnsRefusalError(
        Object.assign(new Error('querySrv ECONNREFUSED _mongodb._tcp.example.mongodb.net'), {
          code: 'ECONNREFUSED',
          syscall: 'querySrv',
        })
      )
    ).toBe(true);
    expect(
      isSrvDnsRefusalError(new Error('querySrv ECONNREFUSED _mongodb._tcp.example.mongodb.net'))
    ).toBe(true);
    expect(isSrvDnsRefusalError(new Error('authentication failed'))).toBe(false);
    expect(isSrvDnsRefusalError(null)).toBe(false);
  });

  it('applies explicit MONGO_DNS_SERVERS only for mongodb+srv:// URIs', () => {
    const dnsMock = { setServers: vi.fn() };

    expect(
      applyConfiguredMongoDns('mongodb://127.0.0.1:27017/test', '1.1.1.1,8.8.8.8', dnsMock)
    ).toEqual({ configured: false, servers: [] });
    expect(dnsMock.setServers).not.toHaveBeenCalled();

    expect(
      applyConfiguredMongoDns(
        'mongodb+srv://user:pass@cluster0.mongodb.net/test',
        '1.1.1.1, 8.8.8.8',
        dnsMock
      )
    ).toEqual({ configured: true, servers: ['1.1.1.1', '8.8.8.8'] });
    expect(dnsMock.setServers).toHaveBeenCalledWith(['1.1.1.1', '8.8.8.8']);
  });

  it('falls back to public DNS in development on querySrv ECONNREFUSED once', () => {
    const dnsMock = {
      getServers: vi.fn(() => ['10.171.49.232']),
      setServers: vi.fn(),
    };
    const error = new Error('querySrv ECONNREFUSED _mongodb._tcp.cluster0.mongodb.net');

    const first = tryApplySrvDnsFallback({
      mongoUri: 'mongodb+srv://user:pass@cluster0.mongodb.net/test',
      error,
      nodeEnv: 'development',
      explicitDnsConfigured: false,
      fallbackAlreadyApplied: false,
      dnsModule: dnsMock,
    });
    expect(first).toBe(true);
    expect(dnsMock.setServers).toHaveBeenCalledWith(['1.1.1.1', '8.8.8.8']);

    const second = tryApplySrvDnsFallback({
      mongoUri: 'mongodb+srv://user:pass@cluster0.mongodb.net/test',
      error,
      nodeEnv: 'development',
      explicitDnsConfigured: false,
      fallbackAlreadyApplied: true,
      dnsModule: dnsMock,
    });
    expect(second).toBe(false);
    expect(dnsMock.setServers).toHaveBeenCalledTimes(1);
  });

  it('does not override non-loopback DNS in production, but does for loopback-only DNS', () => {
    const error = new Error('querySrv ECONNREFUSED _mongodb._tcp.cluster0.mongodb.net');

    const prodCloudDns = {
      getServers: vi.fn(() => ['10.0.0.2']),
      setServers: vi.fn(),
    };
    expect(
      tryApplySrvDnsFallback({
        mongoUri: 'mongodb+srv://user:pass@cluster0.mongodb.net/test',
        error,
        nodeEnv: 'production',
        explicitDnsConfigured: false,
        fallbackAlreadyApplied: false,
        dnsModule: prodCloudDns,
      })
    ).toBe(false);
    expect(prodCloudDns.setServers).not.toHaveBeenCalled();

    const loopbackDns = {
      getServers: vi.fn(() => ['127.0.0.1']),
      setServers: vi.fn(),
    };
    expect(
      tryApplySrvDnsFallback({
        mongoUri: 'mongodb+srv://user:pass@cluster0.mongodb.net/test',
        error,
        nodeEnv: 'production',
        explicitDnsConfigured: false,
        fallbackAlreadyApplied: false,
        dnsModule: loopbackDns,
      })
    ).toBe(true);
    expect(loopbackDns.setServers).toHaveBeenCalledWith(['1.1.1.1', '8.8.8.8']);
  });
});
