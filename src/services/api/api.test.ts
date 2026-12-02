import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  fetchApprovedAssets,
  fetchAssetById,
  fetchPartnerAssets,
} from './asset';
import {
  login,
  registerWithKyc,
  provisionWallet,
  requestPasswordReset,
  resetPasswordWithToken,
} from './auth';
import { investmentApi } from './investmentApi';
import { secondaryMarketApi } from './secondaryMarketApi';
import { walletApi, getCurrentUser } from './walletApi';
import { api } from '../lib/axios';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock(
  '../../lib/axios',
  () => ({
    api: {
      post: jest.fn(() =>
        Promise.resolve({
          data: { accessToken: 'tok', user: { id: 'u1' }, message: 'ok' },
        }),
      ),
      get: jest.fn(() => Promise.resolve({ data: {} })),
    },
  }),
  { virtual: true },
);

jest.mock('axios', () => {
  const getMock = jest.fn();
  const postMock = jest.fn();
  const deleteMock = jest.fn();
  const requestFulfilled: Array<(cfg: any) => any> = [];
  const requestRejected: Array<(err: any) => any> = [];
  const responseFulfilled: Array<(res: any) => any> = [];
  const responseRejected: Array<(err: any) => any> = [];

  const mockInstance = {
    get: getMock,
    post: postMock,
    delete: deleteMock,
    defaults: { headers: { common: {} } },
    interceptors: {
      request: {
        use: jest.fn((onFulfilled, onRejected) => {
          if (onFulfilled) requestFulfilled.push(onFulfilled);
          if (onRejected) requestRejected.push(onRejected);
        }),
      },
      response: {
        use: jest.fn((onFulfilled, onRejected) => {
          if (onFulfilled) responseFulfilled.push(onFulfilled);
          if (onRejected) responseRejected.push(onRejected);
        }),
      },
    },
  };

  return {
    __esModule: true,
    default: {
      create: jest.fn(() => mockInstance),
      __mockInstance: mockInstance,
      __mocks: {
        getMock,
        postMock,
        deleteMock,
        requestFulfilled,
        requestRejected,
        responseFulfilled,
        responseRejected,
      },
    },
  };
});

const axiosMock = jest.requireMock('axios').default as {
  __mocks: {
    getMock: jest.Mock;
    postMock: jest.Mock;
    deleteMock: jest.Mock;
    requestFulfilled: Array<(cfg: any) => any>;
    requestRejected: Array<(err: any) => any>;
    responseFulfilled: Array<(res: any) => any>;
    responseRejected: Array<(err: any) => any>;
  };
};

const { getMock, postMock, deleteMock, requestFulfilled, responseRejected } =
  axiosMock.__mocks;

const mockedAsyncStorageGetItem = AsyncStorage.getItem as jest.Mock;
const mockedLibApiPost = api.post as jest.Mock;

