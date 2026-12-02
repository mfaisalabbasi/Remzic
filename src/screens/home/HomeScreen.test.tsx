import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Platform } from 'react-native';
import messaging from '@react-native-firebase/messaging';
import { HomeScreen } from './HomeScreen';
import { useAuth } from '../../navigation/AuthContext';
import { useHomeData } from '../../components/home/useHomeData';

const mockRequestPermission = jest.fn();
const mockGetToken = jest.fn();

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 20, bottom: 34, left: 0, right: 0 }),
}));

jest.mock(
  '@react-native-firebase/messaging',
  () => {
    const fn: any = jest.fn(() => ({
      requestPermission: mockRequestPermission,
      getToken: mockGetToken,
    }));
    fn.AuthorizationStatus = {
      AUTHORIZED: 1,
      PROVISIONAL: 2,
      DENIED: 0,
    };
    return {
      __esModule: true,
      default: fn,
    };
  },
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
  '../../components/home/useHomeData',
  () => ({
    useHomeData: jest.fn(),
  }),
  { virtual: true },
);

jest.mock(
  '../../components/home/HomeHeader',
  () => {
    const ReactLocal = require('react');
    const { View, Text } = require('react-native');
    return {
      HomeHeader: ({ userName }: { userName: string }) => (
        <View>
          <Text>{`Header User: ${userName}`}</Text>
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/home/PortfolioCard',
  () => {
    const ReactLocal = require('react');
    const { View, Text } = require('react-native');
    return {
      PortfolioCard: ({
        totalInvested,
        availableBalance,
      }: {
        totalInvested: number;
        availableBalance: number;
      }) => (
        <View>
          <Text>{`Invested: ${totalInvested} | Available: ${availableBalance}`}</Text>
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/home/QuickActionsGrid',
  () => {
    const ReactLocal = require('react');
    const { View, Text } = require('react-native');
    return {
      QuickActionsGrid: () => (
        <View>
          <Text>Quick Actions</Text>
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/home/FeaturedAssetCard',
  () => {
    const ReactLocal = require('react');
    const { View, Text } = require('react-native');
    return {
      FeaturedAssetCard: ({
        featuredAsset,
        fundedPercentage,
      }: {
        featuredAsset: any;
        fundedPercentage: number;
      }) => (
        <View>
          <Text>{`Featured: ${
            featuredAsset?.title ?? 'None'
          } (${fundedPercentage}%)`}</Text>
        </View>
      ),
    };
  },
  { virtual: true },
);

const mockedUseAuth = useAuth as jest.Mock;
const mockedUseHomeData = useHomeData as jest.Mock;

const defaultHomeData = {
  userName: 'Muhammad Faisal',
  isBalanceHidden: false,
  setIsBalanceHidden: jest.fn(),
  refreshing: false,
  loading: false,
  walletData: { address: '0x1234567890123456789012345678901234567890' },
  featuredAsset: { id: 'asset-1', title: 'Al Hamdaniyah Residences' },
  totalInvested: 15000,
  availableBalance: 2500,
  unitPrice: 100,
  tokenSupply: 5000,
  fundingTarget: 500000,
  fundingRaised: 375000,
  fundedPercentage: 75,
  onRefresh: jest.fn(),
};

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

const flushMicrotasks = () =>
  act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });

describe('HomeScreen', () => {
  const fetchMock = jest.fn();
  const navigateMock = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (global as any).fetch = fetchMock;
    mockedUseHomeData.mockReturnValue(defaultHomeData);
    mockRequestPermission.mockResolvedValue(1);
    mockGetToken.mockResolvedValue('fcm-test-token-123');
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) });
  });

  it('renders home sections, syncs FCM token for authenticated user, and navigates to Invest', async () => {
    mockedUseAuth.mockReturnValue({
      user: { id: 'user-42', name: 'Muhammad Faisal' },
    });

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <HomeScreen navigation={{ navigate: navigateMock }} />,
      );
    });
    await flushMicrotasks();

    expect(collectTexts(tree)).toContain('Header User: Muhammad Faisal');
    expect(collectTexts(tree)).toContain('Invested: 15000 | Available: 2500');
    expect(collectTexts(tree)).toContain('Featured RWA Assets');
    expect(collectTexts(tree)).toContain(
      'Featured: Al Hamdaniyah Residences (75%)',
    );

    expect(mockRequestPermission).toHaveBeenCalledTimes(1);
    expect(mockGetToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:4000/api/users/fcm-token',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          userId: 'user-42',
          fcmToken: 'fcm-test-token-123',
          device: Platform.OS,
        }),
      }),
    );

    act(() => {
      findByText(tree, 'View All →').props.onPress();
    });
    expect(navigateMock).toHaveBeenCalledWith('Invest');

    act(() => {
      tree.unmount();
    });
  });

  it('skips FCM token registration when no user is present', async () => {
    mockedUseAuth.mockReturnValue({ user: null });

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <HomeScreen navigation={{ navigate: navigateMock }} />,
      );
    });
    await flushMicrotasks();

    expect(mockRequestPermission).not.toHaveBeenCalled();
    expect(mockGetToken).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();

    act(() => {
      tree.unmount();
    });
  });
});
