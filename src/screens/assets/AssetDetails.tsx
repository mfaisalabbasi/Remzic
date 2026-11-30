// src/screens/AssetDetails.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Share,
  ActivityIndicator,
  Modal,
  TextInput,
  FlatList,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { fetchAssetById } from '../../services/api/asset';
import { InvestorGovernanceView } from './InvestorGovernanceView';

import { AssetHeader } from '../../components/asset/AssetHeader';
import { AssetMetrics } from '../../components/asset/AssetMetrics';
import { AssetFundingCard } from '../../components/asset/AssetFundingCard';
import { AssetCalculator } from '../../components/asset/AssetCalculator';
import { AssetContractsDocs } from '../../components/asset/AssetContractsDocs';

const PALETTE = {
  bg: '#080C0A',
  cardBg: '#111816',
  cardElevated: '#151F1C',
  textMain: '#F9FAFB',
  textMuted: '#9CA3AF',
  accent: '#34D399',
  accentSoft: 'rgba(52, 211, 153, 0.11)',
  accentBorder: 'rgba(52, 211, 153, 0.55)',
  accentText: '#053121',
  border: 'rgba(52, 211, 153, 0.15)',
};

const ArrowRightIcon = () => (
  <Svg
    width={18}
    height={18}
    viewBox="0 0 24 24"
    fill="none"
    stroke="#34D399"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <Path d="M5 12h14M12 5l7 7-7 7" />
  </Svg>
);

