import {
  APP_ENV_MODE,
  PROD_WEB_URL,
  LOCAL_WEB_URL,
  PROD_API_URL,
  LOCAL_API_URL,
  PROD_RPC_URL,
  LOCAL_RPC_URL,
  PRIVY_APP_ID,
  PROD_CHAIN_ID,
  LOCAL_CHAIN_ID,
  STABLECOIN_DECIMALS,
  PROD_MARKETPLACE_ADDRESS,
  PROD_STABLECOIN_ADDRESS,
  PROD_GOVERNANCE_CONTRACT_ADDRESS,
  PROD_YIELD_NOTARY_ADDRESS,
  LOCAL_MARKETPLACE_ADDRESS,
  LOCAL_STABLECOIN_ADDRESS,
  LOCAL_GOVERNANCE_CONTRACT_ADDRESS,
  LOCAL_YIELD_NOTARY_ADDRESS,
} from '@env';

export type RuntimeMode = 'production' | 'local';

export interface MobileRuntimeConfig {
  mode: RuntimeMode;
  webUrl: string;
  apiUrl: string;
  socketUrl: string;
  rpcUrl: string;
  chainId: number;
  privyAppId: string;
  stablecoinDecimals: number;
  contracts: {
    marketplace: string;
    stablecoin: string;
    governance: string;
    yieldNotary: string;
  };
}

const stripTrailingSlash = (url: string) => url.replace(/\/+$/, '');
const toSocketOrigin = (apiUrl: string) =>
  stripTrailingSlash(apiUrl).replace(/\/api$/, '');

const PROD_API = stripTrailingSlash(
  PROD_API_URL || 'https://api.remzic.com/api',
);
const LOCAL_API = stripTrailingSlash(
  LOCAL_API_URL || 'http://localhost:4000/api',
);

const PROD_CONFIG: MobileRuntimeConfig = {
  mode: 'production',
  webUrl: stripTrailingSlash(PROD_WEB_URL || 'https://remzic.com'),
  apiUrl: PROD_API,
  socketUrl: toSocketOrigin(PROD_API),
  rpcUrl: (PROD_RPC_URL || '').trim(),
  chainId: Number(PROD_CHAIN_ID || 84532),
  privyAppId: PRIVY_APP_ID || 'cmphkt3un00gr0ejug58m3k7o',
  stablecoinDecimals: Number(STABLECOIN_DECIMALS || 6),
  contracts: {
    marketplace: PROD_MARKETPLACE_ADDRESS || '',
    stablecoin: PROD_STABLECOIN_ADDRESS || '',
    governance: PROD_GOVERNANCE_CONTRACT_ADDRESS || '',
    yieldNotary: PROD_YIELD_NOTARY_ADDRESS || '',
  },
};

const LOCAL_CONFIG: MobileRuntimeConfig = {
  mode: 'local',
  webUrl: stripTrailingSlash(LOCAL_WEB_URL || 'http://localhost:3000'),
  apiUrl: LOCAL_API,
  socketUrl: toSocketOrigin(LOCAL_API),
  rpcUrl: (LOCAL_RPC_URL || 'http://localhost:8545').trim(),
  chainId: Number(LOCAL_CHAIN_ID || 31337),
  privyAppId: PRIVY_APP_ID || 'cmphkt3un00gr0ejug58m3k7o',
  stablecoinDecimals: Number(STABLECOIN_DECIMALS || 6),
  contracts: {
    marketplace:
      LOCAL_MARKETPLACE_ADDRESS || '0xA51c1fc2f0D1a1b8494Ed1FE312d7C3a78Ed91C0',
    stablecoin:
      LOCAL_STABLECOIN_ADDRESS || '0x5FbDB2315678afecb367f032d93F642f64180aa3',
    governance:
      LOCAL_GOVERNANCE_CONTRACT_ADDRESS ||
      '0x610178dA211FEF7D417bC0e6FeD39F05609AD788',
    yieldNotary:
      LOCAL_YIELD_NOTARY_ADDRESS ||
      '0x959922bE3CAee4b8Cd9a407cc3ac1C251C2007B1',
  },
};

async function isUrlReachable(url: string, timeoutMs = 1500): Promise<boolean> {
  if (!url) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    return res.ok || res.status < 500;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function isRpcReachable(
  rpcUrl: string,
  timeoutMs = 1500,
): Promise<boolean> {
  if (!rpcUrl || rpcUrl.includes('<YOUR_KEY>')) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'eth_chainId',
        params: [],
      }),
      signal: controller.signal,
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { result?: string };
    return Boolean(data?.result);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

let cachedConfig: MobileRuntimeConfig | null = null;
let inflight: Promise<MobileRuntimeConfig> | null = null;

export function resetRuntimeConfigCache(): void {
  cachedConfig = null;
  inflight = null;
}

export async function resolveMobileRuntimeConfig(
  forceRefresh = false,
): Promise<MobileRuntimeConfig> {
  if (cachedConfig && !forceRefresh) return cachedConfig;
  if (inflight && !forceRefresh) return inflight;

  const modeSetting = (APP_ENV_MODE || 'auto').trim().toLowerCase();

  if (!__DEV__ || modeSetting === 'production') {
    cachedConfig = PROD_CONFIG;
    return cachedConfig;
  }

  if (modeSetting === 'local') {
    cachedConfig = LOCAL_CONFIG;
    return cachedConfig;
  }

  inflight = (async () => {
    const [prodApiOk, prodRpcOk] = await Promise.all([
      isUrlReachable(PROD_CONFIG.apiUrl),
      isRpcReachable(PROD_CONFIG.rpcUrl),
    ]);

    const useProdChain = prodRpcOk && Boolean(PROD_CONFIG.rpcUrl);
    cachedConfig = {
      mode: prodApiOk && useProdChain ? 'production' : 'local',
      webUrl: prodApiOk ? PROD_CONFIG.webUrl : LOCAL_CONFIG.webUrl,
      apiUrl: prodApiOk ? PROD_CONFIG.apiUrl : LOCAL_CONFIG.apiUrl,
      socketUrl: prodApiOk ? PROD_CONFIG.socketUrl : LOCAL_CONFIG.socketUrl,
      rpcUrl: useProdChain ? PROD_CONFIG.rpcUrl : LOCAL_CONFIG.rpcUrl,
      chainId: useProdChain ? PROD_CONFIG.chainId : LOCAL_CONFIG.chainId,
      privyAppId: PROD_CONFIG.privyAppId,
      stablecoinDecimals: PROD_CONFIG.stablecoinDecimals,
      contracts: useProdChain ? PROD_CONFIG.contracts : LOCAL_CONFIG.contracts,
    };

    return cachedConfig;
  })().finally(() => {
    inflight = null;
  });

  return inflight;
}
