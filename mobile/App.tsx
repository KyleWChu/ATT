/**
 * App.tsx - Main Application Entry Point
 *
 * Updated for Task #42-43: Authentication Screens
 *
 * Features:
 * - Setup React Native Track Player for audio playback
 * - Setup React Native Paper theme provider
 * - Load stored auth state on startup
 * - Conditionally render screens based on auth state
 * - Simple navigation between Login → Verification → Home
 *
 * TODO: Task #44 will replace this with proper React Navigation setup
 */

import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View, ActivityIndicator } from 'react-native';
import { Provider as PaperProvider, Text } from 'react-native-paper';
import TrackPlayer from 'react-native-track-player';
import type { FirebaseAuthTypes } from '@react-native-firebase/auth';
import firebase from '@react-native-firebase/app';

// Services
import { PlaybackService } from './src/services/playback-service';
import { registerUnauthorizedHandler } from './src/services/api';

// Screens
import LoginScreen from './src/screens/auth/LoginScreen';
import PhoneVerificationScreen from './src/screens/auth/PhoneVerificationScreen';
import HomeScreen from './src/screens/HomeScreen';

// Store
import { useAuthStore } from './src/stores/authStore';

// ═════════════════════════════════════════════════════════════════════════════
// TYPE DEFINITIONS
// ═════════════════════════════════════════════════════════════════════════════

type Screen = 'loading' | 'login' | 'verification' | 'home';

interface VerificationState {
  phoneNumber: string;
  confirmation: FirebaseAuthTypes.ConfirmationResult;
}

// ═════════════════════════════════════════════════════════════════════════════
// APP COMPONENT
// ═════════════════════════════════════════════════════════════════════════════

export default function App() {
  // ─────────────────────────────────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────────────────────────────────

  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const [currentScreen, setCurrentScreen] = useState<Screen>('loading');
  const [verificationState, setVerificationState] = useState<VerificationState | null>(null);

  // Auth store
  const { isAuthenticated, loadStoredAuth, handleUnauthorized } = useAuthStore();

  // ─────────────────────────────────────────────────────────────────────────
  // EFFECTS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Initialize app on mount
   * 1. Initialize Firebase
   * 2. Setup Track Player for audio playback
   * 3. Register unauthorized handler for API
   * 4. Load stored auth state
   */
  useEffect(() => {
    const initializeApp = async () => {
      try {
        // ───────────────────────────────────────────────────────────────────
        // STEP 1: Initialize Firebase
        // ───────────────────────────────────────────────────────────────────
        // Manually initialize Firebase with config (plist auto-init not working)
        try {
          // Check if already initialized
          if (firebase.apps.length === 0) {
            console.log('[App] Initializing Firebase manually...');
            await firebase.initializeApp({
              apiKey: 'AIzaSyDdRJOojpauC1XLSl1f5LK6uGGi334akBE',
              appId: '1:135420294860:ios:f8cc29ffe326a0f504b469',
              projectId: 'att-voice-messaging-793d8',
              storageBucket: 'att-voice-messaging-793d8.firebasestorage.app',
              messagingSenderId: '135420294860',
              databaseURL: 'https://att-voice-messaging-793d8-default-rtdb.firebaseio.com',
            });
            console.log('[App] Firebase initialized successfully');
          } else {
            console.log('[App] Firebase already initialized');
          }
        } catch (error) {
          console.error('[App] Firebase initialization failed:', error);
          throw error;
        }

        // ───────────────────────────────────────────────────────────────────
        // STEP 2: Setup Track Player
        // ───────────────────────────────────────────────────────────────────
        console.log('[App] Setting up Track Player...');
        await TrackPlayer.setupPlayer();
        await TrackPlayer.registerPlaybackService(() => PlaybackService);
        setIsPlayerReady(true);
        console.log('[App] Track Player ready');

        // ───────────────────────────────────────────────────────────────────
        // STEP 3: Register unauthorized handler for API
        // ───────────────────────────────────────────────────────────────────
        registerUnauthorizedHandler(() => {
          handleUnauthorized();
        });

        // ───────────────────────────────────────────────────────────────────
        // STEP 4: Load stored auth state
        // ───────────────────────────────────────────────────────────────────
        console.log('[App] Loading stored auth state...');
        const hasAuth = await loadStoredAuth();

        if (hasAuth) {
          console.log('[App] User is authenticated - showing home screen');
          setCurrentScreen('home');
        } else {
          console.log('[App] No auth state - showing login screen');
          setCurrentScreen('login');
        }
      } catch (error) {
        console.error('[App] Initialization error:', error);
        // Still show login screen even if there's an error
        setCurrentScreen('login');
      }
    };

    initializeApp();
  }, []);

  /**
   * Update screen when auth state changes
   */
  useEffect(() => {
    if (isAuthenticated && currentScreen !== 'home') {
      setCurrentScreen('home');
    } else if (!isAuthenticated && currentScreen === 'home') {
      setCurrentScreen('login');
    }
  }, [isAuthenticated]);

  // ─────────────────────────────────────────────────────────────────────────
  // NAVIGATION HANDLERS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Navigate from Login → Verification
   */
  const handleNavigateToVerification = (
    phoneNumber: string,
    confirmation: FirebaseAuthTypes.ConfirmationResult
  ) => {
    setVerificationState({ phoneNumber, confirmation });
    setCurrentScreen('verification');
  };

  /**
   * Navigate from Verification → Home
   */
  const handleNavigateToHome = () => {
    setCurrentScreen('home');
  };

  /**
   * Navigate from Verification → Login (back button)
   */
  const handleNavigateBackToLogin = () => {
    setVerificationState(null);
    setCurrentScreen('login');
  };

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER LOADING SCREEN
  // ─────────────────────────────────────────────────────────────────────────

  if (!isPlayerReady || currentScreen === 'loading') {
    return (
      <PaperProvider>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6200ee" />
          <Text style={styles.loadingText}>Setting up After the Tone...</Text>
        </View>
        <StatusBar style="auto" />
      </PaperProvider>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER CURRENT SCREEN
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <PaperProvider>
      <View style={styles.container}>
        {/* Login Screen */}
        {currentScreen === 'login' && (
          <LoginScreen onNavigateToVerification={handleNavigateToVerification} />
        )}

        {/* Verification Screen */}
        {currentScreen === 'verification' && verificationState && (
          <PhoneVerificationScreen
            phoneNumber={verificationState.phoneNumber}
            confirmation={verificationState.confirmation}
            onNavigateToHome={handleNavigateToHome}
            onNavigateBack={handleNavigateBackToLogin}
          />
        )}

        {/* Home Screen */}
        {currentScreen === 'home' && <HomeScreen />}

        <StatusBar style="auto" />
      </View>
    </PaperProvider>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// STYLES
// ═════════════════════════════════════════════════════════════════════════════

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
});
