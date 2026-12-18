declare module '@env' {
  export const APP_ENV_MODE: string;

  export const PROD_WEB_URL: string;
  export const LOCAL_WEB_URL: string;
  export const PROD_API_URL: string;
  export const LOCAL_API_URL: string;

  export const PROD_RPC_URL: string;
  export const LOCAL_RPC_URL: string;

  export const PRIVY_APP_ID: string;
  export const PROD_CHAIN_ID: string;
  export const LOCAL_CHAIN_ID: string;
  export const STABLECOIN_DECIMALS: string;
  export const BLOCKCHAIN_CONFIRMATIONS: string;

  export const PROD_MARKETPLACE_ADDRESS: string;
  export const PROD_STABLECOIN_ADDRESS: string;
  export const PROD_GOVERNANCE_CONTRACT_ADDRESS: string;
  export const PROD_YIELD_NOTARY_ADDRESS: string;

  export const LOCAL_MARKETPLACE_ADDRESS: string;
  export const LOCAL_STABLECOIN_ADDRESS: string;
  export const LOCAL_GOVERNANCE_CONTRACT_ADDRESS: string;
  export const LOCAL_YIELD_NOTARY_ADDRESS: string;
}
