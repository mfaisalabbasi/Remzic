import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Text, TextInput, TouchableOpacity } from 'react-native';
import { WebView } from 'react-native-webview';
import { InvestmentHeader } from './InvestmentHeader';
import { InvestmentPropertyCard } from './InvestmentPropertyCard';
import { InvestmentFormCard } from './InvestmentFormCard';
import { InvestmentStatusView } from './InvestmentStatusView';
import { InvestmentSigningModal } from './InvestmentSigningModal';

jest.mock(
  'react-native-webview',
  () => {
    const ReactLocal = require('react');
    const { View, Text: RNText } = require('react-native');
    return {
      WebView: (props: any) => (
        <View>
          <RNText>{`Signing URI: ${props.source?.uri || ''}`}</RNText>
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

describe('Investment Components', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('InvestmentHeader and InvestmentPropertyCard render metadata and handle back press', () => {
    const onBack = jest.fn();

    let headerTree!: renderer.ReactTestRenderer;
    act(() => {
      headerTree = renderer.create(
        <InvestmentHeader onBack={onBack} submitting={false} />,
      );
    });
    expect(collectTexts(headerTree)).toContain('Asset Allocation');
    act(() => {
      headerTree.root.findAllByType(TouchableOpacity)[0].props.onPress();
    });
    expect(onBack).toHaveBeenCalledTimes(1);
    headerTree.unmount();

    let cardTree!: renderer.ReactTestRenderer;
    act(() => {
      cardTree = renderer.create(
        <InvestmentPropertyCard
          property={{
            title: 'Jeddah Logistics Hub',
            yieldRate: 0.115,
            unitPrice: 200,
          }}
        />,
      );
    });
    const texts = collectTexts(cardTree);
    expect(texts).toContain('Jeddah Logistics Hub');
    expect(texts).toContain('11.5% APY • $200/token');
    cardTree.unmount();
  });

  it('InvestmentFormCard switches settlement mode, updates amount via input/presets, and shows breakdown', () => {
    const setSettlementMode = jest.fn();
    const setAmount = jest.fn();

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <InvestmentFormCard
          settlementMode="OFF_CHAIN"
          setSettlementMode={setSettlementMode}
          submitting={false}
          amount="1000"
          setAmount={setAmount}
          numericAmount={1000}
          minInvestment={100}
          presetAmounts={[250, 500, 1000, 2500]}
          estimatedTokens="5.00"
          estimatedYieldAnnual="115.00"
          totalUnitsAvailable="1,450 Tokens"
          statusMessage=""
        />,
      );
    });

    const texts = collectTexts(tree);
    expect(texts).toContain('5.00 RWA');
    expect(texts).toContain('+$115.00');
    expect(texts).toContain('1,450 Tokens');

    act(() => {
      findTouchableByText(tree, 'Web3 On-Chain').props.onPress();
      findTouchableByText(tree, '$2,500').props.onPress();
    });
    expect(setSettlementMode).toHaveBeenCalledWith('ON_CHAIN');
    expect(setAmount).toHaveBeenCalledWith('2500');

    const input = tree.root.findByType(TextInput);
    act(() => {
      input.props.onChangeText('750');
    });
    expect(setAmount).toHaveBeenCalledWith('750');

    tree.unmount();
  });

  it('InvestmentStatusView renders PROCESSING, CONFIRMED, and FAILED states and actions', () => {
    const onNavigateHome = jest.fn();
    const onRetry = jest.fn();

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <InvestmentStatusView
          flowState="PROCESSING"
          statusMessage="Confirming ledger entry..."
          numericAmount={1000}
          propertyTitle="Jeddah Logistics Hub"
          insetsTop={16}
          onNavigateHome={onNavigateHome}
          onRetry={onRetry}
        />,
      );
    });
    expect(collectTexts(tree)).toContain('Processing Allocation');

    act(() => {
      tree.update(
        <InvestmentStatusView
          flowState="CONFIRMED"
          statusMessage=""
          numericAmount={1000}
          propertyTitle="Jeddah Logistics Hub"
          insetsTop={16}
          onNavigateHome={onNavigateHome}
          onRetry={onRetry}
        />,
      );
    });
    expect(collectTexts(tree)).toContain('Allocation Secured');
    act(() => {
      findTouchableByText(tree, 'View Portfolio').props.onPress();
    });
    expect(onNavigateHome).toHaveBeenCalledTimes(1);

    act(() => {
      tree.update(
        <InvestmentStatusView
          flowState="FAILED"
          statusMessage="Insufficient balance"
          numericAmount={1000}
          propertyTitle="Jeddah Logistics Hub"
          insetsTop={16}
          onNavigateHome={onNavigateHome}
          onRetry={onRetry}
        />,
      );
    });
    expect(collectTexts(tree)).toContain('Insufficient balance');
    act(() => {
      findTouchableByText(tree, 'Try Again').props.onPress();
    });
    expect(onRetry).toHaveBeenCalledTimes(1);

    tree.unmount();
  });

  it('InvestmentSigningModal renders URL, validates allowed navigation, and handles dismiss/errors', () => {
    const onDismiss = jest.fn();
    const onMessage = jest.fn();
    const onLoadStart = jest.fn();
    const onLoadEnd = jest.fn();
    const onFail = jest.fn();
    const isAllowedWebViewUrl = jest.fn(() => true);

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <InvestmentSigningModal
          isVisible={true}
          webViewUrl="https://sign.remzik.app/tx/123"
          webViewLoading={false}
          configuredWebHost="sign.remzik.app"
          onDismiss={onDismiss}
          onMessage={onMessage}
          onLoadStart={onLoadStart}
          onLoadEnd={onLoadEnd}
          onFail={onFail}
          isAllowedWebViewUrl={isAllowedWebViewUrl}
        />,
      );
    });

    expect(collectTexts(tree)).toContain(
      'Signing URI: https://sign.remzik.app/tx/123',
    );

    const webView = tree.root.findByType(WebView);
    act(() => {
      webView.props.onLoadStart();
      webView.props.onLoadEnd();
      webView.props.onMessage({ nativeEvent: { data: '{"signed":true}' } });
      webView.props.onError({ nativeEvent: { description: 'Socket closed' } });
    });

    expect(onLoadStart).toHaveBeenCalledTimes(1);
    expect(onLoadEnd).toHaveBeenCalledTimes(1);
    expect(onMessage).toHaveBeenCalledTimes(1);
    expect(onFail).toHaveBeenCalledWith(
      'Unable to load signing service: Socket closed',
    );

    expect(
      webView.props.onShouldStartLoadWithRequest({
        url: 'https://sign.remzik.app/callback',
      }),
    ).toBe(true);
    expect(isAllowedWebViewUrl).toHaveBeenCalledWith(
      'https://sign.remzik.app/callback',
      'sign.remzik.app',
    );

    act(() => {
      findTouchableByText(tree, 'Dismiss').props.onPress();
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);

    tree.unmount();
  });
});
