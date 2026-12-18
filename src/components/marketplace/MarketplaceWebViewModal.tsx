// src/components/marketplace/MarketplaceWebViewModal.tsx
import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
} from 'react-native';
import WebView from 'react-native-webview';
import { CONFIG } from '../../config/constant';

const PALETTE = {
  bg: '#080C0A',
  cardBg: '#111816',
  cardAlt: '#151D1B',
  textMain: '#F9FAFB',
  border: 'rgba(52, 211, 153, 0.15)',
  accent: '#34D399',
};

interface MarketplaceWebViewModalProps {
  webViewUrl: string | null;
  topInset: number;
  onClose: () => void;
  onMessage: (event: any) => void;
}

export const MarketplaceWebViewModal = ({
  webViewUrl,
  topInset,
  onClose,
  onMessage,
}: MarketplaceWebViewModalProps) => {
  const [loading, setLoading] = useState(false);

  const originWhitelist = useMemo(() => {
    const origins = ['https://*'];
    for (const candidate of [CONFIG.API_URL, webViewUrl]) {
      if (!candidate) continue;
      try {
        const origin = new URL(candidate).origin;
        if (origin && !origins.includes(origin)) {
          origins.push(origin);
        }
      } catch {
        // Ignore malformed URL candidate
      }
    }
    return origins;
  }, [webViewUrl]);

  return (
    <Modal
      visible={Boolean(webViewUrl)}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: PALETTE.bg,
          paddingTop: Math.max(topInset, 16),
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 20,
            paddingVertical: 14,
            borderBottomWidth: 1,
            borderBottomColor: PALETTE.border,
            backgroundColor: PALETTE.cardBg,
          }}
        >
          <TouchableOpacity
            onPress={onClose}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: PALETTE.cardAlt,
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: PALETTE.border,
            }}
          >
            <Text
              style={{
                color: PALETTE.textMain,
                fontSize: 13,
                fontWeight: '700',
              }}
            >
              ← Back
            </Text>
          </TouchableOpacity>

          <Text
            style={{
              color: PALETTE.textMain,
              fontSize: 15,
              fontWeight: '700',
            }}
          >
            Secure Enclave Signing
          </Text>

          <View style={{ width: 50 }} />
        </View>

        <View
          style={{ flex: 1, backgroundColor: PALETTE.bg, position: 'relative' }}
        >
          {webViewUrl && (
            <WebView
              source={{ uri: webViewUrl }}
              onMessage={onMessage}
              onLoadStart={() => setLoading(true)}
              onLoadEnd={() => setLoading(false)}
              javaScriptEnabled={true}
              domStorageEnabled={true}
              sharedCookiesEnabled={true}
              thirdPartyCookiesEnabled={true}
              scrollEnabled={true}
              bounces={false}
              setSupportMultipleWindows={false}
              originWhitelist={originWhitelist}
              style={{ flex: 1, backgroundColor: PALETTE.bg }}
            />
          )}
          {loading && (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                justifyContent: 'center',
                alignItems: 'center',
                backgroundColor: PALETTE.bg,
              }}
            >
              <ActivityIndicator size="large" color={PALETTE.accent} />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};
