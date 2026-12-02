import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MarketplaceScreen } from './MarketplaceScreen';
import { secondaryMarketApi } from '../../services/api/secondaryMarketApi';
import { useAuth } from '../../navigation/AuthContext';

const mockEncodeFunctionData = jest.fn(() => '0xencodedcalldata');

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 20, bottom: 34, left: 0, right: 0 }),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock(
  '../../config/constant',
  () => ({
    CONFIG: {
      API_URL: 'http://localhost:4000/api',
      FRONTEND_URL: 'http://localhost:3000',
      MARKETPLACE_ADDRESS: '0x959922bE3CAee4b8Cd9a407cc3ac1C251C2007B1',
      STABLECOIN_ADDRESS: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
      TARGET_CHAIN_ID: 31337,
    },
  }),
  { virtual: true },
);

jest.mock(
  '../../navigation/AuthContext',
  () => ({
    useAuth: jest.fn(),
  }),
  { virtual: true },
);

jest.mock(
  '../../services/api/secondaryMarketApi',
  () => ({
    secondaryMarketApi: {
      getAllListings: jest.fn(),
      getMyPositions: jest.fn(),
      getActiveTrades: jest.fn(),
      getMe: jest.fn(),
      prepareListing: jest.fn(),
      confirmListing: jest.fn(),
      deleteListing: jest.fn(),
      createTradeIntent: jest.fn(),
      executeOffChainTrade: jest.fn(),
      submitTxHash: jest.fn(),
      settleTrade: jest.fn(),
      raiseDispute: jest.fn(),
      cancelTradeIntent: jest.fn(),
    },
  }),
  { virtual: true },
);

jest.mock('ethers', () => ({
  ethers: {
    parseUnits: jest.fn((val: string, decimals: number) =>
      BigInt(Math.round(Number(val) * 10 ** decimals)),
    ),
    Interface: jest.fn().mockImplementation(() => ({
      encodeFunctionData: mockEncodeFunctionData,
    })),
  },
}));

