import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Alert, Text, TextInput, TouchableOpacity } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  pick,
  isErrorWithCode,
  errorCodes,
} from '@react-native-documents/picker';
import { AuthHeader } from './AuthHeader';
import { SignupStep1Form } from './SignupStep1Form';
import { KycStep2Form } from './KycStep2Form';
import { LoginForm } from './LoginForm';
import { useLoginFlow } from './useLoginFlow';
import { useAuth } from '../../navigation/AuthContext';
import { walletApi } from '../../services/api/walletApi';
import { apiClient } from '../../services/api/client';
import {
  requestPasswordReset,
  resetPasswordWithToken,
} from '../../services/api/auth';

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
  '@react-native-community/datetimepicker',
  () => {
    const ReactLocal = require('react');
    const { View } = require('react-native');
    return {
      __esModule: true,
      default: (props: any) => <View {...props} />,
    };
  },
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
  '../../services/api/walletApi',
  () => ({
    walletApi: {
      syncWallet: jest.fn(),
    },
  }),
  { virtual: true },
);

jest.mock(
  '../../services/api/client',
  () => ({
    apiClient: {
      post: jest.fn(),
    },
  }),
  { virtual: true },
);

jest.mock(
  '../../services/api/auth',
  () => ({
    requestPasswordReset: jest.fn(),
    resetPasswordWithToken: jest.fn(),
  }),
  { virtual: true },
);

const mockedUseAuth = useAuth as jest.Mock;
const mockedWalletSync = walletApi.syncWallet as jest.Mock;
const mockedApiPost = apiClient.post as jest.Mock;
const mockedRequestReset = requestPasswordReset as jest.Mock;
const mockedResetWithToken = resetPasswordWithToken as jest.Mock;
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

const flushMicrotasks = () =>
  act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });

