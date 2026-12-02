import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Modal, Text, TouchableOpacity } from 'react-native';
import { PortfolioHeader } from './PortfolioHeader';
import { PortfolioSummaryCard } from './PortfolioSummaryCard';
import { PortfolioHoldingsList } from './PortfolioHoldingsList';
import { HoldingDetailsModal } from './HoldingDetailsModal';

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

describe('Portfolio Components', () => {
  const sampleHolding: any = {
    id: 'inv-101',
    productId: 'prod-202',
    trancheName: 'Senior Yield Tranche',
    title: 'Al Hamdaniyah Residences',
    location: 'Jeddah, Saudi Arabia',
    amount: 15000,
    units: 60,
    settlementMode: 'ON_CHAIN',
    status: 'CONFIRMED',
    expectedYield: 9.8,
    dailyYieldAccrual: '$4.03 / day',
    description: 'Tokenized residential yield position in Jeddah.',
    tokenAddress: '0x1111111111111111111111111111111111111111',
    txHash: '0xabcdef1234567890abcdef1234567890abcdef12',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('PortfolioHeader and PortfolioSummaryCard render NAV, allocations, and trigger actions', () => {
    const onPressNotifications = jest.fn();
    let headerTree!: renderer.ReactTestRenderer;

    act(() => {
      headerTree = renderer.create(
        <PortfolioHeader
          topInset={24}
          onPressNotifications={onPressNotifications}
        />,
      );
    });
    expect(collectTexts(headerTree)).toContain('Portfolio Overview');
    act(() => {
      headerTree.root.findAllByType(TouchableOpacity)[0].props.onPress();
    });
    expect(onPressNotifications).toHaveBeenCalledTimes(1);
    act(() => {
      headerTree.unmount();
    });

    const onPressDeposit = jest.fn();
    const onPressStatements = jest.fn();
    let summaryTree!: renderer.ReactTestRenderer;

    act(() => {
      summaryTree = renderer.create(
        <PortfolioSummaryCard
          netAssetValue={84250.5}
          onPressDeposit={onPressDeposit}
          onPressStatements={onPressStatements}
        />,
      );
    });

    const texts = collectTexts(summaryTree);
    expect(texts).toContain('$84,250.50');
    expect(texts).toContain('72%');
    expect(texts).toContain('18%');
    expect(texts).toContain('10%');

    act(() => {
      findTouchableByText(summaryTree, 'Deposit Capital').props.onPress();
      findTouchableByText(summaryTree, 'Statements').props.onPress();
    });
    expect(onPressDeposit).toHaveBeenCalledTimes(1);
    expect(onPressStatements).toHaveBeenCalledTimes(1);

    act(() => {
      summaryTree.unmount();
    });
  });

  it('PortfolioHoldingsList renders positions, empty state, and triggers selection/navigation', () => {
    const onOpenHolding = jest.fn();
    const onExploreMarketplace = jest.fn();

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PortfolioHoldingsList
          investments={[sampleHolding]}
          loading={false}
          onOpenHolding={onOpenHolding}
          onExploreMarketplace={onExploreMarketplace}
        />,
      );
    });

    const texts = collectTexts(tree);
    expect(texts).toContain('1 Positions');
    expect(texts).toContain('Al Hamdaniyah Residences');
    expect(texts).toContain('Senior Yield Tranche');
    expect(texts).toContain('60 Tokens • Jeddah, Saudi Arabia');
    expect(texts).toContain('$15,000');
    expect(texts).toContain('+9.8% pa');

    act(() => {
      findTouchableByText(tree, 'Al Hamdaniyah Residences').props.onPress();
    });
    expect(onOpenHolding).toHaveBeenCalledWith(sampleHolding);

    act(() => {
      tree.update(
        <PortfolioHoldingsList
          investments={[]}
          loading={false}
          onOpenHolding={onOpenHolding}
          onExploreMarketplace={onExploreMarketplace}
        />,
      );
    });
    act(() => {
      findTouchableByText(tree, 'Explore RWA Assets').props.onPress();
    });
    expect(onExploreMarketplace).toHaveBeenCalledTimes(1);

    act(() => {
      tree.unmount();
    });
  });

  it('HoldingDetailsModal displays holding metadata and triggers deed download and close', () => {
    const onClose = jest.fn();
    const onDownloadDeed = jest.fn();

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <HoldingDetailsModal
          visible={true}
          selectedHolding={sampleHolding}
          bottomInset={20}
          downloadingDeed={false}
          onClose={onClose}
          onDownloadDeed={onDownloadDeed}
        />,
      );
    });

    const texts = collectTexts(tree);
    expect(texts).toContain('Al Hamdaniyah Residences');
    expect(texts).toContain('$15,000');
    expect(texts).toContain('ON_CHAIN');
    expect(texts).toContain('CONFIRMED');
    expect(texts).toContain('$4.03 / day');
    expect(texts).toContain(sampleHolding.tokenAddress);
    expect(texts).toContain(sampleHolding.txHash);

    act(() => {
      findTouchableByText(tree, 'Download Deed').props.onPress();
      tree.root.findByType(Modal).props.onRequestClose();
    });

    expect(onDownloadDeed).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);

    act(() => {
      tree.unmount();
    });
  });
});
