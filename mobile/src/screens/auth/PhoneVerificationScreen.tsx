/**
 * PhoneVerificationScreen - SMS Code Verification
 *
 * Task #43: Create PhoneVerificationScreen (1.5 hours)
 *
 * Features:
 * - 6-digit code input with auto-focus
 * - Verify button with loading state
 * - Exchange Firebase token for JWT with backend
 * - Save token and user to secure storage
 * - Update auth store with authenticated state
 * - Navigate to HomeScreen on success
 * - Error handling (inline + Alert for network errors)
 *
 * Flow:
 * 1. User enters 6-digit code from SMS
 * 2. Verify code with Firebase → Get Firebase ID token
 * 3. Exchange Firebase token for backend JWT
 * 4. Save JWT + user data to SecureStore
 * 5. Update auth store (login action)
 * 6. Navigate to home screen
 *
 * Dependencies:
 * - Firebase auth service (authService.verifyCode)
 * - Auth store (useAuthStore.login)
 * - React Navigation (navigate to home)
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import {
  TextInput,
  Button,
  Text,
  Card,
  HelperText,
  Title,
  Paragraph,
  IconButton,
} from 'react-native-paper';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { authService, AuthError } from '../../services/auth';
import { notificationService } from '../../services/notifications';
import { useAuthStore } from '../../stores/authStore';
import type { AuthStackParamList } from '../../navigation/AppNavigator';

// ═════════════════════════════════════════════════════════════════════════════
// TYPE DEFINITIONS
// ═════════════════════════════════════════════════════════════════════════════

type PhoneVerificationScreenRouteProp = RouteProp<AuthStackParamList, 'PhoneVerification'>;
type PhoneVerificationScreenNavigationProp = StackNavigationProp<AuthStackParamList, 'PhoneVerification'>;

// ═════════════════════════════════════════════════════════════════════════════
// PHONE VERIFICATION SCREEN COMPONENT
// ═════════════════════════════════════════════════════════════════════════════

export default function PhoneVerificationScreen() {
  // ─────────────────────────────────────────────────────────────────────────
  // NAVIGATION & ROUTE
  // ─────────────────────────────────────────────────────────────────────────

  const route = useRoute<PhoneVerificationScreenRouteProp>();
  const navigation = useNavigation<PhoneVerificationScreenNavigationProp>();
  const { phoneNumber, confirmation } = route.params;

  // ─────────────────────────────────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────────────────────────────────

  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Auth store actions
  const { login } = useAuthStore();

  // Input ref for auto-focus
  const codeInputRef = useRef<any>(null);

  // ─────────────────────────────────────────────────────────────────────────
  // EFFECTS
  // ─────────────────────────────────────────────────────────────────────────

  // Auto-focus on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      codeInputRef.current?.focus();
    }, 300);

    return () => clearTimeout(timer);
  }, []);

  // ─────────────────────────────────────────────────────────────────────────
  // VALIDATION
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Validate verification code format (6 digits)
   */
  const validateCode = (inputCode: string): boolean => {
    return /^\d{6}$/.test(inputCode);
  };

  const hasValidationError = code.length > 0 && !validateCode(code);

  // ─────────────────────────────────────────────────────────────────────────
  // HANDLERS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Verify code and complete authentication
   *
   * Full flow:
   * 1. Verify code with Firebase
   * 2. Get Firebase ID token
   * 3. Exchange for backend JWT
   * 4. Save to storage
   * 5. Update auth store
   * 6. Navigate to home
   */
  const handleVerifyCode = async () => {
    // Clear previous errors
    setError(null);

    // Validate code format
    if (!validateCode(code)) {
      setError('Please enter a valid 6-digit code');
      return;
    }

    setIsLoading(true);

    try {
      console.log('[PhoneVerificationScreen] Verifying code...');

      // ───────────────────────────────────────────────────────────────────────
      // STEP 1-3: Verify code + Get Firebase token + Exchange for JWT
      // ───────────────────────────────────────────────────────────────────────
      // authService.verifyCode handles all 3 steps internally
      const result = await authService.verifyCode(confirmation, code);

      console.log('[PhoneVerificationScreen] Authentication successful');

      // ───────────────────────────────────────────────────────────────────────
      // STEP 4-5: Save to storage + Update auth store
      // ───────────────────────────────────────────────────────────────────────
      // Auth store's login() handles saving to SecureStore
      // Map auth response to User type (backend returns lastLoginAt, we use it as createdAt)
      const user = {
        userID: result.user.userID,
        phoneNumber: result.user.phoneNumber,
        createdAt: result.user.lastLoginAt, // Use lastLoginAt as createdAt for now
      };
      await login(user, result.token);

      console.log('[PhoneVerificationScreen] Auth state updated');

      // ───────────────────────────────────────────────────────────────────────
      // STEP 6: Register device for push notifications (Task #55)
      // ───────────────────────────────────────────────────────────────────────
      console.log('[PhoneVerificationScreen] Requesting notification permissions...');
      try {
        // Request permissions first (iOS will show system dialog)
        const hasPermission = await notificationService.requestPermission();

        if (hasPermission) {
          console.log('[PhoneVerificationScreen] Notification permission granted');
          // Register device token with backend
          await notificationService.registerDeviceWithBackend();
          console.log('[PhoneVerificationScreen] Device registered for notifications successfully');
        } else {
          console.warn('[PhoneVerificationScreen] Notification permission denied by user');
        }
      } catch (notifError) {
        // Don't block login if notification registration fails
        console.error('[PhoneVerificationScreen] Failed to register for notifications:', notifError);
      }

      // ───────────────────────────────────────────────────────────────────────
      // STEP 7: Navigate to home screen
      // ───────────────────────────────────────────────────────────────────────
      // Navigation happens automatically - when login() updates isAuthenticated to true,
      // the RootNavigator in AppNavigator switches from Auth stack to Main stack
      console.log('[PhoneVerificationScreen] Navigation will switch to Main stack automatically');
    } catch (error) {
      console.error('[PhoneVerificationScreen] Verification failed:', error);

      const authError = error as AuthError;

      // Network errors → Show Alert
      if (
        authError.code === 'auth/network-request-failed' ||
        authError.code === 'backend/NetworkError'
      ) {
        Alert.alert(
          'Network Error',
          'Could not connect to server. Please check your internet connection and try again.',
          [{ text: 'OK' }]
        );
      }
      // Invalid code → Show inline
      else if (
        authError.code === 'auth/invalid-verification-code' ||
        authError.code === 'auth/code-expired'
      ) {
        setError(authError.message || 'Invalid or expired code. Please try again.');
      }
      // All other errors → Show inline
      else {
        setError(authError.message || 'Failed to verify code. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Handle code input change
   */
  const handleCodeChange = (text: string) => {
    // Only allow digits
    const digitsOnly = text.replace(/[^0-9]/g, '');
    // Limit to 6 digits
    const limitedCode = digitsOnly.slice(0, 6);
    setCode(limitedCode);
    setError(null); // Clear error on input change
  };

  /**
   * Handle back button press
   */
  const handleBack = () => {
    navigation.goBack();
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
        {/* Back Button */}
        <IconButton
          icon="arrow-left"
          size={24}
          onPress={handleBack}
          style={styles.backButton}
          disabled={isLoading}
        />

        {/* Header */}
        <View style={styles.header}>
          <Title style={styles.title}>Enter Verification Code</Title>
          <Paragraph style={styles.subtitle}>
            We sent a 6-digit code to{'\n'}
            <Text style={styles.phoneNumber}>{phoneNumber}</Text>
          </Paragraph>
        </View>

        {/* Verification Card */}
        <Card style={styles.card}>
          <Card.Content>
            {/* Code Input */}
            <TextInput
              ref={codeInputRef}
              label="6-Digit Code"
              placeholder="123456"
              value={code}
              onChangeText={handleCodeChange}
              keyboardType="number-pad"
              autoComplete="sms-otp"
              textContentType="oneTimeCode"
              mode="outlined"
              disabled={isLoading}
              error={hasValidationError || !!error}
              left={<TextInput.Icon icon="lock" />}
              style={styles.input}
              maxLength={6}
              placeholderTextColor="rgba(0,0,0,0.3)"
            />

            {/* Validation Error (inline) */}
            {hasValidationError && (
              <HelperText type="error" visible={hasValidationError}>
                Code must be exactly 6 digits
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
              Enter the code we sent to your phone to verify your identity.
            </Text>

            {/* Verify Button */}
            <Button
              mode="contained"
              onPress={handleVerifyCode}
              loading={isLoading}
              disabled={isLoading || code.length !== 6}
              style={styles.button}
              contentStyle={styles.buttonContent}
            >
              {isLoading ? 'Verifying...' : 'Verify Code'}
            </Button>

            {/* Resend Code (future enhancement) */}
            <Button
              mode="text"
              onPress={() => {
                Alert.alert('Resend Code', 'This feature will be added in a future update.');
              }}
              disabled={isLoading}
              style={styles.resendButton}
            >
              Didn't receive the code?
            </Button>
          </Card.Content>
        </Card>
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
  backButton: {
    position: 'absolute',
    top: 40,
    left: 10,
    zIndex: 10,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
    marginTop: 60,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 12,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
  },
  phoneNumber: {
    fontWeight: 'bold',
    color: '#000',
  },
  card: {
    elevation: 4,
    borderRadius: 12,
  },
  input: {
    marginBottom: 4,
    fontSize: 20,
    letterSpacing: 4,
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
  resendButton: {
    marginTop: 12,
  },
});
