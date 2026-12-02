import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Dimensions, FlatList, Platform } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { LoginScreen } from './Login';
import { OnboardingCarousel } from './OnboardingCarousel';
import { SplashScreen } from './SplashScreen';
import { WelcomeScreen } from './WelcomScreen';
import { useLoginFlow } from '../../components/auth/useLoginFlow';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 20, bottom: 34, left: 0, right: 0 }),
}));

jest.mock(
  '@react-native-community/datetimepicker',
  () => ({
    DateTimePickerAndroid: {
      open: jest.fn(),
    },
  }),
  { virtual: true },
);

jest.mock(
  '../../components/auth/useLoginFlow',
  () => ({
    useLoginFlow: jest.fn(),
  }),
  { virtual: true },
);

jest.mock(
  '../../components/auth/AuthHeader',
  () => {
    const ReactLocal = require('react');
    const { Text } = require('react-native');
    return {
      AuthHeader: ({ step, isSignUp }: { step: number; isSignUp: boolean }) => (
        <Text>{`Header step=${step} isSignUp=${String(isSignUp)}`}</Text>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/auth/LoginForm',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      LoginForm: ({ onLogin }: { onLogin: () => void }) => (
        <View>
          <Text>Login Form</Text>
          <TouchableOpacity onPress={onLogin}>
            <Text>Submit Login</Text>
          </TouchableOpacity>
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/auth/SignupStep1Form',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      SignupStep1Form: ({ onNext }: { onNext: () => void }) => (
        <View>
          <Text>Signup Step 1</Text>
          <TouchableOpacity onPress={onNext}>
            <Text>Next To KYC</Text>
          </TouchableOpacity>
        </View>
      ),
    };
  },
  { virtual: true },
);

jest.mock(
  '../../components/auth/KycStep2Form',
  () => {
    const ReactLocal = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return {
      KycStep2Form: ({
        onBack,
        onSubmit,
        openDatePicker,
      }: {
        onBack: () => void;
        onSubmit: () => void;
        openDatePicker: () => void;
      }) => (
        <View>
          <Text>KYC Step 2</Text>
          <TouchableOpacity onPress={openDatePicker}>
            <Text>Pick DOB</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onBack}>
            <Text>Back To Step 1</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onSubmit}>
            <Text>Complete Signup</Text>
          </TouchableOpacity>
        </View>
      ),
    };
  },
  { virtual: true },
);

const mockSetIsSignUp = jest.fn();
const mockSetStep = jest.fn();
const mockSetEmail = jest.fn();
const mockSetPassword = jest.fn();
const mockSetConfirmPassword = jest.fn();
const mockSetName = jest.fn();
const mockSetPhone = jest.fn();
const mockSetKycFullName = jest.fn();
const mockSetDob = jest.fn();
const mockSetShowIosDatePicker = jest.fn();
const mockHandleLogin = jest.fn();
const mockHandleNextToKyc = jest.fn();
const mockHandlePickDocument = jest.fn();
const mockHandleFinalSubmit = jest.fn();

const defaultFlowState = {
  isSignUp: false,
  setIsSignUp: mockSetIsSignUp,
  step: 0,
  setStep: mockSetStep,
  email: 'faisal@remzik.app',
  setEmail: mockSetEmail,
  password: 'secret',
  setPassword: mockSetPassword,
  confirmPassword: 'secret',
  setConfirmPassword: mockSetConfirmPassword,
  name: 'Muhammad Faisal',
  setName: mockSetName,
  phone: '+966500000000',
  setPhone: mockSetPhone,
  kycFullName: 'Muhammad Faisal',
  setKycFullName: mockSetKycFullName,
  dob: new Date('1999-05-15T00:00:00.000Z'),
  setDob: mockSetDob,
  showIosDatePicker: false,
  setShowIosDatePicker: mockSetShowIosDatePicker,
  idDocument: null,
  addressProof: null,
  isSubmitting: false,
  handleLogin: mockHandleLogin,
  handleNextToKyc: mockHandleNextToKyc,
  handlePickDocument: mockHandlePickDocument,
  handleFinalSubmit: mockHandleFinalSubmit,
};

const mockedUseLoginFlow = useLoginFlow as jest.Mock;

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

