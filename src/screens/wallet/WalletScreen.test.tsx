import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Alert } from 'react-native';
import { WalletScreen } from './WalletScreen';
import { walletApi } from '../../services/api/walletApi';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 20, bottom: 34, left: 0, right: 0 }),
}));

jest.mock(
  '../../services/api/walletApi',
  () => ({
    walletApi: {
      getWalletData: jest.fn(),
      getWalletTransactions: jest.fn(),
      dummyTopUp: jest.fn(),
    },
  }),
  { virtual: true },
);

jest.mock(
  '../../components/wallet/WalletHeader',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      WalletHeader: ({ onRefresh }: { onRefresh: () => void }) => (
        <View>
          <Text>Wallet Header</Text>
          <TouchableOpacity onPress={onRefresh}>
            <Text>Refresh Wallet</Text>
          </TouchableOpacity>
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/wallet/WalletBalanceCard',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      WalletBalanceCard: ({
        wallet,
        topUpLoading,
        onDummyDeposit,
      }: {
        wallet: any;
        topUpLoading: boolean;
        onDummyDeposit: () => void;
      }) => (
        <View>
          <Text>{`Available: ${wallet.availableBalance} | Locked: ${wallet.lockedBalance}`}</Text>
          <TouchableOpacity onPress={onDummyDeposit} disabled={topUpLoading}>
            <Text>{topUpLoading ? 'Topping Up...' : 'Dummy Top Up'}</Text>
          </TouchableOpacity>
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/wallet/WalletTransactionsList',
  () => {
    const ReactLocal = require('react');
    const { View, Text } = require('react-native');
    return {
      WalletTransactionsList: ({
        transactions,
        totalPortfolioValue,
      }: {
        transactions: any[];
        totalPortfolioValue: number;
      }) => (
        <View>
          <Text>{`Total Portfolio: ${totalPortfolioValue} | Tx Count: ${transactions.length}`}</Text>
          {transactions.map(tx => (
            <Text key={tx.id}>{`${tx.type}: ${tx.amount}`}</Text>
          ))}
        </View>
      ),
    };
  },
  { virtual: true },
);

const mockedGetWalletData = walletApi.getWalletData as jest.Mock;
const mockedGetWalletTransactions =
  walletApi.getWalletTransactions as jest.Mock;
const mockedDummyTopUp = walletApi.dummyTopUp as jest.Mock;

const collectTexts = (tree: renderer.ReactTestRenderer): string[] => {
  const texts: string[] = [];
  const walk = (node: any) => {
    if (!node) return;
    if (typeof node === 'string' || typeof node === 'number') {
      texts.push(String(node));
      return;
    }
    if (Array.isArray(node.children)) {
      const joined = node.children
        .filter((c: any) => typeof c === 'string' || typeof c === 'number')
        .join('');
      if (joined) texts.push(joined);
      node.children.forEach(walk);
    }
  };
  walk(tree.toJSON());
  return texts;
};

const findByText = (tree: renderer.ReactTestRenderer, text: string) => {
  const matches = tree.root.findAll(node => {
    const children = node.props?.children;
    if (!children) return false;
    if (Array.isArray(children)) {
      const joined = children
        .filter((c: any) => typeof c === 'string' || typeof c === 'number')
        .join('');
      return (
        joined.includes(text) ||
        children.some((c: any) => String(c).includes(text))
      );
    }
    return String(children).includes(text);
  });
  if (matches.length === 0) {
    throw new Error(`Could not find element with text: "${text}"`);
  }
  return matches[matches.length - 1];
};

const findPressableByText = (
  tree: renderer.ReactTestRenderer,
  text: string,
) => {
  let current: any = findByText(tree, text);
  while (current && typeof current.props?.onPress !== 'function') {
    current = current.parent;
  }
  if (!current || typeof current.props?.onPress !== 'function') {
    throw new Error(`Could not find pressable ancestor for text: "${text}"`);
  }
  return current;
};

