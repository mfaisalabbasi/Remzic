import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Alert, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { InvestorGovernanceView } from './InvestorGovernanceView';
import { useAuth } from '../../navigation/AuthContext';

const mockEncodeFunctionData = jest.fn(() => '0xencodedvotedata');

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
      FRONTEND_URL: 'https://app.remzik.io',
      TARGET_CHAIN_ID: 42161,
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

jest.mock('ethers', () => ({
  ethers: {
    Interface: jest.fn().mockImplementation(() => ({
      encodeFunctionData: mockEncodeFunctionData,
    })),
  },
}));

jest.mock(
  'react-native-webview',
  () => {
    const ReactLocal = require('react');
    const { View } = require('react-native');
    return {
      WebView: (props: any) => <View testID="governance-webview" {...props} />,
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

const sampleAsset = {
  id: 'asset-99',
  title: 'Jeddah Marina RWA',
  status: 'ACTIVE',
  products: [
    {
      id: 'prod-1',
      productName: 'Jeddah Marina RWA — Tranche A',
      governanceAddress: '0x1111111111111111111111111111111111111111',
      createdAt: '2026-10-01T00:00:00.000Z',
    },
  ],
};

describe('InvestorGovernanceView', () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (global as any).fetch = fetchMock;
    mockedUseAuth.mockReturnValue({ user: null });
    mockedAsyncStorageGetItem.mockResolvedValue(null);
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest.spyOn(Linking, 'openURL').mockResolvedValue(true as any);
  });

  it('shows an error when asset ID is missing', async () => {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <InvestorGovernanceView asset={{ title: 'Unlinked Asset' }} />,
      );
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(collectTexts(tree)).toContain(
      'Error loading proposals: Asset ID is missing.',
    );
  });

  it('fetches proposals, opens the signing WebView with AsyncStorage wallet, and refreshes on VOTE_SUCCESS', async () => {
    mockedAsyncStorageGetItem.mockResolvedValueOnce(
      '0xAbCdEf1234567890123456789012345678901234',
    );

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          proposals: [
            {
              id: 'p-1',
              proposalId: 7,
              productId: 'prod-1',
              description: 'Approve quarterly dock maintenance budget',
              status: 'ACTIVE',
              txHash: '0xgenesis123',
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ proposals: [] }),
      });

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <InvestorGovernanceView
          asset={sampleAsset}
          selectedProductId="prod-1"
        />,
      );
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain(
      '/governance/asset-99/proposals?productId=prod-1',
    );
    expect(collectTexts(tree)).toContain('Tranche A Governance');
    expect(collectTexts(tree)).toContain('Proposal #7');
    expect(collectTexts(tree)).toContain(
      'Approve quarterly dock maintenance budget',
    );

    await act(async () => {
      await findPressableByText(tree, 'View Genesis TX ↗').props.onPress();
    });
    expect(Linking.openURL).toHaveBeenCalledWith(
      'https://etherscan.io/tx/0xgenesis123',
    );

    await act(async () => {
      await findPressableByText(tree, 'Vote FOR').props.onPress();
    });

    expect(mockEncodeFunctionData).toHaveBeenCalledWith('vote', [7, true]);
    const webView = tree.root.findByProps({ testID: 'governance-webview' });
    expect(webView.props.source.uri).toContain(
      'https://app.remzik.io/auth/sign?proposalId=7',
    );
    expect(webView.props.source.uri).toContain(
      '&contractAddress=0x1111111111111111111111111111111111111111',
    );
    expect(webView.props.source.uri).toContain('&productId=prod-1');
    expect(webView.props.source.uri).toContain(
      '&walletAddress=0xabcdef1234567890123456789012345678901234',
    );

    await act(async () => {
      webView.props.onMessage({
        nativeEvent: { data: JSON.stringify({ type: 'VOTE_SUCCESS' }) },
      });
    });

    expect(Alert.alert).toHaveBeenCalledWith(
      'Success',
      'DAO vote recorded successfully on-chain!',
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('alerts when voting without a governance contract address', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => [
        {
          id: 'p-2',
          proposalId: 3,
          description: 'Emergency reserve check',
          status: 'PENDING',
        },
      ],
    });

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <InvestorGovernanceView
          asset={{ id: 'asset-no-gov', title: 'No Gov Asset' }}
        />,
      );
    });

    expect(collectTexts(tree)).toContain(
      '⚠️ Warning: Governance contract address is not linked to this asset.',
    );

    await act(async () => {
      await findPressableByText(tree, 'Vote AGAINST').props.onPress();
    });

    expect(Alert.alert).toHaveBeenCalledWith(
      'Error',
      'Governance contract address is missing for this asset.',
    );
  });
});
