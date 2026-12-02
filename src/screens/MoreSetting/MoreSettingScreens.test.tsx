import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Alert, Modal, Text, TouchableOpacity } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { pick } from '@react-native-documents/picker';
import { NotificationsScreen } from './NotificationsScreen';
import { ProfileScreen } from './ProfileScreen';
import { WalletRecoveryScreen } from './WalletRecoveryScreen';
import { useNotificationsMobile } from '../../services/hooks/useNotificationsMobile';
import { getCurrentUser } from '../../services/api/walletApi';
import { useAuth } from '../../navigation/AuthContext';
import { biometricService } from '../../services/biometricService';

jest.mock('react-native', () => {
  const ReactNative = jest.requireActual('react-native');
  const ReactLocal = require('react');
  const MockModal = (props: any) =>
    props.visible ? (
      <ReactNative.View>{props.children}</ReactNative.View>
    ) : null;
  return Object.defineProperty(ReactNative, 'Modal', {
    get: () => MockModal,
  });
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 20, bottom: 20, left: 0, right: 0 }),
}));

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
    Rect: (props: any) => <View {...props} />,
  };
});

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock(
  '@react-native-documents/picker',
  () => ({
    pick: jest.fn(),
    types: { pdf: 'application/pdf', images: 'image/*' },
    isErrorWithCode: jest.fn(() => false),
    errorCodes: { OPERATION_CANCELED: 'OPERATION_CANCELED' },
  }),
  { virtual: true },
);

jest.mock(
  '../../theme/colors',
  () => ({
    Colors: {
      accent: '#34D399',
      white: '#FFFFFF',
    },
  }),
  { virtual: true },
);

jest.mock(
  '../../services/hooks/useNotificationsMobile',
  () => ({
    useNotificationsMobile: jest.fn(),
  }),
  { virtual: true },
);

jest.mock(
  '../../services/api/walletApi',
  () => ({
    getCurrentUser: jest.fn(),
  }),
  { virtual: true },
);

jest.mock(
  '../../navigation/AuthContext',
  () => ({
    useAuth: jest.fn(),
  }),
  { virtual: true },
);

jest.mock(
  '../../services/biometricService',
  () => ({
    biometricService: {
      isEnabled: jest.fn(),
      checkAvailability: jest.fn(),
      authenticate: jest.fn(),
      setEnabled: jest.fn(),
    },
  }),
  { virtual: true },
);

const mockedUseNotificationsMobile = useNotificationsMobile as jest.Mock;
const mockedGetCurrentUser = getCurrentUser as jest.Mock;
const mockedUseAuth = useAuth as jest.Mock;
const mockedPick = pick as jest.Mock;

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

const flushMicrotasks = () =>
  act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });

