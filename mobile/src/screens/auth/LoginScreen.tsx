/**
 * LoginScreen - Phone Number Authentication
 *
 * Task #42: Create LoginScreen (1.5 hours)
 *
 * Features:
 * - Phone number input with E.164 format validation (+1234567890)
 * - Send verification code button
 * - Loading states during Firebase call
 * - Error handling (inline + Alert for network errors)
 * - Navigate to PhoneVerificationScreen on success
 *
 * Dependencies:
 * - Firebase auth service (authService.sendVerificationCode)
 * - React Navigation (navigate to verification screen)
 */

import React, { useState, useRef } from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  TextInput as RNTextInput,
} from 'react-native';
import {
  TextInput,
  Button,
  Text,
  Card,
  HelperText,
  Title,
  Paragraph,
  Menu,
  Divider,
} from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { authService, AuthError } from '../../services/auth';
import { api } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import type { AuthStackParamList } from '../../navigation/AppNavigator';

// ═════════════════════════════════════════════════════════════════════════════
// TYPE DEFINITIONS
// ═════════════════════════════════════════════════════════════════════════════

type LoginScreenNavigationProp = StackNavigationProp<AuthStackParamList, 'Login'>;

// ═════════════════════════════════════════════════════════════════════════════
// LOGIN SCREEN COMPONENT
// ═════════════════════════════════════════════════════════════════════════════