export const AssetDetails = ({
  navigation,
  route,
}: {
  navigation: any;
  route: any;
}) => {
  const insets = useSafeAreaInsets();
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [tokenCount, setTokenCount] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);

  const [trancheModalVisible, setTrancheModalVisible] = useState(false);
  const [trancheSearch, setTrancheSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'DRAFT'>(
    'ALL',
  );

  const initialParamProperty = route?.params?.property || {};
  const assetId = initialParamProperty.id || route?.params?.assetId;
  const initialProductId =
    route?.params?.productId ||
    initialParamProperty.productId ||
    initialParamProperty.selectedProductId ||
    '';

  const [assetData, setAssetData] = useState<any>(initialParamProperty);
  const [selectedProductId, setSelectedProductId] =
    useState<string>(initialProductId);

  useEffect(() => {
    let isMounted = true;
    const needsFullRecord =
      !Array.isArray(assetData?.products) ||
      assetData.products.length === 0 ||
      (!assetData.totalValue && !assetData.funding);

    if (assetId && needsFullRecord) {
      setLoading(true);
      fetchAssetById(assetId)
        .then(response => {
          if (isMounted && response) {
            setAssetData((prev: any) => ({ ...prev, ...response }));
            const list: any[] = Array.isArray((response as any)?.products)
              ? (response as any).products
              : [];
            if (list.length > 0) {
              const requestedId = selectedProductId || initialProductId;
              const matched =
                (requestedId
                  ? list.find(p => String(p.id) === String(requestedId))
                  : undefined) || list[0];
              if (matched?.id) {
                setSelectedProductId(String(matched.id));
              }
            }
          }
        })
        .catch(err => {
          console.log('Failed to fetch asset details by ID:', err);
        })
        .finally(() => {
          if (isMounted) setLoading(false);
        });
    }
    return () => {
      isMounted = false;
    };
  }, [assetId]);

  const products: any[] = useMemo(
    () => (Array.isArray(assetData?.products) ? assetData.products : []),
    [assetData?.products],
  );

  const indexedProducts = useMemo(
    () =>
      products.map((prod, index) => {
        const title =
          prod.productName || prod.offeringStructure || `Tranche #${index + 1}`;
        const structure = prod.offeringStructure || 'Structured Product';
        const status = String(prod.offeringStatus || 'ACTIVE').toUpperCase();
        return {
          ...prod,
          _index: index,
          _title: title,
          _structure: structure,
          _status: status,
        };
      }),
    [products],
  );

  const activeEntry = useMemo(
    () =>
      indexedProducts.find(p => String(p.id) === String(selectedProductId)) ||
      indexedProducts[0] ||
      null,
    [indexedProducts, selectedProductId],
  );

  const activeProduct = activeEntry || null;
  const resolvedProductId = activeProduct?.id || selectedProductId || null;

  const filteredProducts = useMemo(() => {
    const q = trancheSearch.trim().toLowerCase();
    return indexedProducts.filter(item => {
      if (statusFilter !== 'ALL' && item._status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item._title.toLowerCase().includes(q) ||
        item._structure.toLowerCase().includes(q) ||
        `tranche ${item._index + 1}`.includes(q) ||
        `tranche #${item._index + 1}`.includes(q)
      );
    });
  }, [indexedProducts, trancheSearch, statusFilter]);

  const unitPrice = Number(
    activeProduct?.unitPrice ?? assetData.unitPrice ?? 10,
  );
  const tokenSupply = Number(
    activeProduct?.tokenSupply ?? assetData.tokenSupply ?? 1000,
  );

  const fundingTarget = Number(
    activeProduct?.targetRaise ||
      assetData.totalValue ||
      assetData.target ||
      assetData.funding?.target ||
      tokenSupply * unitPrice ||
      10000,
  );

  const fundingRaised = Number(
    activeProduct?.funded ??
      assetData.funded ??
      assetData.funding?.raised ??
      assetData.raised ??
      0,
  );
  const investorsCount = Number(
    activeProduct?.investors ??
      assetData.funding?.investors ??
      assetData.investorsCount ??
      0,
  );
  const expectedYieldNum = Number(
    activeProduct?.expectedYield ??
      assetData.expectedYield ??
      assetData.yieldRate ??
      8.5,
  );
  const rentalIncome = Number(
    activeProduct?.rentalIncome ?? assetData.rentalIncome ?? 85000,
  );

  const activeTrancheTitle = activeEntry?._title || 'Tranche #1';
  const activeStructureLabel = activeEntry?._structure || 'Structured Product';
  const activeOfferingStatus = activeEntry?._status || 'ACTIVE';
  const activeTrancheNumber = (activeEntry?._index ?? 0) + 1;

  const property = {
    id: assetData.id || assetId || 'asset-default-id',
    productId: resolvedProductId,
    selectedProductId: resolvedProductId,
    trancheName: activeTrancheTitle,
    activeProduct,
    products,
    title: assetData.title || 'Institutional RWA Asset',
    symbol: activeProduct?.symbol || assetData.symbol || 'REMZ',
    location: assetData.location || 'Global Financial Hub',
    yield: `${expectedYieldNum}% expected yield`,
    expectedYieldNum,
    investmentPeriod: activeProduct?.durationMonths
      ? `${activeProduct.durationMonths} Months`
      : assetData.investmentPeriod || '3 Years',
    imageUri:
      assetData.imageUri ||
      (assetData.galleryImages && assetData.galleryImages[0]) ||
      'https://images.unsplash.com/photo-1582468013943-5e9256002277?q=80&w=800&auto=format&fit=crop',
    overview:
      assetData.overview ||
      assetData.description ||
      'Institutional-grade fully audited tokenized real-world asset backed by verified physical cash flows and distributed ledger ownership protocols.',
    tokenSupply: `${tokenSupply.toLocaleString()} Tokens`,
    unitPrice,
    totalValue: fundingTarget,
    funded: fundingRaised,
    investorsCount,
    rentalIncome,
    tokenAddress:
      activeProduct?.tokenAddress ||
      assetData.tokenAddress ||
      'Pending On-Chain Deployment',
    treasuryAddress:
      activeProduct?.treasuryAddress ||
      assetData.treasuryAddress ||
      'Pending On-Chain Deployment',
    governanceAddress:
      activeProduct?.governanceAddress ||
      assetData.governanceAddress ||
      'Pending On-Chain Deployment',
    metadataHash: assetData.metadataHash || 'ipfs://default-metadata',
    galleryImages:
      Array.isArray(assetData.galleryImages) &&
      assetData.galleryImages.length > 0
        ? assetData.galleryImages
        : [
            assetData.imageUri ||
              'https://images.unsplash.com/photo-1582468013943-5e9256002277?q=80&w=800&auto=format&fit=crop',
          ],
    legalDocuments: assetData.legalDocuments || [
      'Offering_Memorandum_2026.pdf',
      'Title_Deed_Verified.pdf',
    ],
    financialDocuments: assetData.financialDocuments || ['Q1_Audit_Report.pdf'],
  };

  const currentDisplayImage =
    property.galleryImages[activeImageIndex] || property.imageUri;

  const rawPercentage =
    property.totalValue > 0 ? (property.funded / property.totalValue) * 100 : 0;
  const fundingPercentage = Math.min(
    Math.max(Math.round(rawPercentage), 0),
    100,
  );

  const safeTokenCount = Math.max(1, isNaN(tokenCount) ? 1 : tokenCount);
  const calculatedInvestmentCost = safeTokenCount * property.unitPrice;
  const estimatedAnnualReturn =
    calculatedInvestmentCost * (property.expectedYieldNum / 100);

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Check out this tokenized RWA asset on Remzik: ${property.title} (${property.symbol}) located in ${property.location}. Projected yield: ${property.yield}.`,
      });
    } catch (error) {
      console.log('Error sharing asset:', error);
    }
  };

  const handleSelectTranche = (id: string) => {
    setSelectedProductId(String(id));
    setActiveImageIndex(0);
    setTrancheModalVisible(false);
    setTrancheSearch('');
  };

  if (loading && !assetData.title) {
    return (
      <View
        style={[
          styles.container,
          styles.centerLoader,
          { backgroundColor: PALETTE.bg },
        ]}
      >
        <StatusBar barStyle="light-content" />
        <ActivityIndicator size="large" color={PALETTE.accent} />
        <Text style={styles.loadingText}>Loading asset vault...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: PALETTE.bg }]}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <AssetHeader
          property={property}
          currentDisplayImage={currentDisplayImage}
          activeImageIndex={activeImageIndex}
          setActiveImageIndex={setActiveImageIndex}
          isBookmarked={isBookmarked}
          setIsBookmarked={setIsBookmarked}
          onBack={() => navigation.goBack()}
          onShare={handleShare}
          topInset={insets.top}
        />

        <View style={styles.bodyContainer}>
          {products.length > 0 && (
            <View style={styles.trancheSelectorCard}>
              <View style={styles.trancheHeaderRow}>
                <Text style={styles.trancheLabelTitle}>
                  INVESTMENT TRANCHE & STRUCTURE
                </Text>
                <TouchableOpacity
                  style={styles.changeTrancheBtn}
                  onPress={() => setTrancheModalVisible(true)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.changeTrancheBtnText}>
                    {products.length > 1
                      ? `Browse (${products.length})`
                      : 'Details'}
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.activeTrancheBox}
                onPress={() => {
                  if (products.length > 1) setTrancheModalVisible(true);
                }}
                activeOpacity={products.length > 1 ? 0.85 : 1}
              >
                <View style={styles.trancheCardTopRow}>
                  <View style={styles.trancheBadgeGroup}>
                    <Text style={styles.trancheIndexBadgeActive}>
                      TRANCHE {activeTrancheNumber} OF {products.length}
                    </Text>
                    <View style={styles.selectedTagPill}>
                      <Text style={styles.selectedTagText}>ACTIVE CHOICE</Text>
                    </View>
                  </View>
                  <Text style={styles.trancheMiniStatusActive}>
                    {activeOfferingStatus}
                  </Text>
                </View>

                <View style={styles.trancheCardMiddleRow}>
                  <View style={styles.trancheTitleBlock}>
                    <Text style={styles.trancheCardTitleActive}>
                      {activeTrancheTitle}
                    </Text>
                    <Text style={styles.trancheStructureTextActive}>
                      Structure: {activeStructureLabel}
                    </Text>
                  </View>

                  <View style={styles.trancheYieldBadge}>
                    <Text style={styles.trancheYieldValue}>
                      {expectedYieldNum}%
                    </Text>
                    <Text style={styles.trancheYieldLabel}>APY</Text>
                  </View>
                </View>

                <View style={styles.trancheMetaRow}>
                  <Text style={styles.trancheMetaTextActive}>
                    Unit Price: ${unitPrice.toLocaleString()}
                  </Text>
                  <Text style={styles.trancheMetaText}>
                    {products.length > 1
                      ? 'Tap to switch tranche'
                      : 'Primary tranche'}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          )}

          <AssetMetrics property={property} />

          <AssetFundingCard
            fundingPercentage={fundingPercentage}
            property={property}
          />

          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>
              Asset Profile & Underwriting
            </Text>
            <Text style={styles.sectionBody}>{property.overview}</Text>

            <View style={styles.infoGrid}>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Total Token Supply</Text>
                <Text style={styles.infoData}>{property.tokenSupply}</Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Annual Rental Income</Text>
                <Text style={styles.infoData}>
                  ${property.rentalIncome.toLocaleString()}
                </Text>
              </View>
            </View>
          </View>

          <AssetCalculator
            safeTokenCount={safeTokenCount}
            setTokenCount={setTokenCount}
            calculatedInvestmentCost={calculatedInvestmentCost}
            estimatedAnnualReturn={estimatedAnnualReturn}
          />

          <AssetContractsDocs property={property} />

          <View style={{ height: 30 }} />
        </View>
        <InvestorGovernanceView
          asset={property}
          selectedProductId={resolvedProductId}
        />
      </ScrollView>

      <View
        style={[
          styles.footerContainer,
          { paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <View style={styles.footerPriceMeta}>
          <Text style={styles.footerSubLabel}>Price per Token</Text>
          <Text style={styles.footerPriceVal}>
            ${property.unitPrice}{' '}
            <Text style={styles.footerSymbolText}>({property.symbol})</Text>
          </Text>
        </View>
        <TouchableOpacity
          style={styles.investNowButton}
          onPress={() =>
            navigation.navigate('InvestmentFlow', {
              property,
              productId: resolvedProductId,
              tokenCount: safeTokenCount,
            })
          }
          activeOpacity={0.9}
        >
          <Text style={styles.investNowButtonText}>Allocate Capital</Text>
          <View style={styles.arrowCircle}>
            <ArrowRightIcon />
          </View>
        </TouchableOpacity>
      </View>

      <Modal
        visible={trancheModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setTrancheModalVisible(false)}
      >
        <View
          style={[
            styles.modalContainer,
            { paddingTop: Math.max(insets.top, 16) },
          ]}
        >
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>Select Tranche & Structure</Text>
              <Text style={styles.modalSubtitle}>
                {filteredProducts.length} of {indexedProducts.length} tranches
              </Text>
            </View>
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setTrancheModalVisible(false)}
            >
              <Text style={styles.modalCloseText}>Done</Text>
            </TouchableOpacity>
          </View>

          <TextInput
            value={trancheSearch}
            onChangeText={setTrancheSearch}
            placeholder="Search tranche #, name, or structure..."
            placeholderTextColor={PALETTE.textMuted}
            style={styles.searchInput}
          />

          <View style={styles.filterRow}>
            {(['ALL', 'ACTIVE', 'DRAFT'] as const).map(tab => {
              const active = statusFilter === tab;
              return (
                <TouchableOpacity
                  key={tab}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => setStatusFilter(tab)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      active && styles.filterChipTextActive,
                    ]}
                  >
                    {tab}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <FlatList
            data={filteredProducts}
            keyExtractor={(item, idx) => String(item.id || idx)}
            contentContainerStyle={[
              styles.modalListContent,
              { paddingBottom: Math.max(insets.bottom, 24) },
            ]}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => {
              const isSelected = String(item.id) === String(resolvedProductId);
              const prodYield = Number(item.expectedYield ?? expectedYieldNum);
              const prodPrice = Number(item.unitPrice ?? unitPrice);
              const isActive = item._status === 'ACTIVE';

              return (
                <TouchableOpacity
                  style={[
                    styles.modalTrancheCard,
                    isSelected && styles.trancheOptionCardActive,
                  ]}
                  onPress={() => handleSelectTranche(item.id)}
                  activeOpacity={0.85}
                >
                  <View style={styles.trancheCardTopRow}>
                    <View style={styles.trancheBadgeGroup}>
                      <Text
                        style={[
                          styles.trancheIndexBadge,
                          isSelected && styles.trancheIndexBadgeActive,
                        ]}
                      >
                        TRANCHE {item._index + 1}
                      </Text>
                      {isSelected && (
                        <View style={styles.selectedTagPill}>
                          <Text style={styles.selectedTagText}>SELECTED</Text>
                        </View>
                      )}
                    </View>
                    <Text
                      style={[
                        styles.trancheMiniStatus,
                        isActive && styles.trancheMiniStatusActive,
                      ]}
                    >
                      {item._status}
                    </Text>
                  </View>

                  <View style={styles.trancheCardMiddleRow}>
                    <View style={styles.trancheTitleBlock}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.trancheCardTitle,
                          isSelected && styles.trancheCardTitleActive,
                        ]}
                      >
                        {item._title}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.trancheStructureText,
                          isSelected && styles.trancheStructureTextActive,
                        ]}
                      >
                        Structure: {item._structure}
                      </Text>
                    </View>

                    <View style={styles.trancheYieldBadge}>
                      <Text style={styles.trancheYieldValue}>{prodYield}%</Text>
                      <Text style={styles.trancheYieldLabel}>APY</Text>
                    </View>
                  </View>

                  <View style={styles.trancheMetaRow}>
                    <Text style={styles.trancheMetaTextActive}>
                      Unit Price: ${prodPrice.toLocaleString()}
                    </Text>
                    <Text style={styles.trancheMetaText}>
                      {isSelected ? 'Currently selected' : 'Select'}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  centerLoader: { justifyContent: 'center', alignItems: 'center' },
  loadingText: {
    color: PALETTE.textMuted,
    marginTop: 12,
    fontSize: 13,
    fontWeight: '600',
  },
  scrollContent: { flexGrow: 1, paddingBottom: 120 },
  bodyContainer: {
    padding: 20,
    marginTop: -10,
    backgroundColor: PALETTE.bg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  trancheSelectorCard: {
    marginBottom: 18,
    backgroundColor: PALETTE.cardBg,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: PALETTE.border,
  },
  trancheHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  trancheLabelTitle: {
    color: PALETTE.textMuted,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  changeTrancheBtn: {
    backgroundColor: PALETTE.cardElevated,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: PALETTE.border,
  },
  changeTrancheBtnText: {
    color: PALETTE.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  activeTrancheBox: {
    width: '100%',
    padding: 14,
    borderRadius: 14,
    backgroundColor: PALETTE.accentSoft,
    borderWidth: 1,
    borderColor: PALETTE.accentBorder,
  },
  trancheOptionCardActive: {
    backgroundColor: PALETTE.accentSoft,
    borderColor: PALETTE.accentBorder,
  },
  trancheCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  trancheBadgeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trancheIndexBadge: {
    color: PALETTE.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  trancheIndexBadgeActive: {
    color: PALETTE.accent,
  },
  selectedTagPill: {
    backgroundColor: PALETTE.accent,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  selectedTagText: {
    color: PALETTE.accentText,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  trancheMiniStatus: {
    color: PALETTE.textMuted,
    fontSize: 10,
    fontWeight: '700',
  },
  trancheMiniStatusActive: {
    color: PALETTE.accent,
  },
  trancheCardMiddleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 10,
  },
  trancheTitleBlock: {
    flex: 1,
  },
  trancheCardTitle: {
    color: PALETTE.textMain,
    fontSize: 14.5,
    fontWeight: '700',
    marginBottom: 3,
  },
  trancheCardTitleActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  trancheStructureText: {
    color: PALETTE.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  trancheStructureTextActive: {
    color: '#A7F3D0',
    fontWeight: '600',
  },
  trancheYieldBadge: {
    alignItems: 'flex-end',
    backgroundColor: PALETTE.cardElevated,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: PALETTE.border,
  },
  trancheYieldValue: {
    color: PALETTE.accent,
    fontSize: 14,
    fontWeight: '800',
  },
  trancheYieldLabel: {
    color: PALETTE.textMuted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  trancheMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  trancheMetaText: {
    color: PALETTE.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  trancheMetaTextActive: {
    color: PALETTE.textMain,
    fontWeight: '700',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: PALETTE.bg,
    paddingHorizontal: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: {
    color: PALETTE.textMain,
    fontSize: 18,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: PALETTE.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  modalCloseBtn: {
    backgroundColor: PALETTE.accent,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
  },
  modalCloseText: {
    color: PALETTE.accentText,
    fontSize: 12.5,
    fontWeight: '800',
  },
  searchInput: {
    backgroundColor: PALETTE.cardBg,
    borderWidth: 1,
    borderColor: PALETTE.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: PALETTE.textMain,
    fontSize: 13.5,
    marginBottom: 10,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: PALETTE.cardBg,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  filterChipActive: {
    backgroundColor: PALETTE.accentSoft,
    borderColor: PALETTE.accent,
  },
  filterChipText: {
    color: PALETTE.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  filterChipTextActive: {
    color: PALETTE.accent,
  },
  modalListContent: {
    gap: 10,
  },
  modalTrancheCard: {
    width: '100%',
    padding: 14,
    borderRadius: 14,
    backgroundColor: PALETTE.cardBg,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  sectionContainer: { marginBottom: 24 },
  sectionTitle: {
    color: PALETTE.textMain,
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 12,
    letterSpacing: 0.2,
  },
  sectionBody: {
    color: PALETTE.textMuted,
    fontSize: 13.5,
    lineHeight: 22,
    marginBottom: 14,
  },
  infoGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: PALETTE.cardBg,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: PALETTE.border,
    gap: 12,
  },
  infoItem: { flex: 1 },
  infoLabel: {
    color: PALETTE.textMuted,
    fontSize: 10,
    marginBottom: 4,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  infoData: { color: PALETTE.textMain, fontSize: 13, fontWeight: '700' },
  footerContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(8, 12, 10, 0.95)',
    borderTopWidth: 1,
    borderTopColor: PALETTE.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 14,
    zIndex: 100,
  },
  footerPriceMeta: { justifyContent: 'center' },
  footerSubLabel: {
    color: PALETTE.textMuted,
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  footerPriceVal: { color: PALETTE.textMain, fontSize: 18, fontWeight: '800' },
  footerSymbolText: { color: PALETTE.accent, fontSize: 13, fontWeight: '700' },
  investNowButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PALETTE.accent,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 16,
    gap: 12,
  },
  investNowButtonText: {
    color: PALETTE.accentText,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  arrowCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: PALETTE.accentText,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
