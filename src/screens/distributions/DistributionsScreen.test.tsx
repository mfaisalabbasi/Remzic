import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Alert, Clipboard } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DistributionsScreen } from './DistributionsScreen';
import { useAuth } from '../../navigation/AuthContext';

const mockIsClaimed = jest.fn(async () => false);
const mockEncodeFunctionData = jest.fn(() => '0xclaimyieldcalldata');

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 20, bottom: 34, left: 0, right: 0 }),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock(
  '../../navigation/AuthContext',
  () => ({
    useAuth: jest.fn(),
  }),
  { virtual: true },
);

jest.mock('ethers', () => ({
  ethers: {
    id: jest.fn(
      (val: string) =>
        `0x${Buffer.from(val).toString('hex').padEnd(64, '0').slice(0, 64)}`,
    ),
    getAddress: jest.fn((addr: string) => addr),
    JsonRpcProvider: jest.fn().mockImplementation(() => ({})),
    Contract: jest.fn().mockImplementation(() => ({
      isClaimed: mockIsClaimed,
    })),
    Interface: jest.fn().mockImplementation(() => ({
      encodeFunctionData: mockEncodeFunctionData,
    })),
  },
}));

jest.mock(
  '../../components/distributions/DistributionsHeader',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      DistributionsHeader: ({ onBack }: { onBack: () => void }) => (
        <View>
          <Text>Distributions</Text>
          <TouchableOpacity onPress={onBack}>
            <Text>Go Back</Text>
          </TouchableOpacity>
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/distributions/DistributionsVaultSummary',
  () => {
    const ReactLocal = require('react');
    const { View, Text } = require('react-native');
    return {
      DistributionsVaultSummary: ({
        totalDistributed,
        totalRecords,
      }: {
        totalDistributed: number;
        totalRecords: number;
      }) => (
        <View>
          <Text>{`Total Distributed: ${totalDistributed}`}</Text>
          <Text>{`Total Records: ${totalRecords}`}</Text>
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/distributions/DistributionsPreferenceCard',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      DistributionsPreferenceCard: ({
        distributionMode,
        onSavePreference,
      }: {
        distributionMode: string;
        onSavePreference: (mode: 'OFF_CHAIN' | 'ON_CHAIN') => void;
      }) => (
        <View>
          <Text>{`Mode: ${distributionMode}`}</Text>
          <TouchableOpacity onPress={() => onSavePreference('ON_CHAIN')}>
            <Text>Switch To On-Chain</Text>
          </TouchableOpacity>
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/distributions/DistributionsList',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      DistributionsList: ({
        selectedTab,
        setSelectedTab,
        filteredDistributions,
        onOpenReceipt,
      }: {
        selectedTab: string;
        setSelectedTab: (tab: any) => void;
        filteredDistributions: any[];
        onOpenReceipt: (item: any) => void;
      }) => (
        <View>
          <Text>{`Selected Tab: ${selectedTab}`}</Text>
          <TouchableOpacity onPress={() => setSelectedTab('Paid')}>
            <Text>Tab Paid</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setSelectedTab('Upcoming')}>
            <Text>Tab Upcoming</Text>
          </TouchableOpacity>
          {filteredDistributions.map((item: any) => (
            <TouchableOpacity key={item.id} onPress={() => onOpenReceipt(item)}>
              <Text>{`${item.title} (${item.status}) - $${item.amount}`}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/distributions/DistributionReceiptModal',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      DistributionReceiptModal: ({
        visible,
        selectedItem,
        onCopyHash,
        onOpenWebViewClaim,
        onClose,
      }: any) =>
        !visible || !selectedItem ? null : (
          <View testID="receipt-modal">
            <Text>{`Receipt: ${selectedItem.title}`}</Text>
            <TouchableOpacity onPress={() => onCopyHash(selectedItem.txHash)}>
              <Text>Copy TX Hash</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => onOpenWebViewClaim(selectedItem)}>
              <Text>Claim Yield</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose}>
              <Text>Close Receipt</Text>
            </TouchableOpacity>
          </View>
        ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/distributions/DistributionClaimWebViewModal',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      DistributionClaimWebViewModal: ({
        visible,
        claimUrl,
        onWebViewMessage,
      }: any) =>
        !visible ? null : (
          <View testID="claim-webview-modal">
            <Text>{`Claim URL: ${claimUrl}`}</Text>
            <TouchableOpacity
              onPress={() =>
                onWebViewMessage({
                  nativeEvent: {
                    data: JSON.stringify({ type: 'CLAIM_SUCCESS' }),
                  },
                })
              }
            >
              <Text>Simulate Claim Success</Text>
            </TouchableOpacity>
          </View>
        ),
    };
  },
  { virtual: true },
);

