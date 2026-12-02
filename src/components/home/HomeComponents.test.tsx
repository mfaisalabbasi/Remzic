import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Text, TouchableOpacity } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { HomeHeader } from './HomeHeader';
import { PortfolioCard } from './PortfolioCard';
import { QuickActionsGrid } from './QuickActionsGrid';
import { FeaturedAssetCard } from './FeaturedAssetCard';
import { useHomeData } from './useHomeData';
import { walletApi } from '../../services/api/walletApi';
import { investmentApi } from '../../services/api/investmentApi';
import { fetchApprovedAssets } from '../../services/api/asset';
import { secondaryMarketApi } from '../../services/api/secondaryMarketApi';

jest.mock('react-native-svg', () => {
  const ReactLocal = require('react');
  const { View } = require('react-native');
  const MockSvg = (props: any) => <View {...props}>{props.children}</View>;
  return {
    __esModule: true,
    default: MockSvg,
    Svg: MockSvg,
    Path: (props: any) => <View {...props} />,
  };
});

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock(
  '../../theme/colors',
  () => ({
    Colors: {
      accent: '#34D399',
    },
  }),
  { virtual: true },
);

jest.mock(
  '../../services/api/walletApi',
  () => ({
    walletApi: {
      getWalletData: jest.fn(),
    },
  }),
  { virtual: true },
);

jest.mock(
  '../../services/api/investmentApi',
  () => ({
    investmentApi: {
      getMyInvestments: jest.fn(),
    },
  }),
  { virtual: true },
);

jest.mock(
  '../../services/api/asset',
  () => ({
    fetchApprovedAssets: jest.fn(),
  }),
  { virtual: true },
);

jest.mock(
  '../../services/api/secondaryMarketApi',
  () => ({
    secondaryMarketApi: {
      getMe: jest.fn(),
    },
  }),
  { virtual: true },
);

const mockedGetWallet = walletApi.getWalletData as jest.Mock;
const mockedGetInvestments = investmentApi.getMyInvestments as jest.Mock;
const mockedFetchAssets = fetchApprovedAssets as jest.Mock;
const mockedGetMe = secondaryMarketApi.getMe as jest.Mock;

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
) => {
  const touchables = tree.root.findAllByType(TouchableOpacity);
  const match = touchables.find(btn =>
    btn.findAllByType(Text).some(t => getTextContent(t).includes(text)),
  );
  if (!match) {
    throw new Error(
      `Could not find TouchableOpacity containing text: "${text}"`,
    );
  }
  return match;
};

const flushMicrotasks = () =>
  act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });

