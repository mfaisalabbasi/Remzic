// src/screens/portfolio/PortfolioScreen.tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  StatusBar,
  RefreshControl,
  Share,
  Alert,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import axios from 'axios';

import { investmentApi } from '../../services/api/investmentApi';
import { secondaryMarketApi } from '../../services/api/secondaryMarketApi';
import { PortfolioHeader } from '../../components/portfolio/PortfolioHeader';
import { PortfolioSummaryCard } from '../../components/portfolio/PortfolioSummaryCard';
import { PortfolioHoldingsList } from '../../components/portfolio/PortfolioHoldingsList';
import { HoldingDetailsModal } from '../../components/portfolio/HoldingDetailsModal';

const PALETTE = {
  bg: '#080C0A',
  accent: '#34D399',
};

const API_BASE_URL =
  Platform.OS === 'android'
    ? 'http://10.0.2.2:4000/api'
    : 'http://localhost:4000/api';

function formatTrancheLabel(
  assetTitle: string | undefined,
  rawTranche: string | null | undefined,
): string | null {
  if (!rawTranche) return null;
  const trimmed = String(rawTranche).trim();
  if (!trimmed) return null;
  if (!assetTitle) return trimmed;

  const escaped = assetTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const cleaned = trimmed
    .replace(new RegExp(`^${escaped}\\s*[—–-]\\s*`, 'i'), '')
    .trim();
  return cleaned || trimmed;
}

function normalizeHoldingRecord(item: any, source: 'PRIMARY' | 'SECONDARY') {
  const product = item?.product || item?.investmentProduct || null;
  const asset = item?.asset || null;
  const title =
    item?.title ||
    item?.assetTitle ||
    asset?.title ||
    'Institutional RWA Asset';
  const productId = item?.productId ?? product?.id ?? null;
  const rawTrancheName =
    item?.trancheName ||
    product?.productName ||
    product?.offeringStructure ||
    null;
  const trancheLabel = formatTrancheLabel(title, rawTrancheName);

  const unitPrice = Number(
    product?.unitPrice ??
      item?.unitPrice ??
      item?.pricePerUnit ??
      asset?.unitPrice ??
      10,
  );
  const units = Number(item?.units ?? item?.quantity ?? item?.tokens ?? 0);
  const rawAmount = Number(item?.amount ?? item?.totalValue ?? 0);
  const amount =
    rawAmount > 0
      ? rawAmount
      : units > 0 && unitPrice > 0
      ? units * unitPrice
      : 0;

  const expectedYield = Number(
    product?.expectedYield ??
      item?.expectedYield ??
      asset?.expectedYield ??
      8.5,
  );

  return {
    ...item,
    source,
    title,
    productId,
    trancheName: trancheLabel,
    unitPrice,
    units,
    amount,
    expectedYield,
    settlementMode:
      item?.settlementMode ||
      (source === 'SECONDARY' ? 'SECONDARY_MARKET' : 'PRIMARY'),
    status: item?.status || 'CONFIRMED',
    tokenAddress:
      product?.tokenAddress ||
      item?.tokenAddress ||
      asset?.tokenAddress ||
      undefined,
    governanceAddress:
      product?.governanceAddress ||
      item?.governanceAddress ||
      asset?.governanceAddress ||
      undefined,
  };
}

