import { autoload, loaders } from '@shazow/whatsabi';

import { CHAINS } from '../../../lib/constants/providers';

const { EtherscanV1ABILoader, MultiABILoader, SourcifyABILoader } = loaders;

// The env key for any Etherscan compatible API key, to be parsed inside the api route
// See `Chain.blockExplorers.default.apiUrl` for the base URL
const explorerApiKeys: Record<number, string | undefined> = {
  1: process.env.ETHERSCAN_API_KEY, // Ethereum
  42161: process.env.ARBISCAN_API_KEY, // Arbitrum
  8453: process.env.BASESCAN_API_KEY, // Base
  10: process.env.OPTIMISTIC_ETHERSCAN_API_KEY, // Optimism
  137: process.env.POLYGONSCAN_API_KEY, // Polygon
};

/**
 * @notice Fetch the abi of a given contract using WhatsABI
 * @dev This will first attempt using the Sourcify api (both full and partial matches),
 * and if that fails, it will fall back to the Etherscan api.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const chain = CHAINS.find((entry) => entry.id === body?.chainId);
  if (!chain || typeof body?.contractAddress !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(body.contractAddress)) {
    return Response.json({ error: 'Invalid chain or contract address' }, { status: 400 });
  }

  const sourcify = new SourcifyABILoader({ chainId: chain.id });
  const apiUrl = chain.blockExplorers?.default.apiUrl;
  const abiLoader = apiUrl
    ? new MultiABILoader([
        sourcify,
        new EtherscanV1ABILoader({ baseURL: apiUrl, apiKey: explorerApiKeys[chain.id] ?? '' }),
      ])
    : sourcify;

  try {
    const res = await autoload(body.contractAddress, { provider: chain.custom.provider, abiLoader });
    return Response.json({ success: true, data: res.abi });
  } catch {
    return Response.json({ error: 'Failed to fetch abi' }, { status: 502 });
  }
}
