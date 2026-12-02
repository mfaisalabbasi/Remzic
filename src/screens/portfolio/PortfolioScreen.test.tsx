import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Alert, Share } from 'react-native';
import { PortfolioScreen } from './PortfolioScreen';
import { investmentApi } from '../../services/api/investmentApi';
import { secondaryMarketApi } from '../../services/api/secondaryMarketApi';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 20, bottom: 34, left: 0, right: 0 }),
}));

jest.mock(
  '../../services/api/investmentApi',
  () => ({
    investmentApi: {
      getMyInvestments: jest.fn(),
      getLiveStatus: jest.fn(),
    },
  }),
  { virtual: true },
);

jest.mock(
  '../../services/api/secondaryMarketApi',
  () => ({
    secondaryMarketApi: {
      getMyPositions: jest.fn(),
    },
  }),
  { virtual: true },
);

jest.mock(
  '../../components/portfolio/PortfolioHeader',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      PortfolioHeader: ({
        onPressNotifications,
      }: {
        onPressNotifications: () => void;
      }) => (
        <View>
          <Text>Portfolio</Text>
          <TouchableOpacity onPress={onPressNotifications}>
            <Text>Notifications</Text>
          </TouchableOpacity>
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/portfolio/PortfolioSummaryCard',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      PortfolioSummaryCard: ({
        netAssetValue,
        onPressDeposit,
        onPressStatements,
      }: any) => (
        <View>
          <Text>{`NAV: $${netAssetValue}`}</Text>
          <TouchableOpacity onPress={onPressDeposit}>
            <Text>Deposit</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onPressStatements}>
            <Text>Statements</Text>
          </TouchableOpacity>
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/portfolio/PortfolioHoldingsList',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      PortfolioHoldingsList: ({
        investments,
        loading,
        onOpenHolding,
        onExploreMarketplace,
      }: any) => (
        <View>
          <Text>
            {loading
              ? 'Loading Holdings...'
              : `Holdings: ${investments.length}`}
          </Text>
          <TouchableOpacity onPress={onExploreMarketplace}>
            <Text>Explore Marketplace</Text>
          </TouchableOpacity>
          {investments.map((item: any, idx: number) => (
            <TouchableOpacity
              key={`${item.id || idx}-${item.source}`}
              onPress={() => onOpenHolding(item)}
            >
              <Text>{`${item.title} [${item.source}] - $${item.amount}`}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/portfolio/HoldingDetailsModal',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      HoldingDetailsModal: ({
        visible,
        selectedHolding,
        onClose,
        onDownloadDeed,
      }: any) =>
        !visible || !selectedHolding ? null : (
          <View>
            <Text>{`Detail: ${selectedHolding.title} (${selectedHolding.status})`}</Text>
            <TouchableOpacity onPress={onDownloadDeed}>
              <Text>Download Deed</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose}>
              <Text>Close Detail</Text>
            </TouchableOpacity>
          </View>
        ),
    };
  },
  { virtual: true },
);

const mockedGetMyInvestments = investmentApi.getMyInvestments as jest.Mock;
const mockedGetLiveStatus = investmentApi.getLiveStatus as jest.Mock;
const mockedGetMyPositions = secondaryMarketApi.getMyPositions as jest.Mock;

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

describe('PortfolioScreen', () => {
  const navigateMock = jest.fn();

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction' } as any);
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('merges primary and secondary holdings, computes NAV, inspects holding status, and shares deed', async () => {
    mockedGetMyInvestments.mockResolvedValueOnce([
      {
        id: 'inv-1',
        productId: 'prod-1',
        title: 'Al Hamdaniyah Residences',
        amount: 5000,
        status: 'PROCESSING',
        deedUrl: 'https://vault.remzik.io/deeds/inv-1.pdf',
      },
    ]);
    mockedGetMyPositions.mockResolvedValueOnce([
      {
        id: 'pos-1',
        productId: 'prod-2',
        asset: { title: 'Jeddah Tower Pool' },
        quantity: 20,
        unitPrice: 125,
      },
    ]);
    mockedGetLiveStatus.mockResolvedValueOnce({ status: 'CONFIRMED' });

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <PortfolioScreen
          navigation={{ navigate: navigateMock }}
          route={{ params: {} }}
        />,
      );
    });
    await flushMicrotasks();

    expect(collectTexts(tree)).toContain('Holdings: 2');
    expect(collectTexts(tree)).toContain('NAV: $7500');
    expect(collectTexts(tree)).toContain(
      'Al Hamdaniyah Residences [PRIMARY] - $5000',
    );
    expect(collectTexts(tree)).toContain(
      'Jeddah Tower Pool [SECONDARY] - $2500',
    );

    // Open holding details with live status refresh
    await act(async () => {
      await findPressableByText(
        tree,
        'Al Hamdaniyah Residences [PRIMARY] - $5000',
      ).props.onPress();
    });
    await flushMicrotasks();

    expect(mockedGetLiveStatus).toHaveBeenCalledWith('inv-1');
    expect(collectTexts(tree)).toContain(
      'Detail: Al Hamdaniyah Residences (CONFIRMED)',
    );

    // Trigger deed share after 800ms timer
    await act(async () => {
      findPressableByText(tree, 'Download Deed').props.onPress();
      jest.advanceTimersByTime(1000);
    });
    await flushMicrotasks();

    expect(Share.share).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Institutional Title Deed',
      }),
    );

    act(() => {
      findPressableByText(tree, 'Close Detail').props.onPress();
      findPressableByText(tree, 'Notifications').props.onPress();
      findPressableByText(tree, 'Deposit').props.onPress();
      findPressableByText(tree, 'Statements').props.onPress();
      findPressableByText(tree, 'Explore Marketplace').props.onPress();
    });

    expect(navigateMock).toHaveBeenCalledWith('Notifications');
    expect(navigateMock).toHaveBeenCalledWith('Deposit');
    expect(navigateMock).toHaveBeenCalledWith('Statements');
    expect(navigateMock).toHaveBeenCalledWith('Marketplace');

    act(() => {
      tree.unmount();
    });
  });

  it('shows sync alert when fetching investments fails', async () => {
    mockedGetMyInvestments.mockRejectedValueOnce(new Error('500 Server Error'));
    mockedGetMyPositions.mockResolvedValueOnce([]);

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <PortfolioScreen
          navigation={{ navigate: navigateMock }}
          route={{ params: {} }}
        />,
      );
    });
    await flushMicrotasks();

    expect(Alert.alert).toHaveBeenCalledWith(
      'Sync Error',
      'Could not fetch your live investments from server.',
    );

    act(() => {
      tree.unmount();
    });
  });
});