const mockedUseAuth = useAuth as jest.Mock;
const mockedAsyncStorageGetItem = AsyncStorage.getItem as jest.Mock;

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
  });

describe('DistributionsScreen', () => {
  const fetchMock = jest.fn();
  const goBackMock = jest.fn();

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    (global as any).fetch = fetchMock;
    mockedUseAuth.mockReturnValue({ user: null });
    mockedAsyncStorageGetItem.mockResolvedValue(null);
    mockIsClaimed.mockResolvedValue(false);
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    Clipboard.setString = jest.fn();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('fetches distributions, computes paid total, switches tabs, copies tx hash, and claims yield via WebView', async () => {
    mockedAsyncStorageGetItem.mockResolvedValueOnce(
      '0x1234567890123456789012345678901234567890',
    );

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => [
        {
          id: 'dist-1',
          batchId: 'batch-101',
          productId: 'prod-a',
          trancheName: 'Al Hamdaniyah Vault — Senior',
          asset: { title: 'Al Hamdaniyah Vault', location: 'Jeddah' },
          period: '2026-10-01T00:00:00.000Z',
          amount: 250,
          status: 'READY',
          txHash: '0xtxhash101',
        },
        {
          id: 'dist-2',
          batchId: 'batch-100',
          asset: { title: 'Al Hamdaniyah Vault', location: 'Jeddah' },
          period: '2026-09-01T00:00:00.000Z',
          amount: 600,
          status: 'PAID',
          txHash: '0xtxhash100',
        },
      ],
    });

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <DistributionsScreen navigation={{ goBack: goBackMock }} />,
      );
    });
    await flushMicrotasks();

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:4000/api/distributions/my-distributions',
      expect.objectContaining({ method: 'GET' }),
    );
    expect(collectTexts(tree)).toContain('Total Distributed: 600');
    expect(collectTexts(tree)).toContain('Total Records: 2');
    expect(collectTexts(tree)).toContain('Al Hamdaniyah Vault (Ready) - $250');

    await act(async () => {
      findPressableByText(
        tree,
        'Al Hamdaniyah Vault (Ready) - $250',
      ).props.onPress();
    });
    expect(collectTexts(tree)).toContain('Receipt: Al Hamdaniyah Vault');

    await act(async () => {
      findPressableByText(tree, 'Copy TX Hash').props.onPress();
      jest.advanceTimersByTime(2500);
    });
    expect(Clipboard.setString).toHaveBeenCalledWith('0xtxhash101');

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        batchId: 'batch-101',
        productId: 'prod-a',
        account: '0x1234567890123456789012345678901234567890',
        amount: '250000000',
        proof: ['0xproof1'],
      }),
    });

    await act(async () => {
      await findPressableByText(tree, 'Claim Yield').props.onPress();
    });
    await flushMicrotasks();

    expect(mockEncodeFunctionData).toHaveBeenCalledWith(
      'claimYield',
      expect.arrayContaining([
        '0x1234567890123456789012345678901234567890',
        '250000000',
        ['0xproof1'],
      ]),
    );

    const claimUrlText = collectTexts(tree).find(t =>
      t.startsWith('Claim URL: '),
    );
    expect(claimUrlText).toContain(
      'http://localhost:3000/auth/sign?batchId=batch-101',
    );
    expect(claimUrlText).toContain('&productId=prod-a');
    expect(claimUrlText).toContain(
      '&walletAddress=0x1234567890123456789012345678901234567890',
    );

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => [],
    });

    await act(async () => {
      findPressableByText(tree, 'Simulate Claim Success').props.onPress();
    });
    await flushMicrotasks();

    expect(Alert.alert).toHaveBeenCalledWith(
      'Success',
      'On-chain yield claim & signature verified successfully!',
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);

    await act(async () => {
      findPressableByText(tree, 'Tab Paid').props.onPress();
    });
    expect(collectTexts(tree)).toContain('Selected Tab: Paid');

    await act(async () => {
      findPressableByText(tree, 'Go Back').props.onPress();
    });
    expect(goBackMock).toHaveBeenCalledTimes(1);

    act(() => {
      tree.unmount();
    });
  });

  it('updates distribution preference via PATCH /investors/profile', async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: true, json: async () => [] })
      .mockResolvedValueOnce({ ok: true, json: async () => ({}) });

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <DistributionsScreen navigation={{ goBack: goBackMock }} />,
      );
    });
    await flushMicrotasks();

    await act(async () => {
      await findPressableByText(tree, 'Switch To On-Chain').props.onPress();
    });
    await flushMicrotasks();

    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://localhost:4000/api/investors/profile',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ distributionMode: 'ON_CHAIN' }),
      }),
    );
    expect(Alert.alert).toHaveBeenCalledWith(
      'Success',
      'Yield distribution preference updated successfully!',
    );

    act(() => {
      tree.unmount();
    });
  });
});
