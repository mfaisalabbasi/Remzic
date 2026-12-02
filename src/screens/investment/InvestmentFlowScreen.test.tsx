import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Alert } from 'react-native';
import { InvestmentFlowScreen } from './InvestmentFlowScreen';
import { investmentApi } from '../../services/api/investmentApi';
import { walletApi } from '../../services/api/walletApi';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 20, bottom: 34, left: 0, right: 0 }),
}));

jest.mock(
  '../../services/api/investmentApi',
  () => ({
    investmentApi: {
      createInvestment: jest.fn(),
      createInvestmentIntent: jest.fn(),
      getLiveStatus: jest.fn(),
      verifyInvestmentTransaction: jest.fn(),
      failInvestmentIntent: jest.fn(),
    },
  }),
  { virtual: true },
);

jest.mock(
  '../../services/api/walletApi',
  () => ({
    walletApi: {
      getPrivyToken: jest.fn(),
    },
  }),
  { virtual: true },
);

jest.mock(
  '../../components/investment/InvestmentHeader',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      InvestmentHeader: ({ onBack }: { onBack: () => void }) => (
        <View>
          <Text>Investment Header</Text>
          <TouchableOpacity onPress={onBack}>
            <Text>Back</Text>
          </TouchableOpacity>
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/investment/InvestmentPropertyCard',
  () => {
    const ReactLocal = require('react');
    const { View, Text } = require('react-native');
    return {
      InvestmentPropertyCard: ({ property }: { property: any }) => (
        <View>
          <Text>{`Property: ${property.title} ($${property.unitPrice})`}</Text>
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/investment/InvestmentFormCard',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      InvestmentFormCard: ({
        settlementMode,
        setSettlementMode,
        numericAmount,
        estimatedTokens,
      }: any) => (
        <View>
          <Text>{`Mode: ${settlementMode} | Amount: ${numericAmount} | Tokens: ${estimatedTokens}`}</Text>
          <TouchableOpacity onPress={() => setSettlementMode('ON_CHAIN')}>
            <Text>Select On-Chain</Text>
          </TouchableOpacity>
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/investment/InvestmentStatusView',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      InvestmentStatusView: ({
        flowState,
        statusMessage,
        onNavigateHome,
        onRetry,
      }: any) => (
        <View>
          <Text>{`Status: ${flowState} - ${statusMessage}`}</Text>
          <TouchableOpacity onPress={onNavigateHome}>
            <Text>Go Home</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onRetry}>
            <Text>Retry</Text>
          </TouchableOpacity>
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/investment/InvestmentSigningModal',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      InvestmentSigningModal: ({ isVisible, webViewUrl, onMessage }: any) =>
        !isVisible ? null : (
          <View>
            <Text>{`Signing URL: ${webViewUrl}`}</Text>
            <TouchableOpacity
              onPress={() =>
                onMessage({
                  nativeEvent: {
                    data: JSON.stringify({
                      type: 'TX_SUCCESS',
                      txHash: `0x${'a'.repeat(64)}`,
                    }),
                  },
                })
              }
            >
              <Text>Emit TX Success</Text>
            </TouchableOpacity>
          </View>
        ),
    };
  },
  { virtual: true },
);

const mockedCreateInvestment = investmentApi.createInvestment as jest.Mock;
const mockedCreateIntent = investmentApi.createInvestmentIntent as jest.Mock;
const mockedGetLiveStatus = investmentApi.getLiveStatus as jest.Mock;
const mockedVerifyTx = investmentApi.verifyInvestmentTransaction as jest.Mock;
const mockedGetPrivyToken = walletApi.getPrivyToken as jest.Mock;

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

describe('InvestmentFlowScreen', () => {
  const navigateMock = jest.fn();
  const goBackMock = jest.fn();
  const navigation = { navigate: navigateMock, goBack: goBackMock };

  const route = {
    params: {
      property: {
        id: 'asset-99',
        title: 'Jeddah Tower',
        unitPrice: 100,
        expectedYield: 0.1,
      },
      productId: 'prod-99',
      tokenCount: 3,
    },
  };

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('completes an off-chain investment and polls until CONFIRMED', async () => {
    mockedCreateInvestment.mockResolvedValueOnce({
      id: 'inv-off-1',
      status: 'PROCESSING',
    });
    mockedGetLiveStatus.mockResolvedValueOnce({ status: 'CONFIRMED' });

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <InvestmentFlowScreen navigation={navigation} route={route} />,
      );
    });

    expect(collectTexts(tree)).toContain(
      'Mode: OFF_CHAIN | Amount: 300 | Tokens: 3.00',
    );

    await act(async () => {
      await findPressableByText(
        tree,
        'Confirm & Deploy Capital',
      ).props.onPress();
    });
    await flushMicrotasks();

    expect(mockedCreateInvestment).toHaveBeenCalledWith({
      assetId: 'asset-99',
      productId: 'prod-99',
      amount: 300,
      settlementMode: 'OFF_CHAIN',
    });
    expect(collectTexts(tree)).toContain(
      'Status: CONFIRMED - Your investment has been confirmed by Remzik.',
    );

    act(() => {
      tree.unmount();
    });
  });

  it('creates an on-chain intent, opens signing modal, verifies TX_SUCCESS, and confirms', async () => {
    mockedCreateIntent.mockResolvedValueOnce({
      investmentId: 'inv-on-1',
      productId: 'prod-99',
      expectedWalletAddress: '0x1234567890123456789012345678901234567890',
      txPayload: {
        to: '0x959922bE3CAee4b8Cd9a407cc3ac1C251C2007B1',
        data: '0xabcdef',
        value: '0x0',
        chainId: 31337,
      },
    });
    mockedGetPrivyToken.mockResolvedValueOnce({
      privyCustomToken: 'privy-jwt-token',
      walletAddress: '0x1234567890123456789012345678901234567890',
    });
    mockedVerifyTx.mockResolvedValueOnce({});
    mockedGetLiveStatus.mockResolvedValueOnce({ status: 'CONFIRMED' });

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <InvestmentFlowScreen navigation={navigation} route={route} />,
      );
    });

    act(() => {
      findPressableByText(tree, 'Select On-Chain').props.onPress();
    });

    await act(async () => {
      await findPressableByText(
        tree,
        'Confirm & Deploy Capital',
      ).props.onPress();
    });
    await flushMicrotasks();

    const signingUrlText = collectTexts(tree).find(t =>
      t.startsWith('Signing URL: '),
    );
    expect(signingUrlText).toContain('investmentId=inv-on-1');
    expect(signingUrlText).toContain('token=privy-jwt-token');

    await act(async () => {
      await findPressableByText(tree, 'Emit TX Success').props.onPress();
    });
    await flushMicrotasks();

    expect(mockedVerifyTx).toHaveBeenCalledWith(
      'inv-on-1',
      `0x${'a'.repeat(64)}`,
    );
    expect(collectTexts(tree)).toContain(
      'Status: CONFIRMED - Your investment has been confirmed by Remzik.',
    );

    act(() => {
      tree.unmount();
    });
  });
});
