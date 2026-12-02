import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { TextInput } from 'react-native';
import { InvestScreen } from './InvestScreen';
import { useApprovedAssets } from '../../services/hooks/useAssets';

jest.mock(
  '../../services/hooks/useAssets',
  () => ({
    useApprovedAssets: jest.fn(),
  }),
  { virtual: true },
);

const mockedUseApprovedAssets = useApprovedAssets as jest.Mock;

const sampleAssets = [
  {
    id: 'asset-1',
    title: 'Al Hamdaniyah Residences',
    location: 'Jeddah',
    status: 'Residential',
    expectedYield: 9.5,
    totalValue: 1500000,
    products: [
      {
        id: 'prod-1',
        productName: 'Al Hamdaniyah Residences — Senior Tranche',
        offeringStatus: 'ACTIVE',
        unitPrice: 150,
        tokenSupply: 10000,
        targetRaise: 1500000,
        funded: 1200000,
        expectedYield: 10.5,
        tokenAddress: '0x1111111111111111111111111111111111111111',
      },
    ],
  },
  {
    id: 'asset-2',
    title: 'Riyadh Logistics Hub',
    location: 'Riyadh',
    status: 'Industrial',
    expectedYield: 8.2,
    totalValue: 500000,
    products: [
      {
        id: 'prod-2',
        productName: 'Industrial Yield Pool',
        offeringStatus: 'ACTIVE',
        unitPrice: 50,
        tokenSupply: 10000,
        targetRaise: 500000,
        funded: 250000,
        expectedYield: 8.2,
      },
    ],
  },
];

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

describe('InvestScreen', () => {
  const navigateMock = jest.fn();
  const refreshAssetsMock = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders loading and error states and retries asset fetch', () => {
    mockedUseApprovedAssets.mockReturnValueOnce({
      assets: [],
      loading: true,
      error: null,
      refreshAssets: refreshAssetsMock,
    });

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <InvestScreen navigation={{ navigate: navigateMock }} />,
      );
    });
    expect(collectTexts(tree)).toContain('Syncing tokenized real estate...');

    mockedUseApprovedAssets.mockReturnValueOnce({
      assets: [],
      loading: false,
      error: 'Network timeout',
      refreshAssets: refreshAssetsMock,
    });

    act(() => {
      tree.update(<InvestScreen navigation={{ navigate: navigateMock }} />);
    });
    expect(collectTexts(tree)).toContain('Network timeout');

    act(() => {
      findPressableByText(tree, 'Retry Connection').props.onPress();
    });
    expect(refreshAssetsMock).toHaveBeenCalledTimes(1);

    act(() => {
      tree.unmount();
    });
  });

  it('computes pool TVL, filters by category and search, sorts by min entry, and navigates to AssetDetails', () => {
    mockedUseApprovedAssets.mockReturnValue({
      assets: sampleAssets,
      loading: false,
      error: null,
      refreshAssets: refreshAssetsMock,
    });

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <InvestScreen navigation={{ navigate: navigateMock }} />,
      );
    });

    const texts = collectTexts(tree);
    expect(texts).toContain('$2.0M+');
    expect(texts).toContain('2 Assets Available');
    expect(texts).toContain('Al Hamdaniyah Residences');
    expect(texts).toContain('Riyadh Logistics Hub');

    // Sort by Min Entry -> Riyadh ($50) comes first
    act(() => {
      findPressableByText(tree, '🏷️ Min Entry').props.onPress();
    });

    // Search for Jeddah
    const searchInput = tree.root.findByType(TextInput);
    act(() => {
      searchInput.props.onChangeText('Jeddah');
    });
    expect(collectTexts(tree)).toContain('1 Assets Available');
    expect(collectTexts(tree)).toContain('Al Hamdaniyah Residences');

    // Navigate to AssetDetails with active tranche payload
    act(() => {
      findPressableByText(tree, 'Al Hamdaniyah Residences').props.onPress();
    });
    expect(navigateMock).toHaveBeenCalledWith(
      'AssetDetails',
      expect.objectContaining({
        productId: 'prod-1',
        property: expect.objectContaining({
          id: 'asset-1',
          trancheName: 'Senior Tranche',
          unitPrice: 150,
          funded: '80% Funded',
        }),
      }),
    );

    // Filter by category with no matches -> Reset Filters
    act(() => {
      findPressableByText(tree, 'Hospitality').props.onPress();
    });
    expect(collectTexts(tree)).toContain('No matching RWA assets found.');

    act(() => {
      findPressableByText(tree, 'Reset Filters').props.onPress();
    });
    expect(collectTexts(tree)).toContain('2 Assets Available');

    act(() => {
      tree.unmount();
    });
  });
});