export const PortfolioScreen = ({
  navigation,
  route,
}: {
  navigation: any;
  route: any;
}) => {
  const insets = useSafeAreaInsets();

  const [investments, setInvestments] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [netAssetValue, setNetAssetValue] = useState<number>(0);

  const [selectedHolding, setSelectedHolding] = useState<any | null>(null);
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [downloadingDeed, setDownloadingDeed] = useState<boolean>(false);

  const fetchMyInvestments = useCallback(async () => {
    try {
      let primaryRaw: any[] = [];

      if (typeof investmentApi?.getMyInvestments === 'function') {
        primaryRaw = await investmentApi.getMyInvestments();
      } else {
        const token = route?.params?.token;
        const response = await axios.get(`${API_BASE_URL}/investments/me`, {
          ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
          withCredentials: true,
        });
        primaryRaw = Array.isArray(response.data)
          ? response.data
          : response.data?.investments || response.data?.data || [];
      }

      const secondaryRaw =
        typeof secondaryMarketApi?.getMyPositions === 'function'
          ? await secondaryMarketApi.getMyPositions().catch(() => [])
          : [];

      const primaryList = (Array.isArray(primaryRaw) ? primaryRaw : []).map(
        item => normalizeHoldingRecord(item, 'PRIMARY'),
      );
      const secondaryList = (
        Array.isArray(secondaryRaw) ? secondaryRaw : []
      ).map(item => normalizeHoldingRecord(item, 'SECONDARY'));

      // Merge primary investments and secondary positions without dropping either
      const seenKeys = new Set<string>();
      const merged: any[] = [];

      for (const rec of [...primaryList, ...secondaryList]) {
        const key = `${rec.source}:${rec.id || rec._id || rec.assetId || ''}:${
          rec.productId || 'base'
        }`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          merged.push(rec);
        }
      }

      setInvestments(merged);

      const totalNav = merged.reduce(
        (sum: number, item: any) => sum + (Number(item.amount) || 0),
        0,
      );
      setNetAssetValue(totalNav);
    } catch (error: any) {
      console.error('Failed to load portfolio investments:', error?.message);
      Alert.alert(
        'Sync Error',
        'Could not fetch your live investments from server.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [route?.params?.token]);

  useEffect(() => {
    fetchMyInvestments();
  }, [fetchMyInvestments]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchMyInvestments();
  }, [fetchMyInvestments]);

  const handleOpenHolding = async (item: any) => {
    try {
      if (
        item.source === 'PRIMARY' &&
        item.id &&
        typeof investmentApi?.getLiveStatus === 'function'
      ) {
        const liveStatus = await investmentApi.getLiveStatus(item.id);
        setSelectedHolding(
          normalizeHoldingRecord(
            { ...item, ...(liveStatus as any) },
            item.source,
          ),
        );
      } else if (item.source === 'PRIMARY' && item.id) {
        const token = route?.params?.token;
        const liveStatusRes = await axios.get(
          `${API_BASE_URL}/investments/${item.id}/db-status`,
          {
            ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
            withCredentials: true,
          },
        );
        setSelectedHolding(
          normalizeHoldingRecord(
            { ...item, ...liveStatusRes.data },
            item.source,
          ),
        );
      } else {
        setSelectedHolding(
          normalizeHoldingRecord(item, item.source || 'SECONDARY'),
        );
      }
    } catch {
      setSelectedHolding(
        normalizeHoldingRecord(item, item.source || 'SECONDARY'),
      );
    } finally {
      setModalVisible(true);
    }
  };

  const handleCloseModal = () => {
    setModalVisible(false);
    setSelectedHolding(null);
  };

  const handleDownloadDeed = async () => {
    if (!selectedHolding?.deedUrl) {
      Alert.alert(
        'Notice',
        'Cryptographic deed registry record is pending final block confirmation.',
      );
      return;
    }
    setDownloadingDeed(true);
    try {
      setTimeout(async () => {
        setDownloadingDeed(false);
        const trancheSuffix = selectedHolding.trancheName
          ? ` (${selectedHolding.trancheName})`
          : '';
        await Share.share({
          message: `Official Legal Title Deed & Trust Declaration for ${selectedHolding.title}${trancheSuffix}. Verified Vault Registry: ${selectedHolding.deedUrl}`,
          title: 'Institutional Title Deed',
        });
      }, 800);
    } catch {
      setDownloadingDeed(false);
      Alert.alert('Error', 'Unable to fetch secure document from vault.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: PALETTE.bg }]}>
      <StatusBar barStyle="light-content" />

      <PortfolioHeader
        topInset={insets.top}
        onPressNotifications={() => navigation.navigate('Notifications')}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={PALETTE.accent}
          />
        }
      >
        <PortfolioSummaryCard
          netAssetValue={netAssetValue}
          onPressDeposit={() => navigation.navigate('Deposit')}
          onPressStatements={() => navigation.navigate('Statements')}
        />

        <PortfolioHoldingsList
          investments={investments}
          loading={loading}
          onOpenHolding={handleOpenHolding}
          onExploreMarketplace={() => navigation.navigate('Marketplace')}
        />
      </ScrollView>

      <HoldingDetailsModal
        visible={modalVisible}
        selectedHolding={selectedHolding}
        bottomInset={insets.bottom}
        downloadingDeed={downloadingDeed}
        onClose={handleCloseModal}
        onDownloadDeed={handleDownloadDeed}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 40 },
});
