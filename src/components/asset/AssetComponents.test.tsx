import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Alert, Text, TouchableOpacity } from 'react-native';
import { AssetCalculator } from './AssetCalculator';
import { AssetContractsDocs } from './AssetContractsDocs';
import { AssetFundingCard } from './AssetFundingCard';
import { AssetHeader } from './AssetHeader';
import { AssetMetrics } from './AssetMetrics';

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

describe('Asset Components', () => {
  const sampleProperty = {
    title: 'Al Hamdaniyah Residences',
    location: 'Jeddah, Saudi Arabia',
    symbol: 'RMZK-HAM',
    yield: '9.8% APY',
    investmentPeriod: '24 Months',
    unitPrice: 250,
    funded: 750000,
    totalValue: 1000000,
    investorsCount: 142,
    tokenAddress: '0x1111111111111111111111111111111111111111',
    treasuryAddress: '0x2222222222222222222222222222222222222222',
    governanceAddress: '0x3333333333333333333333333333333333333333',
    metadataHash: 'QmHash1234567890abcdef',
    galleryImages: [
      'https://example.com/img1.jpg',
      'https://example.com/img2.jpg',
    ],
    legalDocuments: ['Title Deed & SPV Charter'],
    financialDocuments: ['Q3 2026 Audit Report'],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('AssetCalculator updates token quantity with min clamp at 1 and displays totals', () => {
    const setTokenCount = jest.fn();
    let tree!: renderer.ReactTestRenderer;

    act(() => {
      tree = renderer.create(
        <AssetCalculator
          safeTokenCount={1}
          setTokenCount={setTokenCount}
          calculatedInvestmentCost={250}
          estimatedAnnualReturn={24.5}
        />,
      );
    });

    const texts = collectTexts(tree);
    expect(texts).toContain('Yield & Return Calculator');
    expect(texts).toContain('1 Tokens');
    expect(texts).toContain('$250');
    expect(texts).toContain('+$24.50');

    const [decrementBtn, incrementBtn] =
      tree.root.findAllByType(TouchableOpacity);

    act(() => {
      decrementBtn.props.onPress();
    });
    expect(setTokenCount).toHaveBeenCalledWith(1);

    act(() => {
      incrementBtn.props.onPress();
    });
    expect(setTokenCount).toHaveBeenCalledWith(2);

    act(() => {
      tree.unmount();
    });
  });

  it('AssetMetrics and AssetFundingCard render yield, lock-up, unit price, and funding stats', () => {
    let metricsTree!: renderer.ReactTestRenderer;
    act(() => {
      metricsTree = renderer.create(<AssetMetrics property={sampleProperty} />);
    });
    const mTexts = collectTexts(metricsTree);
    expect(mTexts).toContain('9.8% APY');
    expect(mTexts).toContain('24 Months');
    expect(mTexts).toContain('$250');
    act(() => {
      metricsTree.unmount();
    });

    let fundingTree!: renderer.ReactTestRenderer;
    act(() => {
      fundingTree = renderer.create(
        <AssetFundingCard fundingPercentage={75} property={sampleProperty} />,
      );
    });
    const fTexts = collectTexts(fundingTree);
    expect(fTexts).toContain('75% Funded');
    expect(fTexts).toContain('$750,000');
    expect(fTexts).toContain('$1,000,000');
    expect(fTexts).toContain('142');
    act(() => {
      fundingTree.unmount();
    });
  });

  it('AssetHeader handles back, share, bookmark toggle, and gallery selection', () => {
    const onBack = jest.fn();
    const onShare = jest.fn();
    const setActiveImageIndex = jest.fn();
    const setIsBookmarked = jest.fn();

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <AssetHeader
          property={sampleProperty}
          currentDisplayImage={sampleProperty.galleryImages[0]}
          activeImageIndex={0}
          setActiveImageIndex={setActiveImageIndex}
          isBookmarked={false}
          setIsBookmarked={setIsBookmarked}
          onBack={onBack}
          onShare={onShare}
          topInset={20}
        />,
      );
    });

    const texts = collectTexts(tree);
    expect(texts).toContain('Al Hamdaniyah Residences');
    expect(texts).toContain('RMZK-HAM');
    expect(texts).toContain('Jeddah, Saudi Arabia');

    const touchables = tree.root.findAllByType(TouchableOpacity);
    // touchables[0] = back, touchables[1] = share, touchables[2] = bookmark, touchables[3] = location, touchables[4..5] = thumbnails
    act(() => {
      touchables[0].props.onPress();
      touchables[1].props.onPress();
      touchables[2].props.onPress();
      touchables[touchables.length - 1].props.onPress();
    });

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onShare).toHaveBeenCalledTimes(1);
    expect(setIsBookmarked).toHaveBeenCalledWith(true);
    expect(setActiveImageIndex).toHaveBeenCalledWith(1);

    act(() => {
      tree.unmount();
    });
  });

  it('AssetContractsDocs renders contract addresses and triggers vault alerts on document press', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<AssetContractsDocs property={sampleProperty} />);
    });

    const texts = collectTexts(tree);
    expect(texts).toContain(sampleProperty.tokenAddress);
    expect(texts).toContain(sampleProperty.treasuryAddress);
    expect(texts).toContain(sampleProperty.governanceAddress);
    expect(texts).toContain(sampleProperty.metadataHash);

    act(() => {
      findTouchableByText(tree, 'Title Deed & SPV Charter').props.onPress();
    });
    expect(Alert.alert).toHaveBeenCalledWith(
      'Secure Vault',
      'Accessing compliance document: Title Deed & SPV Charter',
    );

    act(() => {
      findTouchableByText(tree, 'Q3 2026 Audit Report').props.onPress();
    });
    expect(Alert.alert).toHaveBeenCalledWith(
      'Financial Vault',
      'Accessing financial report: Q3 2026 Audit Report',
    );

    act(() => {
      tree.unmount();
    });
  });
});