describe('Auth Components & useLoginFlow', () => {
  const loginMock = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseAuth.mockReturnValue({ login: loginMock });
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('AuthHeader renders login, signup, step 1, and step 2 states', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<AuthHeader step={0} isSignUp={false} />);
    });
    expect(collectTexts(tree)).toContain('Welcome Back');

    act(() => {
      tree.update(<AuthHeader step={0} isSignUp={true} />);
    });
    expect(collectTexts(tree)).toContain('Create Account');

    act(() => {
      tree.update(<AuthHeader step={1} isSignUp={true} />);
    });
    expect(collectTexts(tree)).toContain('Personal Information');

    act(() => {
      tree.update(<AuthHeader step={2} isSignUp={true} />);
    });
    expect(collectTexts(tree)).toContain('KYC Verification');

    act(() => {
      tree.unmount();
    });
  });

  it('SignupStep1Form and KycStep2Form render inputs and trigger navigation/submission callbacks', () => {
    const onNext = jest.fn();
    let step1Tree!: renderer.ReactTestRenderer;

    act(() => {
      step1Tree = renderer.create(
        <SignupStep1Form
          name=""
          setName={jest.fn()}
          phone=""
          setPhone={jest.fn()}
          email=""
          setEmail={jest.fn()}
          password=""
          setPassword={jest.fn()}
          confirmPassword=""
          setConfirmPassword={jest.fn()}
          onNext={onNext}
        />,
      );
    });

    act(() => {
      findTouchableByText(
        step1Tree,
        'Next: Identity Verification',
      ).props.onPress();
    });
    expect(onNext).toHaveBeenCalledTimes(1);
    act(() => {
      step1Tree.unmount();
    });

    const onBack = jest.fn();
    const onSubmit = jest.fn();
    const onPickDocument = jest.fn();
    let step2Tree!: renderer.ReactTestRenderer;

    act(() => {
      step2Tree = renderer.create(
        <KycStep2Form
          kycFullName="Muhammad Faisal"
          setKycFullName={jest.fn()}
          dob={new Date('1999-05-10T00:00:00.000Z')}
          setDob={jest.fn()}
          showIosDatePicker={false}
          setShowIosDatePicker={jest.fn()}
          openDatePicker={jest.fn()}
          idDocument={{ name: 'iqama.pdf' }}
          addressProof={null}
          onPickDocument={onPickDocument}
          onBack={onBack}
          onSubmit={onSubmit}
          isSubmitting={false}
        />,
      );
    });

    const texts = collectTexts(step2Tree);
    expect(texts).toContain('📅 1999-05-10');
    expect(texts).toContain('✓ Verified: iqama.pdf');

    act(() => {
      findTouchableByText(
        step2Tree,
        'Tap to browse address proof',
      ).props.onPress();
      findTouchableByText(step2Tree, 'Back').props.onPress();
      findTouchableByText(step2Tree, 'Finalize & Submit').props.onPress();
    });

    expect(onPickDocument).toHaveBeenCalledWith('address');
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    act(() => {
      step2Tree.unmount();
    });
  });

  it('LoginForm supports login submit and forgot-password OTP + reset flow', async () => {
    const onLogin = jest.fn();
    const setEmail = jest.fn();
    const setPassword = jest.fn();
    mockedRequestReset.mockResolvedValueOnce({ ok: true });
    mockedResetWithToken.mockResolvedValueOnce({ ok: true });

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <LoginForm
          email="faisal@remzik.app"
          setEmail={setEmail}
          password="secret123"
          setPassword={setPassword}
          onLogin={onLogin}
          isSubmitting={false}
        />,
      );
    });

    act(() => {
      findTouchableByText(tree, 'Log In').props.onPress();
    });
    expect(onLogin).toHaveBeenCalledTimes(1);

    await act(async () => {
      findTouchableByText(tree, 'Forgot Password?').props.onPress();
    });

    await act(async () => {
      await findTouchableByText(tree, 'Send Code').props.onPress();
    });
    await flushMicrotasks();

    expect(mockedRequestReset).toHaveBeenCalledWith('faisal@remzik.app');

    const inputs = tree.root.findAllByType(TextInput);
    const otpInput = inputs[inputs.length - 2];
    const newPassInput = inputs[inputs.length - 1];

    act(() => {
      otpInput.props.onChangeText('654321');
      newPassInput.props.onChangeText('newSecret123');
    });

    await act(async () => {
      await findTouchableByText(tree, 'Reset Password').props.onPress();
    });
    await flushMicrotasks();

    expect(mockedResetWithToken).toHaveBeenCalledWith({
      email: 'faisal@remzik.app',
      token: '654321',
      newPassword: 'newSecret123',
    });
    expect(setEmail).toHaveBeenCalledWith('faisal@remzik.app');
    expect(setPassword).toHaveBeenCalledWith('newSecret123');

    act(() => {
      tree.unmount();
    });
  });

  it('useLoginFlow validates login, syncs Privy wallet, and advances signup step 1 to step 2', async () => {
    mockedApiPost.mockResolvedValueOnce({
      data: { accessToken: 'auth-jwt-token' },
    });
    mockedWalletSync.mockResolvedValueOnce({
      walletAddress: '0x1234567890123456789012345678901234567890',
    });
    mockedPick.mockResolvedValueOnce([
      {
        uri: 'file:///cache/id.pdf',
        type: 'application/pdf',
        name: 'id.pdf',
      },
    ]);
    (isErrorWithCode as jest.Mock).mockReturnValue(false);

    let hookState!: ReturnType<typeof useLoginFlow>;
    const Probe = ({ initialMode }: { initialMode: boolean }) => {
      hookState = useLoginFlow(initialMode);
      return null;
    };

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Probe initialMode={false} />);
    });

    act(() => {
      hookState.setEmail('Faisal@Remzik.App');
      hookState.setPassword('password123');
    });

    await act(async () => {
      await hookState.handleLogin();
    });
    await flushMicrotasks();

    expect(mockedApiPost).toHaveBeenCalledWith('/auth/login', {
      email: 'faisal@remzik.app',
      password: 'password123',
    });
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'accessToken',
      'auth-jwt-token',
    );
    expect(mockedWalletSync).toHaveBeenCalledTimes(1);
    expect(loginMock).toHaveBeenCalledWith('auth-jwt-token');

    // Switch to signup step 1 -> step 2
    act(() => {
      tree.update(<Probe initialMode={true} />);
    });
    act(() => {
      hookState.setName('Muhammad Faisal');
      hookState.setPhone('+966501234567');
      hookState.setEmail('faisal@remzik.app');
      hookState.setPassword('secret123');
      hookState.setConfirmPassword('secret123');
    });
    act(() => {
      hookState.handleNextToKyc();
    });

    expect(hookState.step).toBe(2);
    expect(hookState.kycFullName).toBe('Muhammad Faisal');

    await act(async () => {
      await hookState.handlePickDocument('id');
    });
    expect(hookState.idDocument).toEqual(
      expect.objectContaining({ name: 'id.pdf' }),
    );

    act(() => {
      tree.unmount();
    });
  });
});
