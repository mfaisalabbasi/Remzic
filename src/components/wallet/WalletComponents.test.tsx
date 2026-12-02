import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Alert, Text, TouchableOpacity } from 'react-native';
import { WalletHeader } from './WalletHeader';
import { WalletBalanceCard } from './WalletBalanceCard';
import { WalletTransactionsList } from './WalletTransactionsList';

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

describe('Wallet Components', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('WalletHeader renders title and triggers refresh callback', () => {
    const onRefresh = jest.fn();
    let tree!: renderer.ReactTestRenderer;

    act(() => {
      tree = renderer.create(
        <WalletHeader topInset={20} onRefresh={onRefresh} />,
      );
    });

    expect(collectTexts(tree)).toContain('Digital Wallet');

    act(() => {
      tree.root.findAllByType(TouchableOpacity)[0].props.onPress();
    });

    expect(onRefresh).toHaveBeenCalledTimes(1);

    act(() => {
      tree.unmount();
    });
  });

  it('WalletBalanceCard displays balances and handles deposit and withdraw actions', () => {
    const onDummyDeposit = jest.fn();
    let tree!: renderer.ReactTestRenderer;

    act(() => {
      tree = renderer.create(
        <WalletBalanceCard
          wallet={
            {
              availableBalance: 18500,
              lockedBalance: 12000,
              pendingPayout: 750,
            } as any
          }
          topUpLoading={false}
          onDummyDeposit={onDummyDeposit}
        />,
      );
    });

    const texts = collectTexts(tree);
    expect(texts).toContain('SAR 18,500');
    expect(texts).toContain('SAR 12,000');
    expect(texts).toContain('SAR 750');

    act(() => {
      findTouchableByText(tree, 'Deposit (Demo 5k)').props.onPress();
      findTouchableByText(tree, 'Withdraw').props.onPress();
    });

    expect(onDummyDeposit).toHaveBeenCalledTimes(1);
    expect(Alert.alert).toHaveBeenCalledWith(
      'Notice',
      'Withdrawal feature coming soon!',
    );

    act(() => {
      tree.unmount();
    });
  });

  it('WalletTransactionsList renders ledger entries by source and empty state', () => {
    const entries: any[] = [
      {
        id: 'tx-1',
        source: 'DISTRIBUTION_ENGINE',
        amount: 320,
        note: 'Monthly RWA yield',
        createdAt: '2026-11-15T10:00:00.000Z',
      },
      {
        id: 'tx-2',
        source: 'ASSET_INVESTMENT',
        amount: -2500,
        note: 'Al Hamdaniyah allocation',
        createdAt: '2026-11-10T10:00:00.000Z',
      },
    ];

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <WalletTransactionsList
          transactions={entries}
          totalPortfolioValue={30500}
        />,
      );
    });

    const texts = collectTexts(tree);
    expect(texts).toContain('Total Portfolio: SAR 30,500');
    expect(texts).toContain('Profit Yield');
    expect(texts).toContain('+ SAR 320');
    expect(texts).toContain('Asset Allocation');
    expect(texts).toContain('- SAR 2,500');

    act(() => {
      tree.update(
        <WalletTransactionsList transactions={[]} totalPortfolioValue={0} />,
      );
    });

    expect(collectTexts(tree)).toContain(
      'No transactions found in your Remzik ledger.',
    );

    act(() => {
      tree.unmount();
    });
  });
});
