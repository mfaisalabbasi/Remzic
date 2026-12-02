import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Share } from 'react-native';
import { AssetDetails } from './AssetDetails';
import { fetchAssetById } from '../../services/api/asset';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 20, bottom: 34, left: 0, right: 0 }),
}));

jest.mock('react-native-svg', () => {
  const ReactLocal = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: (props: any) => <View testID="svg" {...props} />,
    Path: (props: any) => <View testID="svg-path" {...props} />,
  };
});

jest.mock('../../services/api/asset', () => ({
  fetchAssetById: jest.fn(),
}));

jest.mock('./InvestorGovernanceView', () => {
  const ReactLocal = require('react');
  const { Text } = require('react-native');
  return {
    InvestorGovernanceView: ({
      asset,
      selectedProductId,
    }: {
      asset: { title: string };
      selectedProductId: string | null;
    }) => (
      <Text testID="governance-view">
        Governance: {asset.title} ({selectedProductId})
      </Text>
    ),
  };
});

jest.mock('../../components/asset/AssetHeader', () => {
  const ReactLocal = require('react');
  const { View, Text, TouchableOpacity } = require('react-native');
  return {
    AssetHeader: ({
      property,
      onBack,
      onShare,
    }: {
      property: { title: string };
      onBack: () => void;
      onShare: () => void;
    }) => (
      <View testID="asset-header">
        <Text>{property.title}</Text>
        <TouchableOpacity onPress={onBack}>
          <Text>Back</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onShare}>
          <Text>Share Asset</Text>
        </TouchableOpacity>
      </View>
    ),
  };
});

jest.mock('../../components/asset/AssetMetrics', () => {
  const ReactLocal = require('react');
  const { Text } = require('react-native');
  return {
    AssetMetrics: ({ property }: { property: { symbol: string } }) => (
      <Text testID="asset-metrics">Metrics: {property.symbol}</Text>
    ),
  };
});

jest.mock('../../components/asset/AssetFundingCard', () => {
  const ReactLocal = require('react');
  const { Text } = require('react-native');
  return {
    AssetFundingCard: ({
      fundingPercentage,
    }: {
      fundingPercentage: number;
    }) => <Text testID="asset-funding">{`Funded: ${fundingPercentage}%`}</Text>,
  };
});

jest.mock('../../components/asset/AssetCalculator', () => {
  const ReactLocal = require('react');
  const { View, Text, TouchableOpacity } = require('react-native');
  return {
    AssetCalculator: ({
      safeTokenCount,
      setTokenCount,
      calculatedInvestmentCost,
      estimatedAnnualReturn,
    }: {
      safeTokenCount: number;
      setTokenCount: React.Dispatch<React.SetStateAction<number>>;
      calculatedInvestmentCost: number;
      estimatedAnnualReturn: number;
    }) => (
      <View testID="asset-calculator">
        <Text>
          {`Tokens: ${safeTokenCount} | Cost: $${calculatedInvestmentCost} | Return: $${estimatedAnnualReturn}`}
        </Text>
        <TouchableOpacity onPress={() => setTokenCount(prev => prev + 4)}>
          <Text>Add 4 Tokens</Text>
        </TouchableOpacity>
      </View>
    ),
  };
});

jest.mock('../../components/asset/AssetContractsDocs', () => {
  const ReactLocal = require('react');
  const { Text } = require('react-native');
  return {
    AssetContractsDocs: ({
      property,
    }: {
      property: { tokenAddress: string };
    }) => (
      <Text testID="asset-docs">{`Contract: ${property.tokenAddress}`}</Text>
    ),
  };
});

const mockedFetchAssetById = fetchAssetById as jest.Mock;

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

describe('AssetDetails Screen', () => {
  const navigateMock = jest.fn();
  const goBackMock = jest.fn();
  const navigation = { navigate: navigateMock, goBack: goBackMock };

  beforeEach(() => {
    jest.clearAllMocks();
    jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction' } as any);
  });

  it('shows loading state when asset is being fetched initially', () => {
    mockedFetchAssetById.mockReturnValue(new Promise(() => {}));

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <AssetDetails
          navigation={navigation}
          route={{ params: { assetId: 'asset-loading' } }}
        />,
      );
    });

    expect(collectTexts(tree)).toContain('Loading asset vault...');
  });

  it('fetches full asset details, switches tranches in modal, updates calculator, shares, and navigates to InvestmentFlow', async () => {
    mockedFetchAssetById.mockResolvedValueOnce({
      id: 'asset-1',
      title: 'Jeddah Waterfront RWA',
      symbol: 'JWTR',
      location: 'Jeddah, KSA',
      totalValue: 100000,
      funded: 50000,
      rentalIncome: 120000,
      products: [
        {
          id: 'tr-1',
          productName: 'Senior Sukuk Tranche',
          offeringStructure: 'Murabaha',
          offeringStatus: 'ACTIVE',
          expectedYield: 9,
          unitPrice: 100,
          tokenSupply: 1000,
          tokenAddress: '0xToken1',
        },
        {
          id: 'tr-2',
          productName: 'Draft Mezzanine Tranche',
          offeringStructure: 'Ijara',
          offeringStatus: 'DRAFT',
          expectedYield: 12,
          unitPrice: 250,
          tokenSupply: 500,
          tokenAddress: '0xToken2',
        },
      ],
    });

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <AssetDetails
          navigation={navigation}
          route={{
            params: {
              property: { id: 'asset-1', title: 'Jeddah Waterfront RWA' },
            },
          }}
        />,
      );
    });

    expect(mockedFetchAssetById).toHaveBeenCalledWith('asset-1');
    expect(collectTexts(tree)).toContain('Funded: 50%');
    expect(collectTexts(tree)).toContain('Tokens: 1 | Cost: $100 | Return: $9');

    await act(async () => {
      findPressableByText(tree, 'Add 4 Tokens').props.onPress();
    });
    expect(collectTexts(tree)).toContain(
      'Tokens: 5 | Cost: $500 | Return: $45',
    );

    await act(async () => {
      await findPressableByText(tree, 'Share Asset').props.onPress();
    });
    expect(Share.share).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringContaining('Jeddah Waterfront RWA'),
      }),
    );

    await act(async () => {
      findPressableByText(tree, 'Browse (2)').props.onPress();
    });

    const searchInput = tree.root.findByProps({
      placeholder: 'Search tranche #, name, or structure...',
    });
    await act(async () => {
      searchInput.props.onChangeText('Mezzanine');
    });

    await act(async () => {
      findPressableByText(tree, 'Draft Mezzanine Tranche').props.onPress();
    });

    expect(collectTexts(tree)).toContain('Contract: 0xToken2');

    await act(async () => {
      findPressableByText(tree, 'Allocate Capital').props.onPress();
    });
    expect(navigateMock).toHaveBeenCalledWith(
      'InvestmentFlow',
      expect.objectContaining({
        productId: 'tr-2',
        tokenCount: 5,
      }),
    );

    await act(async () => {
      findPressableByText(tree, 'Back').props.onPress();
    });
    expect(goBackMock).toHaveBeenCalledTimes(1);
  });
});