const flushMicrotasks = () =>
  act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });

describe('WalletScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('synchronizes wallet balance and ledger entries, refreshes, and performs dummy deposit', async () => {
    mockedGetWalletData
      .mockResolvedValueOnce({
        availableBalance: 12000,
        lockedBalance: 3000,
        currency: 'SAR',
      })
      .mockResolvedValueOnce({
        availableBalance: 12500,
        lockedBalance: 3000,
        currency: 'SAR',
      })
      .mockResolvedValueOnce({
        availableBalance: 17500,
        lockedBalance: 3000,
        currency: 'SAR',
      });

    mockedGetWalletTransactions
      .mockResolvedValueOnce([
        { id: 'tx-1', type: 'DEPOSIT', amount: 12000 },
        { id: 'tx-2', type: 'LOCK', amount: 3000 },
      ])
      .mockResolvedValueOnce([
        { id: 'tx-1', type: 'DEPOSIT', amount: 12000 },
        { id: 'tx-2', type: 'LOCK', amount: 3000 },
      ])
      .mockResolvedValueOnce([{ id: 'tx-3', type: 'TOPUP', amount: 5000 }]);

    mockedDummyTopUp.mockResolvedValueOnce({ ok: true });

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<WalletScreen navigation={{}} />);
    });
    await flushMicrotasks();

    expect(collectTexts(tree)).toContain('Available: 12000 | Locked: 3000');
    expect(collectTexts(tree)).toContain(
      'Total Portfolio: 15000 | Tx Count: 2',
    );

    // Manual refresh
    await act(async () => {
      findPressableByText(tree, 'Refresh Wallet').props.onPress();
    });
    await flushMicrotasks();

    expect(collectTexts(tree)).toContain('Available: 12500 | Locked: 3000');
    expect(collectTexts(tree)).toContain(
      'Total Portfolio: 15500 | Tx Count: 2',
    );

    // Dummy top-up triggers 500ms reload
    await act(async () => {
      await findPressableByText(tree, 'Dummy Top Up').props.onPress();
    });
    await flushMicrotasks();

    expect(mockedDummyTopUp).toHaveBeenCalledWith(5000);
    expect(Alert.alert).toHaveBeenCalledWith(
      'Success',
      '5,000 SAR has been added to your Remzik wallet!',
    );

    await act(async () => {
      jest.advanceTimersByTime(600);
    });
    await flushMicrotasks();

    expect(collectTexts(tree)).toContain('Available: 17500 | Locked: 3000');
    expect(collectTexts(tree)).toContain(
      'Total Portfolio: 20500 | Tx Count: 1',
    );

    act(() => {
      tree.unmount();
    });
  });

  it('shows error alerts when ledger sync or dummy top-up fails', async () => {
    mockedGetWalletData.mockRejectedValueOnce(new Error('Ledger offline'));
    mockedGetWalletTransactions.mockRejectedValueOnce(
      new Error('Ledger offline'),
    );

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<WalletScreen navigation={{}} />);
    });
    await flushMicrotasks();

    expect(Alert.alert).toHaveBeenCalledWith(
      'Error',
      'Failed to synchronize ledger data.',
    );

    mockedGetWalletData.mockResolvedValueOnce({
      availableBalance: 0,
      lockedBalance: 0,
      currency: 'SAR',
    });
    mockedGetWalletTransactions.mockResolvedValueOnce([]);
    mockedDummyTopUp.mockRejectedValueOnce(new Error('Top-up failed'));

    await act(async () => {
      findPressableByText(tree, 'Refresh Wallet').props.onPress();
    });
    await flushMicrotasks();

    await act(async () => {
      await findPressableByText(tree, 'Dummy Top Up').props.onPress();
    });
    await flushMicrotasks();

    expect(Alert.alert).toHaveBeenCalledWith(
      'Error',
      'Failed to deposit demo funds.',
    );

    act(() => {
      tree.unmount();
    });
  });
});
