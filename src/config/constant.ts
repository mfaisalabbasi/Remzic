import {
  resolveMobileRuntimeConfig,
  resetRuntimeConfigCache,
  type MobileRuntimeConfig,
  type RuntimeMode,
} from './runtimeConfig';

export interface AppConfig {
  MODE: RuntimeMode;
  API_URL: string;
  SOCKET_URL: string;
  FRONTEND_URL: string;
  RPC_URL: string;
  TARGET_CHAIN_ID: number;
  PRIVY_APP_ID: string;
  STABLECOIN_DECIMALS: number;
  STABLECOIN_ADDRESS: string;
  MARKETPLACE_ADDRESS: string;
  GOVERNANCE_CONTRACT_ADDRESS: string;
  YIELD_NOTARY_ADDRESS: string;
}

const DEFAULT_LOCAL_CONFIG: AppConfig = {
  MODE: 'local',
  API_URL: 'http://localhost:4000/api',
  SOCKET_URL: 'http://localhost:4000',
  FRONTEND_URL: 'http://localhost:3000',
  RPC_URL: 'http://localhost:8545',
  TARGET_CHAIN_ID: 31337,
  PRIVY_APP_ID: 'cmphkt3un00gr0ejug58m3k7o',
  STABLECOIN_DECIMALS: 6,
  STABLECOIN_ADDRESS: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  MARKETPLACE_ADDRESS: '0xA51c1fc2f0D1a1b8494Ed1FE312d7C3a78Ed91C0',
  GOVERNANCE_CONTRACT_ADDRESS: '0x610178dA211FEF7D417bC0e6FeD39F05609AD788',
  YIELD_NOTARY_ADDRESS: '0x959922bE3CAee4b8Cd9a407cc3ac1C251C2007B1',
};

function mapRuntimeToAppConfig(cfg: MobileRuntimeConfig): AppConfig {
  return {
    MODE: cfg.mode,
    API_URL: cfg.apiUrl,
    SOCKET_URL: cfg.socketUrl,
    FRONTEND_URL: cfg.webUrl,
    RPC_URL: cfg.rpcUrl,
    TARGET_CHAIN_ID: cfg.chainId,
    PRIVY_APP_ID: cfg.privyAppId,
    STABLECOIN_DECIMALS: cfg.stablecoinDecimals,
    STABLECOIN_ADDRESS: cfg.contracts.stablecoin,
    MARKETPLACE_ADDRESS: cfg.contracts.marketplace,
    GOVERNANCE_CONTRACT_ADDRESS: cfg.contracts.governance,
    YIELD_NOTARY_ADDRESS: cfg.contracts.yieldNotary,
  };
}

export const CONFIG: AppConfig = { ...DEFAULT_LOCAL_CONFIG };

export async function initAppConfig(forceRefresh = false): Promise<AppConfig> {
  const resolved = await resolveMobileRuntimeConfig(forceRefresh);
  Object.assign(CONFIG, mapRuntimeToAppConfig(resolved));
  return CONFIG;
}

export async function getRuntimeConfig(
  forceRefresh = false,
): Promise<AppConfig> {
  return initAppConfig(forceRefresh);
}

export function resetAppConfig(): void {
  resetRuntimeConfigCache();
  Object.assign(CONFIG, DEFAULT_LOCAL_CONFIG);
}
