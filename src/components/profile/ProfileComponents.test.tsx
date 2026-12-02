import React from 'react';
import renderer, { act } from 'react-test-renderer';
import {
  Alert,
  Linking,
  Modal,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BiometricSettingsRow } from './BiometricSettingsRow';
import { ChangePasswordModal } from './ChangePasswordModal';
import { PushNotificationSettingsRow } from './PushNotificationSettingsRow';
import { SupportChatModal } from './SupportChatModal';
import { TermsOfServiceModal } from './TermsOfServiceModal';
import { biometricService } from '../../services/biometricService';

jest.mock('react-native-svg', () => {
  const ReactLocal = require('react');
  const { View } = require('react-native');
  const MockSvg = (props: any) => <View {...props}>{props.children}</View>;
  return {
    __esModule: true,
    default: MockSvg,
    Svg: MockSvg,
    Path: (props: any) => <View {...props} />,
  };
});

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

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

const mockedIsEnabled = biometricService.isEnabled as jest.Mock;
const mockedCheckAvailability = biometricService.checkAvailability as jest.Mock;
const mockedAuthenticate = biometricService.authenticate as jest.Mock;
const mockedSetEnabled = biometricService.setEnabled as jest.Mock;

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

describe('Profile Components', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('BiometricSettingsRow loads state and toggles biometrics via biometricService', async () => {
    mockedIsEnabled.mockResolvedValueOnce(false);
    mockedCheckAvailability.mockResolvedValueOnce({
      available: true,
      biometryType: 'FaceID',
    });
    mockedAuthenticate.mockResolvedValueOnce(true);
    mockedSetEnabled.mockResolvedValueOnce(undefined);

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<BiometricSettingsRow />);
    });
    await flushMicrotasks();

    const toggle = tree.root.findByType(Switch);
    expect(toggle.props.value).toBe(false);

    await act(async () => {
      await toggle.props.onValueChange(true);
    });
    await flushMicrotasks();

    expect(mockedCheckAvailability).toHaveBeenCalledTimes(1);
    expect(mockedAuthenticate).toHaveBeenCalledWith(
      'Enable FaceID for secure access',
    );
    expect(mockedSetEnabled).toHaveBeenCalledWith(true);
    expect(tree.root.findByType(Switch).props.value).toBe(true);

    act(() => {
      tree.unmount();
    });
  });

  it('PushNotificationSettingsRow loads and persists toggle state to AsyncStorage', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce('true');
    (AsyncStorage.setItem as jest.Mock).mockResolvedValueOnce(undefined);

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<PushNotificationSettingsRow />);
    });
    await flushMicrotasks();

    const toggle = tree.root.findByType(Switch);
    expect(toggle.props.value).toBe(true);

    await act(async () => {
      await toggle.props.onValueChange(false);
    });
    await flushMicrotasks();

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'push_notifications_enabled',
      'false',
    );
    expect(tree.root.findByType(Switch).props.value).toBe(false);

    act(() => {
      tree.unmount();
    });
  });

  it('ChangePasswordModal validates inputs and submits PATCH request', async () => {
    const onClose = jest.fn();
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce('jwt-token-123');
    const fetchSpy = jest.spyOn(global, 'fetch' as any).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValueOnce({ message: 'Password updated' }),
    } as any);

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <ChangePasswordModal visible={true} onClose={onClose} />,
      );
    });

    const [oldPassInput, newPassInput] = tree.root.findAllByType(TextInput);
    act(() => {
      oldPassInput.props.onChangeText('oldPass123');
      newPassInput.props.onChangeText('newPass123');
    });

    await act(async () => {
      await findTouchableByText(tree, 'Update Password').props.onPress();
    });
    await flushMicrotasks();

    expect(fetchSpy).toHaveBeenCalledWith(
      'http://127.0.0.1:4000/api/users/change-password',
      expect.objectContaining({
        method: 'PATCH',
        headers: expect.objectContaining({
          Authorization: 'Bearer jwt-token-123',
        }),
        body: JSON.stringify({
          oldPassword: 'oldPass123',
          newPassword: 'newPass123',
        }),
      }),
    );
    expect(Alert.alert).toHaveBeenCalledWith(
      'Success',
      'Master password updated securely.',
    );
    expect(onClose).toHaveBeenCalledTimes(1);

    fetchSpy.mockRestore();
    act(() => {
      tree.unmount();
    });
  });

  it('SupportChatModal and TermsOfServiceModal open links and handle close actions', () => {
    const openUrlSpy = jest
      .spyOn(Linking, 'openURL')
      .mockResolvedValue(true as never);
    const onCloseSupport = jest.fn();

    let supportTree!: renderer.ReactTestRenderer;
    act(() => {
      supportTree = renderer.create(
        <SupportChatModal visible={true} onClose={onCloseSupport} />,
      );
    });

    expect(collectTexts(supportTree)).toContain('VIP Concierge Support');
    act(() => {
      findTouchableByText(supportTree, 'support@remzik.com').props.onPress();
      findTouchableByText(supportTree, '+966 50 000 0000').props.onPress();
      findTouchableByText(supportTree, 'Close Channel').props.onPress();
    });

    expect(openUrlSpy).toHaveBeenCalledWith('mailto:support@remzik.com');
    expect(openUrlSpy).toHaveBeenCalledWith('tel:+966500000000');
    expect(onCloseSupport).toHaveBeenCalledTimes(1);
    act(() => {
      supportTree.unmount();
    });

    const onCloseTerms = jest.fn();
    let termsTree!: renderer.ReactTestRenderer;
    act(() => {
      termsTree = renderer.create(
        <TermsOfServiceModal visible={true} onClose={onCloseTerms} />,
      );
    });

    expect(collectTexts(termsTree)).toContain('Terms of Service & Privacy');
    act(() => {
      findTouchableByText(termsTree, 'I Understand & Accept').props.onPress();
      termsTree.root.findByType(Modal).props.onRequestClose();
    });
    expect(onCloseTerms).toHaveBeenCalledTimes(2);

    openUrlSpy.mockRestore();
    act(() => {
      termsTree.unmount();
    });
  });
});
