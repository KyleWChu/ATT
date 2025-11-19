/**
 * App.tsx - Main Application Entry Point
 *
 * Updated for Task #44: React Navigation
 *
 * Features:
 * - Setup React Native Track Player for audio playback
 * - Setup React Native Paper theme provider
 * - Load stored auth state on startup
 * - React Navigation with Auth and Main stacks
 * - Auto-switch between stacks based on auth state
 */

import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View, ActivityIndicator } from 'react-native';
import { Provider as PaperProvider, Text } from 'react-native-paper';
import TrackPlayer from 'react-native-track-player';
import firebase from '@react-native-firebase/app';

// Navigation
import AppNavigator from './src/navigation/AppNavigator';

// Services
import { PlaybackService } from './src/services/playback-service';
import { setupPlayer } from './src/services/audioPlayer';
import { registerUnauthorizedHandler } from './src/services/api';

// Store
import { useAuthStore } from './src/stores/authStore';

// E2E Config
import { isE2EMode } from './src/config/e2eConfig';

// ═════════════════════════════════════════════════════════════════════════════
// APP COMPONENT
// ═════════════════════════════════════════════════════════════════════════════

export default function App() {
  // ─────────────────────────────────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────────────────────────────────

  const [isReady, setIsReady] = useState(false);

  // Auth store
  const { loadStoredAuth, handleUnauthorized } = useAuthStore();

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
        // Skip Firebase and TrackPlayer in E2E mode (they cause hangs)
        if (isE2EMode) {
          console.log('[App] E2E mode detected - skipping Firebase and TrackPlayer initialization');
        } else {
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
          await setupPlayer(); // Uses audioPlayer service wrapper
          await TrackPlayer.registerPlaybackService(() => PlaybackService);
          console.log('[App] Track Player ready');
        }

        // ───────────────────────────────────────────────────────────────────
        // STEP 3: Register unauthorized handler for API
        // ───────────────────────────────────────────────────────────────────
        registerUnauthorizedHandler(() => {
          handleUnauthorized();
        });

        // ───────────────────────────────────────────────────────────────────
        // STEP 4: Load stored auth state
        // ───────────────────────────────────────────────────────────────────
        // Skip loading auth in E2E mode (SecureStore can hang during tests)
        if (!isE2EMode) {
          console.log('[App] Loading stored auth state...');
          await loadStoredAuth();
          console.log('[App] Auth state loaded');
        } else {
          console.log('[App] E2E mode - skipping auth state load');
        }

        // Mark app as ready
        setIsReady(true);
      } catch (error) {
        console.error('[App] Initialization error:', error);
        // Still mark as ready to show login screen
        setIsReady(true);
      }
    };

    initializeApp();
  }, []);

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────

  // Show loading screen during initialization
  if (!isReady) {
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

  // Show app with React Navigation
  return (
    <PaperProvider>
      <AppNavigator />
      <StatusBar style="auto" />
    </PaperProvider>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// STYLES
// ═════════════════════════════════════════════════════════════════════════════

const styles = StyleSheet.create({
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
