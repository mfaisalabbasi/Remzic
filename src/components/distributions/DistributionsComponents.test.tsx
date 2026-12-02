import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Alert, Modal, Text, TouchableOpacity } from 'react-native';
import { WebView } from 'react-native-webview';
import { DistributionsVaultSummary } from './DistributionsVaultSummary';
import { DistributionsPreferenceCard } from './DistributionsPreferenceCard';
import { DistributionsList } from './DistributionsList';
import { DistributionReceiptModal } from './DistributionReceiptModal';
import { DistributionClaimWebViewModal } from './DistributionClaimWebViewModal';

jest.mock('react-native-svg', () => {
  const ReactLocal = require('react');
  const { View } = require('react-native');
  const MockSvg = (props: any) => <View {...props}>{props.children}</View>;
  return {
    __esModule: true,
    default: MockSvg,
    Svg: MockSvg,
    Path: (props: any) => <View {...props} />,
    Rect: (props: any) => <View {...props} />,
  };
});

jest.mock(
  'react-native-webview',
  () => {
    const ReactLocal = require('react');
    const { View, Text: RNText } = require('react-native');
    return {
      WebView: (props: any) => (
        <View>
          <RNText>{`WebView URI: ${props.source?.uri || ''}`}</RNText>
          {props.renderLoading ? props.renderLoading() : null}
        </View>
      ),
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

describe('Distributions Components', () => {
  const sampleDistributions: any[] = [
    {
      id: 'dist-1',
      batchId: 'batch-10',
      productId: 'prod-1',
      trancheName: 'Senior Tranche',
      title: 'Al Hamdaniyah Residences',
      location: 'Jeddah',
      date: 'Nov 2026',
      rawDate: '2026-11-01',
      amount: 450,
      currency: 'USD',
      status: 'Ready',
      distributionMode: 'ON_CHAIN',
      txHash: '0x1234567890abcdef1234567890abcdef12345678',
      tokenStandard: 'ERC-3643',
      yieldRate: '10.5% APY',
      assetType: 'Residential',
      contractAddress: '0x9999999999999999999999999999999999999999',
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('DistributionsVaultSummary renders realized yield, record count, and sync badge', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <DistributionsVaultSummary
          totalDistributed={1250.5}
          totalRecords={4}
        />,
      );
    });

    const texts = collectTexts(tree);
    expect(texts).toContain('Total Realized Yield Payouts');
    expect(texts).toContain('$1,250.50');
    expect(texts).toContain('4 Total');
    expect(texts).toContain('Connected');

    act(() => {
      tree.unmount();
    });
  });

  it('DistributionsPreferenceCard toggles mode and invokes save callback when different', () => {
    const setTempMode = jest.fn();
    const onSavePreference = jest.fn();

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <DistributionsPreferenceCard
          tempMode="OFF_CHAIN"
          setTempMode={setTempMode}
          distributionMode="OFF_CHAIN"
          isSavingPref={false}
          onSavePreference={onSavePreference}
        />,
      );
    });

    act(() => {
      findTouchableByText(tree, '⛓️ On-Chain (Web3)').props.onPress();
    });
    expect(setTempMode).toHaveBeenCalledWith('ON_CHAIN');

    act(() => {
      tree.update(
        <DistributionsPreferenceCard
          tempMode="ON_CHAIN"
          setTempMode={setTempMode}
          distributionMode="OFF_CHAIN"
          isSavingPref={false}
          onSavePreference={onSavePreference}
        />,
      );
    });

    act(() => {
      findTouchableByText(tree, 'Save Preference').props.onPress();
    });
    expect(onSavePreference).toHaveBeenCalledWith('ON_CHAIN');

    act(() => {
      tree.unmount();
    });
  });

  it('DistributionsList switches tabs, opens receipt, and renders empty state', () => {
    const setSelectedTab = jest.fn();
    const onOpenReceipt = jest.fn();

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <DistributionsList
          selectedTab="Upcoming"
          setSelectedTab={setSelectedTab}
          counts={{ Upcoming: 1, Processing: 0, Paid: 2 }}
          loading={false}
          refreshing={false}
          filteredDistributions={sampleDistributions}
          onOpenReceipt={onOpenReceipt}
        />,
      );
    });

    const texts = collectTexts(tree);
    expect(texts).toContain('Al Hamdaniyah Residences');
    expect(texts).toContain('Senior Tranche');
    expect(texts).toContain('$450.00');

    act(() => {
      findTouchableByText(tree, 'Paid (2)').props.onPress();
      findTouchableByText(tree, 'Al Hamdaniyah Residences').props.onPress();
    });
    expect(setSelectedTab).toHaveBeenCalledWith('Paid');
    expect(onOpenReceipt).toHaveBeenCalledWith(sampleDistributions[0]);

    act(() => {
      tree.update(
        <DistributionsList
          selectedTab="Paid"
          setSelectedTab={setSelectedTab}
          counts={{ Upcoming: 1, Processing: 0, Paid: 0 }}
          loading={false}
          refreshing={false}
          filteredDistributions={[]}
          onOpenReceipt={onOpenReceipt}
        />,
      );
    });
    expect(collectTexts(tree)).toContain('No Distributions Found');

    act(() => {
      tree.unmount();
    });
  });

  it('DistributionReceiptModal and DistributionClaimWebViewModal handle copy, claim, close, and WebView events', () => {
    const onCopyHash = jest.fn();
    const onOpenWebViewClaim = jest.fn();
    const onCloseReceipt = jest.fn();

    let receiptTree!: renderer.ReactTestRenderer;
    act(() => {
      receiptTree = renderer.create(
        <DistributionReceiptModal
          visible={true}
          selectedItem={sampleDistributions[0]}
          copied={false}
          isCheckingClaim={false}
          onClose={onCloseReceipt}
          onCopyHash={onCopyHash}
          onOpenWebViewClaim={onOpenWebViewClaim}
        />,
      );
    });

    const rTexts = collectTexts(receiptTree);
    expect(rTexts).toContain('$450.00');
    expect(rTexts).toContain(sampleDistributions[0].txHash);

    act(() => {
      findTouchableByText(
        receiptTree,
        sampleDistributions[0].txHash,
      ).props.onPress();
      findTouchableByText(
        receiptTree,
        'Sign & Claim via Web Portal 🔗',
      ).props.onPress();
      findTouchableByText(receiptTree, 'Close Receipt').props.onPress();
    });

    expect(onCopyHash).toHaveBeenCalledWith(sampleDistributions[0].txHash);
    expect(onOpenWebViewClaim).toHaveBeenCalledWith(sampleDistributions[0]);
    expect(onCloseReceipt).toHaveBeenCalledTimes(1);
    act(() => {
      receiptTree.unmount();
    });

    const onCloseWebView = jest.fn();
    const onWebViewMessage = jest.fn();
    let webViewTree!: renderer.ReactTestRenderer;

    act(() => {
      webViewTree = renderer.create(
        <DistributionClaimWebViewModal
          visible={true}
          claimUrl="http://localhost:3000/auth/sign?batchId=batch-10"
          topInset={20}
          onClose={onCloseWebView}
          onWebViewMessage={onWebViewMessage}
        />,
      );
    });

    expect(collectTexts(webViewTree)).toContain(
      'WebView URI: http://localhost:3000/auth/sign?batchId=batch-10',
    );

    const webViewNode = webViewTree.root.findByType(WebView);
    act(() => {
      webViewNode.props.onMessage({
        nativeEvent: { data: JSON.stringify({ type: 'CLAIM_SUCCESS' }) },
      });
      webViewNode.props.onError({
        nativeEvent: { description: 'Timed out' },
      });
    });

    expect(onWebViewMessage).toHaveBeenCalledTimes(1);
    expect(Alert.alert).toHaveBeenCalledWith(
      'Connection Error',
      'Unable to load sign portal: Timed out',
    );

    const modalNode = webViewTree.root.findByType(Modal);
    act(() => {
      modalNode.props.onRequestClose();
    });
    expect(onCloseWebView).toHaveBeenCalledTimes(1);

    act(() => {
      webViewTree.unmount();
    });
  });
});