describe('MoreSetting Screens', () => {
  const navigation = {
    goBack: jest.fn(),
    navigate: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('NotificationsScreen filters unread items, syncs read status, and marks all read', async () => {
    const markAsReadLocal = jest.fn();
    const markAllAsReadLocal = jest.fn();

    mockedGetCurrentUser.mockResolvedValueOnce({ id: 'user-42' });
    mockedUseNotificationsMobile.mockReturnValue({
      notifications: [
        {
          id: 'notif-1',
          type: 'dividend',
          title: 'Yield Distributed',
          message: 'SAR 450 credited to wallet',
          unread: true,
          createdAt: '2026-11-20T08:00:00.000Z',
        },
        {
          id: 'bcast-2',
          type: 'property',
          title: 'New Jeddah Listing',
          message: 'Logistics tranche open',
          unread: false,
          isBroadcast: true,
          createdAt: '2026-11-18T08:00:00.000Z',
        },
      ],
      markAsReadLocal,
      markAllAsReadLocal,
      loading: false,
    });

    const fetchSpy = jest.spyOn(global, 'fetch' as any).mockResolvedValueOnce({
      ok: true,
      json: jest.fn().mockResolvedValueOnce({}),
    } as any);

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<NotificationsScreen navigation={navigation} />);
    });
    await flushMicrotasks();

    expect(collectTexts(tree)).toContain('Yield Distributed');
    expect(collectTexts(tree)).toContain('New Jeddah Listing');

    await act(async () => {
      await findTouchableByText(tree, 'Yield Distributed').props.onPress();
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      'http://localhost:4000/api/notifications/notif-1/read',
      expect.objectContaining({ method: 'PATCH' }),
    );
    expect(markAsReadLocal).toHaveBeenCalledWith('notif-1');

    act(() => {
      findTouchableByText(tree, 'Unread (1)').props.onPress();
    });
    expect(collectTexts(tree)).not.toContain('New Jeddah Listing');

    act(() => {
      findTouchableByText(tree, 'Mark all read').props.onPress();
    });
    expect(markAllAsReadLocal).toHaveBeenCalledTimes(1);

    fetchSpy.mockRestore();
    act(() => {
      tree.unmount();
    });
  });

  it('ProfileScreen displays user details, opens modals, and handles logout', async () => {
    const logout = jest.fn().mockResolvedValueOnce(undefined);
    mockedUseAuth.mockReturnValue({
      user: {
        name: 'Muhammad Faisal',
        email: 'faisal@remzik.com',
        role: 'INVESTOR',
      },
      logout,
    });
    (biometricService.isEnabled as jest.Mock).mockResolvedValueOnce(false);
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce('true');

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<ProfileScreen navigation={navigation} />);
    });
    await flushMicrotasks();

    const texts = collectTexts(tree);
    expect(texts).toContain('Muhammad Faisal');
    expect(texts).toContain('MF');
    expect(texts).toContain('faisal@remzik.com');
    expect(texts).toContain('Verified INVESTOR Active');

    act(() => {
      findTouchableByText(tree, 'Concierge Support Chat').props.onPress();
    });
    act(() => {
      findTouchableByText(tree, 'Close Channel').props.onPress();
    });

    act(() => {
      findTouchableByText(tree, 'Terms of Service & Privacy').props.onPress();
    });
    act(() => {
      findTouchableByText(tree, 'I Understand & Accept').props.onPress();
      findTouchableByText(tree, 'Terminate Secure Session').props.onPress();
    });

    expect(Alert.alert).toHaveBeenCalledWith(
      'Terminate Session',
      'Are you sure you want to end your secure connection? All local session data will be purged.',
      expect.any(Array),
    );

    const alertButtons = (Alert.alert as jest.Mock).mock.calls[0][2];
    const logOutAction = alertButtons.find((b: any) => b.text === 'Log Out');
    await act(async () => {
      await logOutAction.onPress();
    });
    expect(logout).toHaveBeenCalledTimes(1);

    act(() => {
      tree.unmount();
    });
  });

  it('WalletRecoveryScreen runs recovery flow from overview to KYC, selfie, and submission', async () => {
    const fetchSpy = jest
      .spyOn(global, 'fetch' as any)
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValueOnce({ request: null }),
      } as any)
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValueOnce({
          request: {
            id: 'rec-999',
            status: 'PENDING_DOCUMENTS',
            createdAt: '2026-12-01T00:00:00.000Z',
            oldWallet: '0xold',
          },
        }),
      } as any)
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValueOnce({ success: true }),
      } as any)
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValueOnce({
          request: {
            id: 'rec-999',
            status: 'UNDER_REVIEW',
            createdAt: '2026-12-01T00:00:00.000Z',
            oldWallet: '0xold',
          },
        }),
      } as any);

    mockedPick
      .mockResolvedValueOnce([
        {
          uri: 'file:///id.pdf',
          type: 'application/pdf',
          name: 'national-id.pdf',
        },
      ])
      .mockResolvedValueOnce([
        {
          uri: 'file:///selfie.jpg',
          type: 'image/jpeg',
          name: 'selfie.jpg',
        },
      ]);

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<WalletRecoveryScreen navigation={navigation} />);
    });
    await flushMicrotasks();

    expect(collectTexts(tree)).toContain('Wallet Recovery Center');

    act(() => {
      findTouchableByText(tree, 'Start Recovery Workflow').props.onPress();
    });
    await act(async () => {
      await findTouchableByText(tree, 'Confirm & Proceed').props.onPress();
    });
    await flushMicrotasks();

    act(() => {
      findTouchableByText(tree, 'Passport').props.onPress();
    });
    expect(tree.root.findAllByType(Modal).length).toBeGreaterThan(0);

    act(() => {
      findTouchableByText(tree, 'Residence Visa / Iqama').props.onPress();
    });

    await act(async () => {
      await findTouchableByText(
        tree,
        'Choose Government ID File',
      ).props.onPress();
    });
    expect(collectTexts(tree)).toContain('📎 national-id.pdf');

    act(() => {
      findTouchableByText(tree, 'Next: Biometrics →').props.onPress();
    });

    await act(async () => {
      await findTouchableByText(tree, 'Choose Selfie Image').props.onPress();
    });
    expect(collectTexts(tree)).toContain('📎 selfie.jpg');

    await act(async () => {
      await findTouchableByText(tree, 'Submit Package').props.onPress();
    });
    await flushMicrotasks();

    const finalTexts = collectTexts(tree);
    expect(finalTexts).toContain('#REC-rec-999');
    expect(finalTexts).toContain('UNDER REVIEW');

    fetchSpy.mockRestore();
    act(() => {
      tree.unmount();
    });
  });
});