describe('Remzic Mobile Services & API Layer', () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    deleteMock.mockReset();
    mockedAsyncStorageGetItem.mockReset();
    mockedAsyncStorageGetItem.mockResolvedValue(null);
    mockedLibApiPost.mockImplementation(() =>
      Promise.resolve({
        data: { accessToken: 'tok', user: { id: 'u1' }, message: 'ok' },
      }),
    );
  });

  describe('Request & Response Interceptors', () => {
    it('attaches Bearer token when present in AsyncStorage and handles missing token', async () => {
      mockedAsyncStorageGetItem.mockResolvedValueOnce(
        'jwt-token-1234567890abcdef',
      );
      const configWithToken = { headers: {} as Record<string, string> };
      for (const fn of requestFulfilled) {
        await fn(configWithToken);
      }
      expect(configWithToken.headers.Authorization).toBe(
        'Bearer jwt-token-1234567890abcdef',
      );

      mockedAsyncStorageGetItem.mockResolvedValueOnce(null);
      const configWithoutToken = { headers: {} as Record<string, string> };
      for (const fn of requestFulfilled) {
        await fn(configWithoutToken);
      }
      expect(configWithoutToken.headers.Authorization).toBeUndefined();
    });

    it('marks 401 errors with _retry and rejects', async () => {
      const err401: any = {
        response: { status: 401 },
        config: { _retry: false },
      };
      for (const fn of responseRejected) {
        await expect(fn(err401)).rejects.toBe(err401);
      }
      expect(err401.config._retry).toBe(true);
    });
  });

  describe('Asset API (src/services/api/asset.ts)', () => {
    it('fetches approved assets, single asset by id, and partner assets', async () => {
      getMock
        .mockResolvedValueOnce({ data: [{ id: 'a1', title: 'Jeddah Tower' }] })
        .mockResolvedValueOnce({ data: { id: 'a1', title: 'Jeddah Tower' } })
        .mockResolvedValueOnce({
          data: [{ id: 'a2', title: 'Hamdaniyah Hub' }],
        });

      await expect(fetchApprovedAssets()).resolves.toEqual([
        { id: 'a1', title: 'Jeddah Tower' },
      ]);
      expect(getMock).toHaveBeenNthCalledWith(1, '/assets');

      await expect(fetchAssetById('a1')).resolves.toEqual({
        id: 'a1',
        title: 'Jeddah Tower',
      });
      expect(getMock).toHaveBeenNthCalledWith(2, '/assets/a1');

      await expect(fetchPartnerAssets()).resolves.toEqual([
        { id: 'a2', title: 'Hamdaniyah Hub' },
      ]);
      expect(getMock).toHaveBeenNthCalledWith(3, '/assets/partner/assets');
    });
  });

  describe('Auth API (src/services/api/auth.ts)', () => {
    it('calls login, registerWithKyc, provisionWallet, requestPasswordReset, and resetPasswordWithToken', async () => {
      await login({ email: 'faisal@remzik.app', password: 'secret' });
      expect(mockedLibApiPost).toHaveBeenLastCalledWith('/auth/login', {
        email: 'faisal@remzik.app',
        password: 'secret',
      });

      const form = new FormData();
      await registerWithKyc(form);
      expect(mockedLibApiPost).toHaveBeenLastCalledWith(
        '/users/register-with-kyc',
        form,
      );

      await provisionWallet();
      expect(mockedLibApiPost).toHaveBeenLastCalledWith(
        '/auth/provision-wallet',
        {},
      );

      await requestPasswordReset('faisal@remzik.app');
      expect(mockedLibApiPost).toHaveBeenLastCalledWith(
        '/users/forgot-password',
        { email: 'faisal@remzik.app' },
      );

      await resetPasswordWithToken({
        email: 'faisal@remzik.app',
        token: 'rst-1',
        newPassword: 'new-password',
      });
      expect(mockedLibApiPost).toHaveBeenLastCalledWith(
        '/users/reset-password',
        {
          email: 'faisal@remzik.app',
          token: 'rst-1',
          newPassword: 'new-password',
        },
      );
    });
  });

  describe('Investment API (src/services/api/investmentApi.ts)', () => {
    it('handles intent, submit-tx, fail default/custom reason, create, live status, and getMyInvestments fallback', async () => {
      postMock
        .mockResolvedValueOnce({ data: { success: true, investmentId: 'i1' } })
        .mockResolvedValueOnce({ data: { success: true, status: 'VERIFIED' } })
        .mockResolvedValueOnce({ data: { success: true, status: 'FAILED' } })
        .mockResolvedValueOnce({ data: { id: 'inv-created' } });

      await investmentApi.createInvestmentIntent({
        assetId: 'a1',
        amount: 50000,
      });
      expect(postMock).toHaveBeenNthCalledWith(1, '/investments/intent', {
        assetId: 'a1',
        amount: 50000,
      });

      await investmentApi.verifyInvestmentTransaction('i1', '0xhash');
      expect(postMock).toHaveBeenNthCalledWith(2, '/investments/i1/submit-tx', {
        txHash: '0xhash',
      });

      await investmentApi.failInvestmentIntent('i1');
      expect(postMock).toHaveBeenNthCalledWith(3, '/investments/i1/fail', {
        reason: 'On-chain investment cancelled or failed before confirmation.',
      });

      await investmentApi.createInvestment({ assetId: 'a1', amount: 1000 });
      expect(postMock).toHaveBeenNthCalledWith(4, '/investments', {
        assetId: 'a1',
        amount: 1000,
      });

      getMock
        .mockResolvedValueOnce({ data: [{ id: 'my-inv-1' }] })
        .mockRejectedValueOnce(new Error('Network down'))
        .mockResolvedValueOnce({ data: { status: 'SETTLED' } });

      await expect(investmentApi.getMyInvestments()).resolves.toEqual([
        { id: 'my-inv-1' },
      ]);
      await expect(investmentApi.getMyInvestments()).resolves.toEqual([]);
      await expect(investmentApi.getLiveStatus('i1')).resolves.toEqual({
        status: 'SETTLED',
      });
    });
  });

  describe('Secondary Market API (src/services/api/secondaryMarketApi.ts)', () => {
    it('normalizes list responses, handles errors, and executes listing & trade endpoints', async () => {
      getMock
        .mockResolvedValueOnce({ data: { listings: [{ id: 'l1' }] } })
        .mockRejectedValueOnce(new Error('fail'))
        .mockResolvedValueOnce({ data: { positions: [{ id: 'p1' }] } })
        .mockResolvedValueOnce({ data: { trades: [{ id: 't1' }] } })
        .mockResolvedValueOnce({ data: { id: 'me-1' } });

      await expect(
        secondaryMarketApi.getAllListings({ productId: 'prod 1' }),
      ).resolves.toEqual([{ id: 'l1' }]);
      expect(getMock).toHaveBeenNthCalledWith(
        1,
        '/secondary-market/listings/all?productId=prod%201',
      );

      await expect(secondaryMarketApi.getAllListings()).resolves.toEqual([]);
      await expect(secondaryMarketApi.getMyPositions()).resolves.toEqual([
        { id: 'p1' },
      ]);
      await expect(secondaryMarketApi.getActiveTrades()).resolves.toEqual([
        { id: 't1' },
      ]);
      await expect(secondaryMarketApi.getMe()).resolves.toEqual({ id: 'me-1' });

      postMock
        .mockResolvedValueOnce({ data: { id: 'prep-1' } })
        .mockResolvedValueOnce({ data: { confirmed: true } })
        .mockResolvedValueOnce({ data: { confirmed: true } })
        .mockResolvedValueOnce({ data: { tradeId: 'tr-1' } })
        .mockResolvedValueOnce({ data: { executed: true } })
        .mockResolvedValueOnce({ data: { submitted: true } })
        .mockResolvedValueOnce({ data: { settled: true } })
        .mockResolvedValueOnce({ data: { disputeId: 'd-1' } })
        .mockResolvedValueOnce({ data: { cancelled: true } });
      deleteMock.mockResolvedValueOnce({ data: { deleted: true } });

      await secondaryMarketApi.prepareListing({
        assetId: 'a1',
        unitsForSale: 10,
        pricePerUnit: 500,
      });
      await secondaryMarketApi.confirmListing('l1');
      await secondaryMarketApi.confirmListing({
        listingId: 'l2',
        txHash: '0xtx',
        productId: 'pr1',
      });
      await secondaryMarketApi.deleteListing('l1');
      expect(deleteMock).toHaveBeenCalledWith('/secondary-market/listings/l1');

      await secondaryMarketApi.createTradeIntent({
        listingId: 'l1',
        settlementMode: 'OFF_CHAIN',
      });
      await secondaryMarketApi.executeOffChainTrade('l1', { productId: 'pr1' });
      await secondaryMarketApi.submitTxHash('tr-1', '0xabc', {
        productId: 'pr1',
      });
      await secondaryMarketApi.settleTrade('tr-1');
      await secondaryMarketApi.raiseDispute('tr-1', 'Non-delivery');
      await secondaryMarketApi.cancelTradeIntent('tr-1');

      expect(postMock).toHaveBeenCalledTimes(9);
    });
  });

  describe('Wallet API (src/services/api/walletApi.ts)', () => {
    it('returns user profile or null on error, wallet data or fallback on error, and calls topup/sync/privy endpoints', async () => {
      getMock
        .mockResolvedValueOnce({ data: { id: 'u1', email: 'a@b.com' } })
        .mockRejectedValueOnce(new Error('401'))
        .mockResolvedValueOnce({
          data: {
            availableBalance: 9000,
            lockedBalance: 1000,
            pendingPayout: 0,
            totalEarned: 500,
            balance: 10000,
          },
        })
        .mockRejectedValueOnce(new Error('timeout'))
        .mockResolvedValueOnce({ data: [{ id: 'tx1' }] })
        .mockResolvedValueOnce({ data: { privyCustomToken: 'privy-jwt' } });

      await expect(getCurrentUser()).resolves.toEqual({
        id: 'u1',
        email: 'a@b.com',
      });
      await expect(walletApi.getCurrentUser()).resolves.toBeNull();

      await expect(walletApi.getWalletData()).resolves.toEqual({
        availableBalance: 9000,
        lockedBalance: 1000,
        pendingPayout: 0,
        totalEarned: 500,
        balance: 10000,
      });

      await expect(walletApi.getWalletData()).resolves.toEqual({
        availableBalance: 12500,
        lockedBalance: 3500,
        pendingPayout: 450,
        totalEarned: 1850,
        balance: 16000,
      });

      await expect(walletApi.getWalletTransactions()).resolves.toEqual([
        { id: 'tx1' },
      ]);

      postMock
        .mockResolvedValueOnce({ data: { toppedUp: true } })
        .mockResolvedValueOnce({
          data: { success: true, walletAddress: '0x9' },
        });

      await walletApi.dummyTopUp();
      expect(postMock).toHaveBeenNthCalledWith(1, '/wallet/dummy-topup', {
        amount: 5000,
      });

      await walletApi.syncWallet();
      expect(postMock).toHaveBeenNthCalledWith(2, '/auth/provision-wallet', {});

      await expect(walletApi.getPrivyToken()).resolves.toEqual({
        privyCustomToken: 'privy-jwt',
      });
    });
  });
});