jest.mock(
  '../../components/marketplace/MarketplaceHeader',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      MarketplaceHeader: ({
        onOpenListModal,
      }: {
        onOpenListModal: () => void;
      }) => (
        <View>
          <Text>Marketplace</Text>
          <TouchableOpacity onPress={onOpenListModal}>
            <Text>Open List Modal</Text>
          </TouchableOpacity>
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/marketplace/MarketplaceSegmentAndFilter',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      MarketplaceSegmentAndFilter: ({
        marketTab,
        setMarketTab,
        orderBookCount,
        tradesCount,
      }: any) => (
        <View>
          <Text>{`Tab: ${marketTab} | OrderBook: ${orderBookCount} | Trades: ${tradesCount}`}</Text>
          <TouchableOpacity onPress={() => setMarketTab('Buy')}>
            <Text>Tab Buy</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setMarketTab('Sell')}>
            <Text>Tab Sell</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setMarketTab('Trades')}>
            <Text>Tab Trades</Text>
          </TouchableOpacity>
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/marketplace/MarketplaceListingsContent',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      MarketplaceListingsContent: ({
        loading,
        marketTab,
        orderBookListings,
        visibleActiveTrades,
        onExecuteOrder,
        onSettleTrade,
      }: any) => (
        <View>
          <Text>
            {loading ? 'Loading Market...' : `Content Tab: ${marketTab}`}
          </Text>
          {orderBookListings.map((item: any) => (
            <TouchableOpacity
              key={item.id}
              onPress={() => onExecuteOrder(item)}
            >
              <Text>{`Buy Listing: ${item.asset?.title || item.title}`}</Text>
            </TouchableOpacity>
          ))}
          {visibleActiveTrades.map((trade: any) => (
            <TouchableOpacity
              key={trade.id}
              onPress={() => onSettleTrade(trade.id)}
            >
              <Text>{`Settle Trade: ${trade.id}`}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/marketplace/MarketplaceModals',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      MarketplaceModals: ({
        orderToExecute,
        onConfirmOffChain,
        isModalVisible,
        positions,
        setSelectedAssetToSell,
        setUnitsToSell,
        setAskPricePerUnit,
        onCreateListing,
      }: any) => (
        <View>
          {orderToExecute ? (
            <View>
              <Text>{`Execute Order: ${orderToExecute.id}`}</Text>
              <TouchableOpacity onPress={onConfirmOffChain}>
                <Text>Confirm Off-Chain</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          {isModalVisible ? (
            <View>
              <Text>List Position Modal</Text>
              <TouchableOpacity
                onPress={() => {
                  if (positions[0]) setSelectedAssetToSell(positions[0]);
                  setUnitsToSell('10');
                  setAskPricePerUnit('25');
                }}
              >
                <Text>Fill Listing Form</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onCreateListing}>
                <Text>Submit Listing</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/marketplace/MarketplaceWebViewModal',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      MarketplaceWebViewModal: ({ webViewUrl, onMessage }: any) =>
        !webViewUrl ? null : (
          <View>
            <Text>{`Market Sign URL: ${webViewUrl}`}</Text>
            <TouchableOpacity
              onPress={() =>
                onMessage({
                  nativeEvent: {
                    data: JSON.stringify({
                      type: 'TX_SUCCESS',
                      txHash: `0x${'b'.repeat(64)}`,
                    }),
                  },
                })
              }
            >
              <Text>Complete Listing TX</Text>
            </TouchableOpacity>
          </View>
        ),
    };
  },
  { virtual: true },
);

const mockedApi = secondaryMarketApi as jest.Mocked<typeof secondaryMarketApi>;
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
    await Promise.resolve();
  });

describe('MarketplaceScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseAuth.mockReturnValue({
      user: {
        id: 'user-1',
        walletAddress: '0x1234567890123456789012345678901234567890',
      },
    });
    mockedAsyncStorageGetItem.mockResolvedValue(null);
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _msg, buttons) => {
      const confirmBtn = buttons?.find(b => b.text === 'Confirm & Release');
      if (confirmBtn?.onPress) {
        void confirmBtn.onPress();
      }
    });
  });

  it('loads market data, executes off-chain escrow trade, and settles an active trade', async () => {
    mockedApi.getAllListings.mockResolvedValue([
      {
        id: 'lst-1',
        sellerId: 'seller-other',
        productId: 'prod-1',
        asset: { title: 'Jeddah Tower Pool', type: 'Commercial' },
        unitsForSale: 5,
        pricePerUnit: 100,
      },
    ] as any);
    mockedApi.getMyPositions.mockResolvedValue([
      {
        id: 'pos-1',
        assetId: 'asset-1',
        productId: 'prod-1',
        quantity: 50,
        reservedUnits: 0,
        tokenAddress: '0x2222222222222222222222222222222222222222',
      },
    ] as any);
    mockedApi.getActiveTrades.mockResolvedValue([
      { id: 'trade-9', status: 'LOCKED' },
    ] as any);
    mockedApi.getMe.mockResolvedValue({ id: 'user-1' } as any);
    mockedApi.executeOffChainTrade.mockResolvedValue({} as any);
    mockedApi.settleTrade.mockResolvedValue({} as any);

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<MarketplaceScreen navigation={{}} />);
    });
    await flushMicrotasks();

    expect(collectTexts(tree)).toContain('Tab: Buy | OrderBook: 1 | Trades: 1');
    expect(collectTexts(tree)).toContain('Buy Listing: Jeddah Tower Pool');

    // Execute off-chain trade
    await act(async () => {
      findPressableByText(
        tree,
        'Buy Listing: Jeddah Tower Pool',
      ).props.onPress();
    });
    await act(async () => {
      await findPressableByText(tree, 'Confirm Off-Chain').props.onPress();
    });
    await flushMicrotasks();

    expect(mockedApi.executeOffChainTrade).toHaveBeenCalledWith('lst-1', {
      productId: 'prod-1',
    });
    expect(Alert.alert).toHaveBeenCalledWith(
      'Success',
      'Intent created! Funds locked in Remzik Escrow.',
    );
    expect(collectTexts(tree)).toContain(
      'Tab: Trades | OrderBook: 1 | Trades: 1',
    );

    // Settle active trade
    await act(async () => {
      await findPressableByText(tree, 'Settle Trade: trade-9').props.onPress();
    });
    await flushMicrotasks();

    expect(mockedApi.settleTrade).toHaveBeenCalledWith('trade-9');
    expect(Alert.alert).toHaveBeenCalledWith(
      'Success',
      'Trade finalized and funds released.',
    );

    act(() => {
      tree.unmount();
    });
  });

  it('prepares an on-chain listing, opens WebView signing URL, and confirms on TX_SUCCESS', async () => {
    mockedApi.getAllListings.mockResolvedValue([] as any);
    mockedApi.getMyPositions.mockResolvedValue([
      {
        id: 'pos-1',
        assetId: 'asset-1',
        productId: 'prod-1',
        quantity: 50,
        reservedUnits: 0,
        tokenAddress: '0x2222222222222222222222222222222222222222',
      },
    ] as any);
    mockedApi.getActiveTrades.mockResolvedValue([] as any);
    mockedApi.getMe.mockResolvedValue({ id: 'user-1' } as any);
    mockedApi.prepareListing.mockResolvedValue({
      listingId: 'lst-new-1',
      productId: 'prod-1',
      tokenAddress: '0x2222222222222222222222222222222222222222',
    } as any);
    mockedApi.confirmListing.mockResolvedValue({} as any);

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<MarketplaceScreen navigation={{}} />);
    });
    await flushMicrotasks();

    act(() => {
      findPressableByText(tree, 'Open List Modal').props.onPress();
    });
    act(() => {
      findPressableByText(tree, 'Fill Listing Form').props.onPress();
    });
    await act(async () => {
      await findPressableByText(tree, 'Submit Listing').props.onPress();
    });
    await flushMicrotasks();

    expect(mockedApi.prepareListing).toHaveBeenCalledWith({
      assetId: 'asset-1',
      productId: 'prod-1',
      unitsForSale: 10,
      pricePerUnit: 25,
    });

    const signUrlText = collectTexts(tree).find(t =>
      t.startsWith('Market Sign URL: '),
    );
    expect(signUrlText).toContain(
      'http://localhost:3000/auth/sign?listingId=lst-new-1',
    );
    expect(signUrlText).toContain(
      '&walletAddress=0x1234567890123456789012345678901234567890',
    );

    await act(async () => {
      await findPressableByText(tree, 'Complete Listing TX').props.onPress();
    });
    await flushMicrotasks();

    expect(mockedApi.confirmListing).toHaveBeenCalledWith({
      listingId: 'lst-new-1',
      txHash: `0x${'b'.repeat(64)}`,
    });
    expect(Alert.alert).toHaveBeenCalledWith(
      'Success',
      'Listing successfully activated on order book!',
    );

    act(() => {
      tree.unmount();
    });
  });
});