export default function LoginScreen() {
  // ─────────────────────────────────────────────────────────────────────────
  // NAVIGATION & AUTH
  // ─────────────────────────────────────────────────────────────────────────

  const navigation = useNavigation<LoginScreenNavigationProp>();
  const { login } = useAuthStore();

  // ─────────────────────────────────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────────────────────────────────

  const [countryCode, setCountryCode] = useState('+1');
  const [phonePart1, setPhonePart1] = useState(''); // XXX
  const [phonePart2, setPhonePart2] = useState(''); // XXX
  const [phonePart3, setPhonePart3] = useState(''); // XXXX
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menuVisible, setMenuVisible] = useState(false);

  // Refs for auto-advancing between inputs
  const input1Ref = useRef<RNTextInput>(null);
  const input2Ref = useRef<RNTextInput>(null);
  const input3Ref = useRef<RNTextInput>(null);

  // ─────────────────────────────────────────────────────────────────────────
  // VALIDATION & HELPERS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Construct full E.164 phone number from segments
   */
  const getFullPhoneNumber = (): string => {
    return `${countryCode}${phonePart1}${phonePart2}${phonePart3}`;
  };

  /**
   * Validate phone number format (E.164)
   * Must start with + and have 10+ digits
   */
  const validatePhoneNumber = (phone: string): boolean => {
    // E.164 format: +[country code][number]
    // Example: +1234567890 (minimum)
    const e164Regex = /^\+[1-9]\d{9,14}$/;
    return e164Regex.test(phone);
  };

  /**
   * Check if phone number is complete (all segments filled)
   */
  const isPhoneComplete = (): boolean => {
    return phonePart1.length === 3 && phonePart2.length === 3 && phonePart3.length === 4;
  };

  const hasValidationError =
    (phonePart1.length > 0 || phonePart2.length > 0 || phonePart3.length > 0) &&
    isPhoneComplete() &&
    !validatePhoneNumber(getFullPhoneNumber());

  // ─────────────────────────────────────────────────────────────────────────
  // HANDLERS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Send verification code to phone number
   */
  const handleSendCode = async () => {
    // Clear previous errors
    setError(null);

    const fullPhoneNumber = getFullPhoneNumber();

    // Validate phone number
    if (!validatePhoneNumber(fullPhoneNumber)) {
      setError('Please enter a valid 10-digit phone number');
      return;
    }

    setIsLoading(true);

    try {
      console.log('[LoginScreen] Sending verification code to:', fullPhoneNumber);

      // Send SMS code via Firebase
      const confirmation = await authService.sendVerificationCode(fullPhoneNumber);

      console.log('[LoginScreen] Verification code sent successfully');

      // Navigate to verification screen
      navigation.navigate('PhoneVerification', {
        phoneNumber: fullPhoneNumber,
        confirmation,
      });
    } catch (error) {
      console.error('[LoginScreen] Failed to send code:', error);

      const authError = error as AuthError;

      // Network errors → Show Alert
      if (authError.code === 'auth/network-request-failed') {
        Alert.alert(
          'Network Error',
          'Could not connect to server. Please check your internet connection and try again.',
          [{ text: 'OK' }]
        );
      }
      // Rate limiting → Show Alert
      else if (authError.code === 'auth/too-many-requests') {
        Alert.alert(
          'Too Many Attempts',
          'You have made too many attempts. Please try again later.',
          [{ text: 'OK' }]
        );
      }
      // All other errors → Show inline
      else {
        setError(authError.message || 'Failed to send verification code');
      }
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Handle paste event - distribute digits across inputs
   */
  const handlePaste = (text: string) => {
    // Extract only digits
    const digits = text.replace(/\D/g, '');

    // Remove country code if present (assumes +1)
    const phoneDigits = digits.startsWith('1') && digits.length === 11 ? digits.slice(1) : digits;

    if (phoneDigits.length >= 10) {
      setPhonePart1(phoneDigits.slice(0, 3));
      setPhonePart2(phoneDigits.slice(3, 6));
      setPhonePart3(phoneDigits.slice(6, 10));
      setError(null);
      // Focus on last input after paste
      setTimeout(() => input3Ref.current?.focus(), 0);
    }
  };

  /**
   * Handle input change for phone part 1 (first 3 digits)
   */
  const handlePart1Change = (text: string) => {
    // Check if this is a paste operation
    if (text.length > 3) {
      handlePaste(text);
      return;
    }

    const digits = text.replace(/\D/g, '');
    setPhonePart1(digits.slice(0, 3));
    setError(null);

    // Auto-advance to next input when 3 digits entered
    if (digits.length === 3) {
      input2Ref.current?.focus();
    }
  };

  /**
   * Handle input change for phone part 2 (middle 3 digits)
   */
  const handlePart2Change = (text: string) => {
    // Check if this is a paste operation
    if (text.length > 3) {
      handlePaste(text);
      return;
    }

    const digits = text.replace(/\D/g, '');
    setPhonePart2(digits.slice(0, 3));
    setError(null);

    // Auto-advance to next input when 3 digits entered
    if (digits.length === 3) {
      input3Ref.current?.focus();
    }
  };

  /**
   * Handle key press for phone part 2 - backspace to previous input
   */
  const handlePart2KeyPress = (e: any) => {
    if (e.nativeEvent.key === 'Backspace' && phonePart2.length === 0) {
      input1Ref.current?.focus();
    }
  };

  /**
   * Handle input change for phone part 3 (last 4 digits)
   */
  const handlePart3Change = (text: string) => {
    // Check if this is a paste operation
    if (text.length > 4) {
      handlePaste(text);
      return;
    }

    const digits = text.replace(/\D/g, '');
    setPhonePart3(digits.slice(0, 4));
    setError(null);
  };

  /**
   * Handle key press for phone part 3 - backspace to previous input
   */
  const handlePart3KeyPress = (e: any) => {
    if (e.nativeEvent.key === 'Backspace' && phonePart3.length === 0) {
      input2Ref.current?.focus();
    }
  };

  /**
   * Handle test account login (dev mode only)
   * Bypasses Firebase and uses backend test tokens
   */
  const handleTestLogin = async (accountNumber: 1 | 2) => {
    setIsLoading(true);
    setError(null);

    try {
      const testToken = accountNumber === 1 ? 'test-user-1' : 'test-user-2';
      console.log(`[LoginScreen] Logging in with ${testToken}`);

      // Call backend auth endpoint with test token
      const result = await api.auth.authenticateWithTestToken(testToken);

      // Map auth response to User type (backend returns lastLoginAt, we use it as createdAt)
      const user = {
        userID: result.user.userID,
        phoneNumber: result.user.phoneNumber,
        createdAt: result.user.lastLoginAt, // Use lastLoginAt as createdAt for now
      };

      // Save to auth store (will navigate to main app automatically)
      await login(user, result.token);

      console.log('[LoginScreen] Test login successful');
    } catch (error: any) {
      console.error('[LoginScreen] Test login failed:', error);

      if (error.message) {
        setError(error.message);
      } else {
        setError('Failed to log in with test account. Please check backend is running.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.header}>
          <Title style={styles.title}>After the Tone</Title>
          <Paragraph style={styles.subtitle}>Sign in with your phone number</Paragraph>
        </View>

        {/* Login Card */}
        <Card style={styles.card}>
          <Card.Content>
            {/* Country Code Selector */}
            <Text style={styles.label}>Country</Text>
            <Menu
              visible={menuVisible}
              onDismiss={() => setMenuVisible(false)}
              anchor={
                <Button
                  mode="outlined"
                  onPress={() => setMenuVisible(true)}
                  icon="chevron-down"
                  contentStyle={styles.countryButtonContent}
                  style={styles.countryButton}
                  disabled={isLoading}
                >
                  +1 🇺🇸 United States
                </Button>
              }
            >
              <Menu.Item
                onPress={() => {
                  setCountryCode('+1');
                  setMenuVisible(false);
                }}
                title="+1 🇺🇸 United States"
              />
            </Menu>

            {/* Phone Number Segmented Input */}
            <Text style={styles.label}>Phone Number</Text>
            <View style={styles.phoneInputContainer}>
              {/* Part 1: XXX */}
              <TextInput
                ref={input1Ref}
                value={phonePart1}
                onChangeText={handlePart1Change}
                keyboardType="number-pad"
                maxLength={3}
                mode="outlined"
                disabled={isLoading}
                error={hasValidationError || !!error}
                style={styles.phoneInputPart}
                placeholder="555"
                placeholderTextColor="rgba(0,0,0,0.3)"
                autoFocus
              />

              <Text style={styles.phoneSeparator}>-</Text>

              {/* Part 2: XXX */}
              <TextInput
                ref={input2Ref}
                value={phonePart2}
                onChangeText={handlePart2Change}
                onKeyPress={handlePart2KeyPress}
                keyboardType="number-pad"
                maxLength={3}
                mode="outlined"
                disabled={isLoading}
                error={hasValidationError || !!error}
                style={styles.phoneInputPart}
                placeholder="123"
                placeholderTextColor="rgba(0,0,0,0.3)"
              />

              <Text style={styles.phoneSeparator}>-</Text>

              {/* Part 3: XXXX */}
              <TextInput
                ref={input3Ref}
                value={phonePart3}
                onChangeText={handlePart3Change}
                onKeyPress={handlePart3KeyPress}
                keyboardType="number-pad"
                maxLength={4}
                mode="outlined"
                disabled={isLoading}
                error={hasValidationError || !!error}
                style={styles.phoneInputPartLast}
                placeholder="4567"
                placeholderTextColor="rgba(0,0,0,0.3)"
              />
            </View>

            {/* Validation Error (inline) */}
            {hasValidationError && (
              <HelperText type="error" visible={hasValidationError}>
                Please enter a valid 10-digit phone number
              </HelperText>
            )}

            {/* API Error (inline) */}
            {error && (
              <HelperText type="error" visible={!!error}>
                {error}
              </HelperText>
            )}

            {/* Info Text */}
            <Text style={styles.infoText}>
              We'll send you a 6-digit verification code via SMS.
            </Text>

            {/* Send Code Button */}
            <Button
              mode="contained"
              onPress={handleSendCode}
              loading={isLoading}
              disabled={isLoading || !isPhoneComplete() || hasValidationError}
              style={styles.button}
              contentStyle={styles.buttonContent}
            >
              {isLoading ? 'Sending Code...' : 'Send Verification Code'}
            </Button>
          </Card.Content>
        </Card>

        {/* Dev Tools - Test Account Login */}
        {__DEV__ && !process.env.EXPO_PUBLIC_HIDE_DEV_TOOLS && (
          <Card style={styles.devCard}>
            <Card.Content>
              <View style={styles.devHeader}>
                <Text style={styles.devLabel}>Development Mode</Text>
              </View>
              <Divider style={styles.devDivider} />
              <Text style={styles.devDescription}>
                Bypass Firebase auth and log in with backend test tokens:
              </Text>
              <View style={styles.devButtonsContainer}>
                <Button
                  mode="outlined"
                  onPress={() => handleTestLogin(1)}
                  disabled={isLoading}
                  style={styles.devButton}
                  icon="account-circle"
                >
                  Test Account 1
                </Button>
                <Button
                  mode="outlined"
                  onPress={() => handleTestLogin(2)}
                  disabled={isLoading}
                  style={styles.devButton}
                  icon="account-circle"
                >
                  Test Account 2
                </Button>
              </View>
              <Text style={styles.devHint}>
                Uses test-user-1 / test-user-2 tokens
              </Text>
            </Card.Content>
          </Card>
        )}

        {/* Footer */}
        <View style={styles.footer}>
          <Paragraph style={styles.footerText}>
            By continuing, you agree to our Terms of Service and Privacy Policy.
          </Paragraph>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// STYLES
// ═════════════════════════════════════════════════════════════════════════════

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  card: {
    elevation: 4,
    borderRadius: 12,
  },
  label: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
    marginTop: 8,
  },
  countryButton: {
    marginBottom: 16,
    justifyContent: 'flex-start',
  },
  countryButtonContent: {
    justifyContent: 'space-between',
    flexDirection: 'row-reverse',
  },
  phoneInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  phoneInputPart: {
    flex: 1,
    textAlign: 'center',
  },
  phoneInputPartLast: {
    flex: 1.3,
    textAlign: 'center',
  },
  phoneSeparator: {
    fontSize: 20,
    color: '#666',
    marginHorizontal: 4,
    fontWeight: 'bold',
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    marginTop: 12,
    marginBottom: 20,
    lineHeight: 20,
  },
  button: {
    marginTop: 8,
  },
  buttonContent: {
    paddingVertical: 6,
  },
  footer: {
    marginTop: 32,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
    lineHeight: 18,
  },
  // Dev Tools Styles
  devCard: {
    elevation: 2,
    borderRadius: 12,
    marginTop: 16,
    backgroundColor: '#fff9e6',
    borderWidth: 2,
    borderColor: '#ffc107',
  },
  devHeader: {
    alignItems: 'center',
    marginBottom: 8,
  },
  devLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#f57c00',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  devDivider: {
    marginBottom: 12,
    backgroundColor: '#ffc107',
  },
  devDescription: {
    fontSize: 13,
    color: '#666',
    marginBottom: 12,
    textAlign: 'center',
  },
  devButtonsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
  },
  devButton: {
    flex: 1,
    borderColor: '#ff9800',
  },
  devHint: {
    fontSize: 11,
    color: '#999',
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
