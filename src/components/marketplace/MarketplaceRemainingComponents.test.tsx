import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Modal, Text, TextInput, TouchableOpacity } from 'react-native';
import { MarketplaceHeader } from './MarketplaceHeader';
import { MarketplaceSegmentAndFilter } from './MarketplaceSegmentAndFilter';
import { MarketplaceListingsContent } from './MarketplaceListingsContent';
import { MarketplaceModals } from './MarketplaceModals';
import { MarketplaceWebViewModal } from './MarketplaceWebViewModal';

jest.mock('react-native-svg', () => {
  const ReactLocal = require('react');
  const { View } = require('react-native');
  const MockSvg = (props: any) => <View {...props}>{props.children}</View>;
  return {
    __esModule: true,
    default: MockSvg,
    Svg: MockSvg,
    Path: (props: any) => <View {...props} />,
    Circle: (props: any) => <View {...props} />,
  };
});

jest.mock(
  'react-native-webview',
  () => {
    const ReactLocal = require('react');
    const { View, Text: RNText } = require('react-native');
    const MockWebView = (props: any) => (
      <View testID="enclave-webview">
        <RNText>{`Enclave WebView: ${props.source?.uri || ''}`}</RNText>
      </View>
    );
    return {
      __esModule: true,
      default: MockWebView,
    };
  },
  { virtual: true },
);

const getTextContent = (node: any): string => {
  const children = node.props?.children;
  if (children === undefined || children === null) return '';
  if (Array.isArray(children)) {
    return children
      .map(c =>
        typeof c === 'string' || typeof c === 'number' ? String(c) : '',
      )
      .join('');
  }
  return String(children);
};

const collectTexts = (tree: renderer.ReactTestRenderer): string[] => {
  return tree.root
    .findAllByType(Text)
    .map(getTextContent)
    .map(t => t.trim())
    .filter(Boolean);
};

const findTouchableByText = (
  tree: renderer.ReactTestRenderer,
  text: string,
  exact = false,
) => {
  const touchables = tree.root.findAllByType(TouchableOpacity);
  const match = touchables.find(btn =>
    btn.findAllByType(Text).some(t => {
      const content = getTextContent(t).trim();
      return exact ? content === text : content.includes(text);
    }),
  );
  if (!match) {
    throw new Error(
      `Could not find TouchableOpacity containing text: "${text}"`,
    );
  }
  return match;
};