describe('Home Components & useHomeData', () => {
  const sampleAsset: any = {
    id: 'asset-9988',
    title: 'Jeddah Waterfront Tower',
    location: 'Jeddah, Saudi Arabia',
    status: 'ACTIVE',
    expectedYield: 11.2,
    unitPrice: 500,
    tokenSupply: 2000,
    totalValue: 1000000,
    funded: 600000,
    overview: 'Prime waterfront commercial & hospitality RWA.',
    galleryImages: ['https://example.com/waterfront.jpg'],
    tokenAddress: '0xTokenAddress123',
    treasuryAddress: '0xTreasuryAddress123',
    products: [
      {
        id: 'prod-1',
        productName: 'Jeddah Waterfront Tower — Core Equity',
        offeringStatus: 'ACTIVE',
        unitPrice: 500,
        tokenSupply: 2000,
        targetRaise: 1000000,
        funded: 600000,
        expectedYield: 11.2,
      },
    ],
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('HomeHeader renders user greeting and navigates to SideMenu and Notifications', () => {
    const navigate = jest.fn();
    let tree!: renderer.ReactTestRenderer;

    act(() => {
      tree = renderer.create(
        <HomeHeader userName="Muhammad Faisal" navigation={{ navigate }} />,
      );
    });

    expect(collectTexts(tree)).toContain('Muhammad Faisal');

    const touchables = tree.root.findAllByType(TouchableOpacity);
    act(() => {
      touchables[0].props.onPress();
      touchables[1].props.onPress();
    });

    expect(navigate).toHaveBeenCalledWith('SideMenu');
    expect(navigate).toHaveBeenCalledWith('Notifications');

    act(() => {
      tree.unmount();
    });
  });

  it('PortfolioCard displays formatted balances and toggles visibility mask', () => {
    const setIsBalanceHidden = jest.fn();
    let tree!: renderer.ReactTestRenderer;

    act(() => {
      tree = renderer.create(
        <PortfolioCard
          walletData={{ availableBalance: 25000, totalEarned: 1850 } as any}
          loading={false}
          isBalanceHidden={false}
          setIsBalanceHidden={setIsBalanceHidden}
          totalInvested={10000}
          availableBalance={25000}
        />,
      );
    });

    const visibleTexts = collectTexts(tree);
    expect(visibleTexts).toContain('$25,000.00');
    expect(visibleTexts).toContain('$10,000');
    expect(visibleTexts).toContain('+$1,850');

    const toggleBtn = tree.root.findAllByType(TouchableOpacity)[0];
    act(() => {
      toggleBtn.props.onPress();
    });
    expect(setIsBalanceHidden).toHaveBeenCalledWith(true);

    act(() => {
      tree.update(
        <PortfolioCard
          walletData={{ availableBalance: 25000, totalEarned: 1850 } as any}
          loading={false}
          isBalanceHidden={true}
          setIsBalanceHidden={setIsBalanceHidden}
          totalInvested={10000}
          availableBalance={25000}
        />,
      );
    });

    expect(collectTexts(tree)).toContain('••••••••');

    act(() => {
      tree.unmount();
    });
  });

  it('QuickActionsGrid and FeaturedAssetCard trigger route navigation with payload', () => {
    const navigate = jest.fn();

    let actionsTree!: renderer.ReactTestRenderer;
    act(() => {
      actionsTree = renderer.create(
        <QuickActionsGrid navigation={{ navigate }} />,
      );
    });

    act(() => {
      findTouchableByText(actionsTree, 'Invest').props.onPress();
      findTouchableByText(actionsTree, 'Deposit').props.onPress();
      findTouchableByText(actionsTree, 'Withdraw').props.onPress();
      findTouchableByText(actionsTree, 'Market').props.onPress();
    });

    expect(navigate).toHaveBeenCalledWith('Invest');
    expect(navigate).toHaveBeenCalledWith('Wallet');
    expect(navigate).toHaveBeenCalledWith('Marketplace');
    actionsTree.unmount();

    navigate.mockClear();
    let cardTree!: renderer.ReactTestRenderer;
    act(() => {
      cardTree = renderer.create(
        <FeaturedAssetCard
          loading={false}
          featuredAsset={sampleAsset}
          fundedPercentage={60}
          unitPrice={500}
          tokenSupply={2000}
          fundingTarget={1000000}
          fundingRaised={600000}
          navigation={{ navigate }}
        />,
      );
    });

    const cardTexts = collectTexts(cardTree);
    expect(cardTexts).toContain('Jeddah Waterfront Tower');
    expect(cardTexts).toContain('60% Funded');
    expect(cardTexts).toContain('11.2% expected yield');
    expect(cardTexts).toContain('Min. $500');

    act(() => {
      findTouchableByText(cardTree, 'Jeddah Waterfront Tower').props.onPress();
    });

    expect(navigate).toHaveBeenCalledWith(
      'AssetDetails',
      expect.objectContaining({
        productId: 'prod-1',
        property: expect.objectContaining({
          id: 'asset-9988',
          trancheName: 'Core Equity',
          unitPrice: 500,
        }),
      }),
    );

    cardTree.unmount();
  });

  it('useHomeData loads wallet, investments, and featured asset and computes totals', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(
      JSON.stringify({ name: 'Muhammad Faisal' }),
    );
    mockedGetWallet.mockResolvedValueOnce({
      availableBalance: 42000,
      totalEarned: 3100,
    });
    mockedGetInvestments.mockResolvedValueOnce([
      { amount: 15000 },
      { amount: 5000 },
    ]);
    mockedFetchAssets.mockResolvedValueOnce([sampleAsset]);
    mockedGetMe.mockResolvedValueOnce({ name: 'Muhammad Faisal' });

    let state!: ReturnType<typeof useHomeData>;
    const Probe = ({ user }: { user: any }) => {
      state = useHomeData(user);
      return null;
    };

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Probe user={null} />);
    });
    await flushMicrotasks();

    expect(state.userName).toBe('Muhammad Faisal');
    expect(state.availableBalance).toBe(42000);
    expect(state.totalInvested).toBe(20000);
    expect(state.featuredAsset?.id).toBe('asset-9988');
    expect(state.fundedPercentage).toBe(60);

    act(() => {
      tree.unmount();
    });
  });
});
