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

import React, { useState } from 'react';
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
} from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { authService, AuthError } from '../../services/auth';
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
  // NAVIGATION
  // ─────────────────────────────────────────────────────────────────────────

  const navigation = useNavigation<LoginScreenNavigationProp>();

  // ─────────────────────────────────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────────────────────────────────

  const [phoneNumber, setPhoneNumber] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ─────────────────────────────────────────────────────────────────────────
  // VALIDATION
  // ─────────────────────────────────────────────────────────────────────────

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

  const hasValidationError = phoneNumber.length > 0 && !validatePhoneNumber(phoneNumber);

  // ─────────────────────────────────────────────────────────────────────────
  // HANDLERS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Send verification code to phone number
   */
  const handleSendCode = async () => {
    // Clear previous errors
    setError(null);

    // Validate phone number
    if (!validatePhoneNumber(phoneNumber)) {
      setError('Please enter a valid phone number in format: +1234567890');
      return;
    }

    setIsLoading(true);

    try {
      console.log('[LoginScreen] Sending verification code to:', phoneNumber);

      // Send SMS code via Firebase
      const confirmation = await authService.sendVerificationCode(phoneNumber);

      console.log('[LoginScreen] Verification code sent successfully');

      // Navigate to verification screen
      navigation.navigate('PhoneVerification', {
        phoneNumber,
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
   * Handle phone number input change
   */
  const handlePhoneChange = (text: string) => {
    setPhoneNumber(text);
    setError(null); // Clear error on input change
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
            {/* Phone Number Input */}
            <TextInput
              label="Phone Number"
              placeholder="+1234567890"
              value={phoneNumber}
              onChangeText={handlePhoneChange}
              keyboardType="phone-pad"
              autoCapitalize="none"
              autoComplete="tel"
              textContentType="telephoneNumber"
              mode="outlined"
              disabled={isLoading}
              error={hasValidationError || !!error}
              left={<TextInput.Icon icon="phone" />}
              style={styles.input}
            />

            {/* Validation Error (inline) */}
            {hasValidationError && (
              <HelperText type="error" visible={hasValidationError}>
                Format: +[country code][number] (e.g., +1234567890)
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
              disabled={isLoading || !phoneNumber || hasValidationError}
              style={styles.button}
              contentStyle={styles.buttonContent}
            >
              {isLoading ? 'Sending Code...' : 'Send Verification Code'}
            </Button>
          </Card.Content>
        </Card>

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
  input: {
    marginBottom: 4,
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
});