describe('Auth Screens', () => {
  const navigateMock = jest.fn();
  const replaceMock = jest.fn();
  const navigation = { navigate: navigateMock, replace: replaceMock };

  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseLoginFlow.mockReturnValue(defaultFlowState);
  });

  it('SplashScreen renders branding and calls onFinish after timer', () => {
    jest.useFakeTimers();
    const onFinish = jest.fn();
    let tree!: renderer.ReactTestRenderer;

    act(() => {
      tree = renderer.create(<SplashScreen onFinish={onFinish} />);
    });

    expect(collectTexts(tree)).toContain('REMZIK');
    expect(collectTexts(tree)).toContain('Real-World Asset Protocol');
    expect(onFinish).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(2500);
    });

    expect(onFinish).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('WelcomeScreen renders metrics and navigates to OnboardingCarousel or Login', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<WelcomeScreen navigation={navigation} />);
    });

    expect(collectTexts(tree)).toContain('8.4% - 11.2%');
    expect(collectTexts(tree)).toContain('ERC-3643 RWA');

    act(() => {
      findPressableByText(tree, 'Get Started').props.onPress();
    });
    expect(navigateMock).toHaveBeenCalledWith('OnboardingCarousel');

    act(() => {
      findPressableByText(tree, 'Log In to Account').props.onPress();
    });
    expect(navigateMock).toHaveBeenCalledWith('Login');
  });

  it('OnboardingCarousel advances slides and replaces with Login signup mode or Skip', () => {
    jest.useFakeTimers();
    const { width } = Dimensions.get('window');
    const scrollToIndexSpy = jest
      .spyOn(FlatList.prototype, 'scrollToIndex')
      .mockImplementation(() => {});

    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<OnboardingCarousel navigation={navigation} />);
      jest.runOnlyPendingTimers();
    });

    expect(collectTexts(tree)).toContain('Real Assets. Real Ownership.');
    const flatList = tree.root.findByType(FlatList);

    act(() => {
      findPressableByText(tree, 'Continue').props.onPress();
      jest.runOnlyPendingTimers();
    });
    expect(scrollToIndexSpy).toHaveBeenCalledWith({ index: 1, animated: true });

    act(() => {
      flatList.props.onScroll({ nativeEvent: { contentOffset: { x: width } } });
      jest.runOnlyPendingTimers();
    });
    expect(collectTexts(tree)).toContain('Earn Consistent Yields');

    act(() => {
      findPressableByText(tree, 'Continue').props.onPress();
      jest.runOnlyPendingTimers();
    });
    expect(scrollToIndexSpy).toHaveBeenCalledWith({ index: 2, animated: true });

    act(() => {
      flatList.props.onScroll({
        nativeEvent: { contentOffset: { x: width * 2 } },
      });
      jest.runOnlyPendingTimers();
    });
    expect(collectTexts(tree)).toContain('Global Fintech Security');

    act(() => {
      findPressableByText(tree, 'Get Started').props.onPress();
      jest.runOnlyPendingTimers();
    });
    expect(replaceMock).toHaveBeenCalledWith('Login', { mode: 'signup' });

    act(() => {
      findPressableByText(tree, 'Skip').props.onPress();
      jest.runOnlyPendingTimers();
    });
    expect(replaceMock).toHaveBeenCalledTimes(2);

    scrollToIndexSpy.mockRestore();
    jest.useRealTimers();
  });

  it('LoginScreen handles login, signup steps, and Android DOB date picker', () => {
    Platform.OS = 'android';
    let tree!: renderer.ReactTestRenderer;

    act(() => {
      tree = renderer.create(
        <LoginScreen route={{ params: undefined } as any} />,
      );
    });

    expect(collectTexts(tree)).toContain('Login Form');
    act(() => {
      findPressableByText(tree, 'Submit Login').props.onPress();
    });
    expect(mockHandleLogin).toHaveBeenCalledTimes(1);

    act(() => {
      findPressableByText(tree, 'Sign Up').props.onPress();
    });
    expect(mockSetIsSignUp).toHaveBeenCalledWith(true);
    expect(mockSetStep).toHaveBeenCalledWith(1);

    mockedUseLoginFlow.mockReturnValueOnce({
      ...defaultFlowState,
      isSignUp: true,
      step: 1,
    });
    act(() => {
      tree.update(
        <LoginScreen route={{ params: { mode: 'signup' } } as any} />,
      );
    });
    expect(collectTexts(tree)).toContain('Signup Step 1');
    act(() => {
      findPressableByText(tree, 'Next To KYC').props.onPress();
    });
    expect(mockHandleNextToKyc).toHaveBeenCalledTimes(1);

    mockedUseLoginFlow.mockReturnValueOnce({
      ...defaultFlowState,
      isSignUp: true,
      step: 2,
    });
    act(() => {
      tree.update(
        <LoginScreen route={{ params: { mode: 'signup' } } as any} />,
      );
    });
    expect(collectTexts(tree)).toContain('KYC Step 2');

    act(() => {
      findPressableByText(tree, 'Pick DOB').props.onPress();
    });
    expect(DateTimePickerAndroid.open).toHaveBeenCalledTimes(1);

    const pickerConfig = (DateTimePickerAndroid.open as jest.Mock).mock
      .calls[0][0];
    const nextDob = new Date('2000-01-01T00:00:00.000Z');
    act(() => {
      pickerConfig.onChange({ type: 'set' }, nextDob);
    });
    expect(mockSetDob).toHaveBeenCalledWith(nextDob);

    act(() => {
      findPressableByText(tree, 'Back To Step 1').props.onPress();
    });
    expect(mockSetStep).toHaveBeenCalledWith(1);

    act(() => {
      findPressableByText(tree, 'Complete Signup').props.onPress();
    });
    expect(mockHandleFinalSubmit).toHaveBeenCalledTimes(1);
  });
});
