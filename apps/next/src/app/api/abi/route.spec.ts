import { describe, expect, it, vi } from 'vitest';
import { POST } from './route';

const captures = vi.hoisted(() => ({ explorer: vi.fn(), autoload: vi.fn() }));
vi.mock('@shazow/whatsabi', () => ({
  autoload: captures.autoload,
  loaders: {
    SourcifyABILoader: class {},
    MultiABILoader: class {},
    EtherscanV1ABILoader: class {
      constructor(options: { baseURL: string }) { captures.explorer(options.baseURL); }
    },
  },
}));
vi.mock('../../../lib/constants/providers', () => ({
  CHAINS: [
    { id: 1, custom: { provider: {} }, blockExplorers: { default: { apiUrl: 'https://explorer.invalid/api' } } },
    { id: 31337, custom: { provider: {} } },
  ],
}));

function request(chainId: number) {
  return new Request('https://example.invalid/api/abi', {
    method: 'POST',
    body: JSON.stringify({ chainId, contractAddress: `0x${'0'.repeat(40)}`, apiUrl: 'https://unused.invalid' }),
  });
}

describe('ABI loader selection', () => {
  it('uses the chain registry endpoint', async () => {
    captures.autoload.mockResolvedValue({ abi: [] });
    expect((await POST(request(1))).status).toBe(200);
    expect(captures.explorer).toHaveBeenCalledWith('https://explorer.invalid/api');
  });
  it('uses Sourcify alone for a chain without an explorer', async () => {
    captures.explorer.mockClear();
    captures.autoload.mockResolvedValue({ abi: [] });
    expect((await POST(request(31337))).status).toBe(200);
    expect(captures.explorer).not.toHaveBeenCalled();
  });
  it('rejects unknown chains before contacting a provider', async () => {
    captures.autoload.mockClear();
    expect((await POST(request(999))).status).toBe(400);
    expect(captures.autoload).not.toHaveBeenCalled();
  });
});
