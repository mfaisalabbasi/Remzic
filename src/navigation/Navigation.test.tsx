import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppNavigator } from './AppNavigator';
import { AuthProvider, useAuth } from './AuthContext';
import { AuthNavigator } from './AuthNavigator';
import { MainTabs } from './MainTabs';
import { secondaryMarketApi } from '../services/api/secondaryMarketApi';

const mockRequestPermission = jest.fn();
const mockGetToken = jest.fn();
const mockRegisterDeviceForRemoteMessages = jest.fn();

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 20, bottom: 34, left: 0, right: 0 }),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock(
  '@react-native-firebase/messaging',
  () => {
    const fn: any = jest.fn(() => ({
      requestPermission: mockRequestPermission,
      getToken: mockGetToken,
      isDeviceRegisteredForRemoteMessages: true,
      registerDeviceForRemoteMessages: mockRegisterDeviceForRemoteMessages,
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
  '../services/api/secondaryMarketApi',
  () => ({
    secondaryMarketApi: {
      getMe: jest.fn(),
    },
  }),
  { virtual: true },
);

jest.mock('@react-navigation/native', () => {
  const ReactLocal = require('react');
  return {
    NavigationContainer: ({ children }: { children: React.ReactNode }) => (
      <ReactLocal.Fragment>{children}</ReactLocal.Fragment>
    ),
  };
});

jest.mock('@react-navigation/native-stack', () => {
  const ReactLocal = require('react');
  return {
    createNativeStackNavigator: () => ({
      Navigator: ({
        initialRouteName,
        children,
      }: {
        initialRouteName?: string;
        children: React.ReactNode;
      }) => {
        const screens = ReactLocal.Children.toArray(children) as any[];
        const target =
          screens.find(s => s.props?.name === initialRouteName) || screens[0];
        if (!target) return null;
        const Comp = target.props.component;
        return (
          <Comp
            navigation={{
              navigate: jest.fn(),
              replace: jest.fn(),
              goBack: jest.fn(),
            }}
            route={{ params: {} }}
          />
        );
      },
      Screen: ({ component: Component }: { component: any }) => <Component />,
    }),
  };
});

jest.mock('@react-navigation/bottom-tabs', () => {
  const ReactLocal = require('react');
  const { View, Text: RNText } = require('react-native');
  return {
    createBottomTabNavigator: () => ({
      Navigator: ({ children }: { children: React.ReactNode }) => {
        const screens = ReactLocal.Children.toArray(children) as any[];
        return (
          <View>
            {screens.map(s => {
              const Comp = s.props.component;
              const label = s.props.options?.tabBarLabel || s.props.name;
              const icon = s.props.options?.tabBarIcon?.({
                focused: s.props.name === 'Home',
              });
              return (
                <View key={s.props.name}>
                  <RNText>{`Tab: ${label}`}</RNText>
                  {icon}
                  <Comp
                    navigation={{ navigate: jest.fn() }}
                    route={{ params: {} }}
                  />
                </View>
              );
            })}
          </View>
        );
      },
      Screen: ({ component: Component }: { component: any }) => <Component />,
    }),
  };
});

const createScreenStub = (label: string) => () => {
  const ReactLocal = require('react');
  const { Text: RNText } = require('react-native');
  return <RNText>{label}</RNText>;
};

jest.mock('../screens/auth/WelcomScreen', () => ({
  WelcomeScreen: createScreenStub('WelcomeScreen Stub'),
}));
jest.mock('../screens/auth/OnboardingCarousel', () => ({
  OnboardingCarousel: createScreenStub('OnboardingCarousel Stub'),
}));
jest.mock('../screens/auth/Login', () => ({
  LoginScreen: createScreenStub('LoginScreen Stub'),
}));
jest.mock('../screens/home/HomeScreen', () => ({
  HomeScreen: createScreenStub('HomeScreen Stub'),
}));
jest.mock('../screens/investment/InvestScreen', () => ({
  InvestScreen: createScreenStub('InvestScreen Stub'),
}));
jest.mock('../screens/portfolio/PortfolioScreen', () => ({
  PortfolioScreen: createScreenStub('PortfolioScreen Stub'),
}));
jest.mock('../screens/wallet/WalletScreen', () => ({
  WalletScreen: createScreenStub('WalletScreen Stub'),
}));
jest.mock('../screens/marketplace/MarketplaceScreen', () => ({
  MarketplaceScreen: createScreenStub('MarketplaceScreen Stub'),
}));
jest.mock('../screens/assets/AssetDetails', () => ({
  AssetDetails: createScreenStub('AssetDetails Stub'),
}));
jest.mock('../screens/investment/InvestmentFlowScreen', () => ({
  InvestmentFlowScreen: createScreenStub('InvestmentFlowScreen Stub'),
}));
jest.mock('../screens/distributions/DistributionsScreen', () => ({
  DistributionsScreen: createScreenStub('DistributionsScreen Stub'),
}));
jest.mock('../screens/MoreSetting/NotificationsScreen', () => ({
  NotificationsScreen: createScreenStub('NotificationsScreen Stub'),
}));
jest.mock('../screens/MoreSetting/ProfileScreen', () => ({
  ProfileScreen: createScreenStub('ProfileScreen Stub'),
}));
jest.mock('../screens/MoreSetting/WalletRecoveryScreen', () => ({
  WalletRecoveryScreen: createScreenStub('WalletRecoveryScreen Stub'),
}));
jest.mock('../screens/MoreSetting/SideMenuDrawer', () => ({
  SideMenuDrawer: createScreenStub('SideMenuDrawer Stub'),
}));

const mockedGetItem = AsyncStorage.getItem as jest.Mock;
const mockedSetItem = AsyncStorage.setItem as jest.Mock;
const mockedRemoveItem = AsyncStorage.removeItem as jest.Mock;
const mockedGetMe = secondaryMarketApi.getMe as jest.Mock;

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

const flushMicrotasks = () =>
  act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });

const AuthConsumerProbe = () => {
  const auth = useAuth();
  return (
    <View>
      <Text>{`Auth: ${String(auth.isAuthenticated)} | Loading: ${String(
        auth.isLoading,
      )} | User: ${auth.user?.id || 'none'} | Wallet: ${
        auth.user?.walletAddress || 'none'
      }`}</Text>
      <Text
        onPress={() =>
          void auth.login(
            'jwt-token-123',
            '0xABCDEF1234567890123456789012345678901234',
          )
        }
      >
        Trigger Login
      </Text>
      <Text
        onPress={() =>
          void auth.updateWalletAddress(
            '0x9999999999999999999999999999999999999999',
          )
        }
      >
        Trigger Update Wallet
      </Text>
      <Text onPress={() => void auth.logout()}>Trigger Logout</Text>
    </View>
  );
};

describe('Navigation & AuthContext', () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (global as any).fetch = fetchMock;
    mockedGetItem.mockResolvedValue(null);
    mockedSetItem.mockResolvedValue(undefined);
    mockedRemoveItem.mockResolvedValue(undefined);
    mockRequestPermission.mockResolvedValue(1);
    mockGetToken.mockResolvedValue('fcm-nav-token');
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) });
  });

  it('handles login, wallet update, FCM sync, and logout in AuthContext', async () => {
    mockedGetMe.mockResolvedValueOnce({
      id: 'user-77',
      email: 'faisal@remzik.app',
    });

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <AuthProvider>
          <AuthConsumerProbe />
        </AuthProvider>,
      );
    });
    await flushMicrotasks();

    expect(collectTexts(tree)).toContain(
      'Auth: false | Loading: false | User: none | Wallet: none',
    );

    const loginBtn = tree.root.findAll(
      n => n.props?.children === 'Trigger Login',
    )[0];
    await act(async () => {
      await loginBtn.props.onPress();
    });
    await flushMicrotasks();

    expect(mockedSetItem).toHaveBeenCalledWith('accessToken', 'jwt-token-123');
    expect(mockedSetItem).toHaveBeenCalledWith(
      'cached_walletAddress',
      '0xabcdef1234567890123456789012345678901234',
    );
    expect(collectTexts(tree)).toContain(
      'Auth: true | Loading: false | User: user-77 | Wallet: 0xabcdef1234567890123456789012345678901234',
    );
    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:4000/api/users/fcm-token',
      expect.objectContaining({ method: 'POST' }),
    );

    const updateWalletBtn = tree.root.findAll(
      n => n.props?.children === 'Trigger Update Wallet',
    )[0];
    await act(async () => {
      await updateWalletBtn.props.onPress();
    });
    expect(collectTexts(tree)).toContain(
      'Auth: true | Loading: false | User: user-77 | Wallet: 0x9999999999999999999999999999999999999999',
    );

    const logoutBtn = tree.root.findAll(
      n => n.props?.children === 'Trigger Logout',
    )[0];
    await act(async () => {
      await logoutBtn.props.onPress();
    });
    expect(mockedRemoveItem).toHaveBeenCalledWith('accessToken');
    expect(collectTexts(tree)).toContain(
      'Auth: false | Loading: false | User: none | Wallet: none',
    );

    act(() => {
      tree.unmount();
    });
  });

  it('renders AuthNavigator initial screen and MainTabs screens', async () => {
    let authTree!: renderer.ReactTestRenderer;
    await act(async () => {
      authTree = renderer.create(<AuthNavigator />);
    });
    expect(collectTexts(authTree)).toContain('WelcomeScreen Stub');
    act(() => {
      authTree.unmount();
    });

    let tabsTree!: renderer.ReactTestRenderer;
    await act(async () => {
      tabsTree = renderer.create(<MainTabs />);
    });
    const tabTexts = collectTexts(tabsTree);
    expect(tabTexts).toContain('HomeScreen Stub');
    expect(tabTexts).toContain('InvestScreen Stub');
    expect(tabTexts).toContain('PortfolioScreen Stub');
    expect(tabTexts).toContain('WalletScreen Stub');
    expect(tabTexts).toContain('MarketplaceScreen Stub');
    act(() => {
      tabsTree.unmount();
    });
  });

  it('renders AppNavigator unauthenticated flow when no session is stored', async () => {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<AppNavigator />);
    });
    await flushMicrotasks();

    expect(collectTexts(tree)).toContain('WelcomeScreen Stub');

    act(() => {
      tree.unmount();
    });
  });
});