describe('Marketplace Remaining Components', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('MarketplaceHeader and MarketplaceSegmentAndFilter handle actions, tabs, search, and categories', () => {
    const onOpenListModal = jest.fn();
    let headerTree!: renderer.ReactTestRenderer;

    act(() => {
      headerTree = renderer.create(
        <MarketplaceHeader topInset={20} onOpenListModal={onOpenListModal} />,
      );
    });
    expect(collectTexts(headerTree)).toContain('RWA Marketplace');
    act(() => {
      findTouchableByText(headerTree, 'List Asset').props.onPress();
    });
    expect(onOpenListModal).toHaveBeenCalledTimes(1);
    act(() => {
      headerTree.unmount();
    });

    const setMarketTab = jest.fn();
    const setSearchQuery = jest.fn();
    const setSelectedCategory = jest.fn();
    let filterTree!: renderer.ReactTestRenderer;

    act(() => {
      filterTree = renderer.create(
        <MarketplaceSegmentAndFilter
          marketTab="Buy"
          setMarketTab={setMarketTab}
          orderBookCount={3}
          myListingsCount={1}
          tradesCount={2}
          searchQuery=""
          setSearchQuery={setSearchQuery}
          selectedCategory="All"
          setSelectedCategory={setSelectedCategory}
          categories={['All', 'Residential', 'Commercial', 'Land']}
        />,
      );
    });

    const texts = collectTexts(filterTree);
    expect(texts).toContain('Order Book (3)');
    expect(texts).toContain('My Listings (1)');
    expect(texts).toContain('Trades (2)');

    act(() => {
      findTouchableByText(filterTree, 'My Listings (1)').props.onPress();
      findTouchableByText(filterTree, 'Commercial').props.onPress();
    });
    expect(setMarketTab).toHaveBeenCalledWith('Sell');
    expect(setSelectedCategory).toHaveBeenCalledWith('Commercial');

    const searchInput = filterTree.root.findByType(TextInput);
    act(() => {
      searchInput.props.onChangeText('Jeddah');
    });
    expect(setSearchQuery).toHaveBeenCalledWith('Jeddah');

    act(() => {
      filterTree.unmount();
    });
  });

  it('MarketplaceListingsContent renders Buy, Sell, and Trades tabs and actions', () => {
    const onExecuteOrder = jest.fn();
    const onCancelListing = jest.fn();
    const onSettleTrade = jest.fn();
    const onOpenDispute = jest.fn();

    const buyItem = {
      id: 'b-1',
      productId: 'p-1',
      trancheName: 'Alpha Tranche',
      asset: { title: 'Red Sea Plaza', location: 'Jeddah' },
      unitsForSale: 12,
      pricePerUnit: 500,
    };

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <MarketplaceListingsContent
          loading={false}
          marketTab="Buy"
          orderBookListings={[buyItem]}
          myListings={[]}
          visibleActiveTrades={[]}
          currentUserId="user-1"
          loadingIds={{}}
          onExecuteOrder={onExecuteOrder}
          onCancelListing={onCancelListing}
          onSettleTrade={onSettleTrade}
          onOpenDispute={onOpenDispute}
        />,
      );
    });

    expect(collectTexts(tree)).toContain('Red Sea Plaza');
    expect(collectTexts(tree)).toContain('Alpha Tranche');
    act(() => {
      findTouchableByText(tree, 'Execute').props.onPress();
    });
    expect(onExecuteOrder).toHaveBeenCalledWith(buyItem);

    act(() => {
      tree.update(
        <MarketplaceListingsContent
          loading={false}
          marketTab="Sell"
          orderBookListings={[]}
          myListings={[
            {
              id: 's-1',
              assetTitle: 'Al Hamdaniyah Plot',
              unitsForSale: 4,
              pricePerUnit: 800,
            },
          ]}
          visibleActiveTrades={[]}
          currentUserId="user-1"
          loadingIds={{}}
          onExecuteOrder={onExecuteOrder}
          onCancelListing={onCancelListing}
          onSettleTrade={onSettleTrade}
          onOpenDispute={onOpenDispute}
        />,
      );
    });
    act(() => {
      findTouchableByText(tree, 'Cancel', true).props.onPress();
    });
    expect(onCancelListing).toHaveBeenCalledWith('s-1');

    act(() => {
      tree.update(
        <MarketplaceListingsContent
          loading={false}
          marketTab="Trades"
          orderBookListings={[]}
          myListings={[]}
          visibleActiveTrades={[
            {
              id: 'tr-1',
              status: 'LOCKED',
              buyerId: 'user-1',
              assetTitle: 'Red Sea Plaza',
              totalPrice: 2000,
            },
          ]}
          currentUserId="user-1"
          loadingIds={{}}
          onExecuteOrder={onExecuteOrder}
          onCancelListing={onCancelListing}
          onSettleTrade={onSettleTrade}
          onOpenDispute={onOpenDispute}
        />,
      );
    });
    act(() => {
      findTouchableByText(tree, '✓ Confirm & Release').props.onPress();
      findTouchableByText(tree, 'Raise Dispute').props.onPress();
    });
    expect(onSettleTrade).toHaveBeenCalledWith('tr-1');
    expect(onOpenDispute).toHaveBeenCalledWith('tr-1');

    act(() => {
      tree.unmount();
    });
  });

  it('MarketplaceModals and MarketplaceWebViewModal handle routing, listing creation, and WebView messages', () => {
    const onConfirmOnChain = jest.fn();
    const onConfirmOffChain = jest.fn();
    const onCloseRoutingModal = jest.fn();
    const setSelectedAssetToSell = jest.fn();
    const setUnitsToSell = jest.fn();
    const setAskPricePerUnit = jest.fn();
    const onCreateListing = jest.fn();
    const onCloseListModal = jest.fn();

    const position = {
      id: 'pos-10',
      productId: 'prod-10',
      assetTitle: 'Jeddah Marina Tower',
      trancheName: 'Income Class A',
      quantity: 30,
      reservedUnits: 5,
    };

    let modalTree!: renderer.ReactTestRenderer;
    act(() => {
      modalTree = renderer.create(
        <MarketplaceModals
          orderToExecute={{ id: 'ord-1', assetTitle: 'Jeddah Marina Tower' }}
          onCloseRoutingModal={onCloseRoutingModal}
          onConfirmOnChain={onConfirmOnChain}
          onConfirmOffChain={onConfirmOffChain}
          isModalVisible={true}
          onCloseListModal={onCloseListModal}
          positions={[position]}
          selectedAssetToSell={position}
          setSelectedAssetToSell={setSelectedAssetToSell}
          unitsToSell="5"
          setUnitsToSell={setUnitsToSell}
          askPricePerUnit="1200"
          setAskPricePerUnit={setAskPricePerUnit}
          submittingListing={false}
          onCreateListing={onCreateListing}
        />,
      );
    });

    expect(collectTexts(modalTree)).toContain('Available: 25 (Owned: 30)');

    act(() => {
      findTouchableByText(
        modalTree,
        '⚡ On-Chain Atomic Settlement',
      ).props.onPress();
      findTouchableByText(
        modalTree,
        '🛡️ Off-Chain Escrow Vault',
      ).props.onPress();
      findTouchableByText(modalTree, 'Confirm Listing').props.onPress();
      findTouchableByText(modalTree, 'Cancel', true).props.onPress();
    });

    expect(onConfirmOnChain).toHaveBeenCalledTimes(1);
    expect(onConfirmOffChain).toHaveBeenCalledTimes(1);
    expect(onCreateListing).toHaveBeenCalledTimes(1);
    expect(onCloseListModal).toHaveBeenCalledTimes(1);

    act(() => {
      modalTree.unmount();
    });

    const onCloseWebView = jest.fn();
    const onMessage = jest.fn();
    let webViewTree!: renderer.ReactTestRenderer;

    act(() => {
      webViewTree = renderer.create(
        <MarketplaceWebViewModal
          webViewUrl="http://localhost:3000/auth/sign?listingId=123"
          topInset={20}
          onClose={onCloseWebView}
          onMessage={onMessage}
        />,
      );
    });

    expect(collectTexts(webViewTree)).toContain(
      'Enclave WebView: http://localhost:3000/auth/sign?listingId=123',
    );

    const webView = webViewTree.root.find(
      node => typeof node.props?.onMessage === 'function',
    );
    act(() => {
      webView.props.onMessage({
        nativeEvent: { data: JSON.stringify({ type: 'TX_SUCCESS' }) },
      });
      findTouchableByText(webViewTree, '← Back').props.onPress();
      webViewTree.root.findByType(Modal).props.onRequestClose();
    });

    expect(onMessage).toHaveBeenCalledTimes(1);
    expect(onCloseWebView).toHaveBeenCalledTimes(2);

    act(() => {
      webViewTree.unmount();
    });
  });
});
