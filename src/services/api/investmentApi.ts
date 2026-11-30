// src/services/api/investmentApi.ts
import { apiClient } from './client';

export interface InvestmentRequestDto {
  assetId: string;
  productId?: string | null;
  amount: number;
  settlementMode?: 'OFF_CHAIN' | 'ON_CHAIN';
  walletAddress?: string;
}

export interface InvestmentIntentResponse {
  success: boolean;
  investmentId: string;
  productId?: string | null;
  txPayload: {
    to: string;
    data: string;
    value?: string;
    chainId?: number;
  };
  approvalPayload?: {
    to: string;
    data: string;
    value?: string;
    chainId?: number;
  } | null;
  expectedWalletAddress?: string;
  expectedStablecoinAddress?: string;
  expectedStablecoinAmount?: string;
  expectedTokenAmount?: string;
}

export interface TransactionVerificationResponse {
  success: boolean;
  status: string;
  message?: string;
}

export const investmentApi = {
  createInvestmentIntent: async (
    data: InvestmentRequestDto,
  ): Promise<InvestmentIntentResponse> => {
    const response = await apiClient.post<InvestmentIntentResponse>(
      '/investments/intent',
      data,
    );
    return response.data;
  },

  verifyInvestmentTransaction: async (
    investmentId: string,
    txHash: string,
  ): Promise<TransactionVerificationResponse> => {
    const response = await apiClient.post<TransactionVerificationResponse>(
      `/investments/${investmentId}/submit-tx`,
      { txHash },
    );
    return response.data;
  },

  failInvestmentIntent: async (
    investmentId: string,
    reason?: string,
  ): Promise<{ success: boolean; investmentId: string; status: string }> => {
    const response = await apiClient.post(`/investments/${investmentId}/fail`, {
      reason:
        reason ||
        'On-chain investment cancelled or failed before confirmation.',
    });
    return response.data;
  },

  createInvestment: async (data: any) => {
    const response = await apiClient.post('/investments', data);
    return response.data;
  },

  getMyInvestments: async () => {
    try {
      console.log('📡 [API] Fetching /investments/me...');
      const response = await apiClient.get('/investments/me');
      console.log('✅ [API] Investments fetched successfully:', response.data);
      return response.data;
    } catch (error: any) {
      console.warn(
        '⚠️ [API] Failed to fetch /investments/me, returning fallback array:',
        error?.message,
      );
      return [];
    }
  },

  getLiveStatus: async (investmentId: string) => {
    const response = await apiClient.get(
      `/investments/${investmentId}/db-status`,
    );
    return response.data;
  },
};
