import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, ActivityIndicator } from 'react-native';
import TrackPlayer from 'react-native-track-player';
import { PlaybackService } from './src/services/playback-service';

export default function App() {
  const [isPlayerReady, setIsPlayerReady] = useState(false);

  useEffect(() => {
    // Setup track player for audio playback
    const setupPlayer = async () => {
      try {
        await TrackPlayer.setupPlayer();
        await TrackPlayer.registerPlaybackService(() => PlaybackService);
        setIsPlayerReady(true);
      } catch (error) {
        console.error('Error setting up TrackPlayer:', error);
      }
    };

    setupPlayer();

    // Note: TrackPlayer.destroy() was removed in newer versions
    // Cleanup happens automatically on app unmount
  }, []);

  if (!isPlayerReady) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Setting up audio...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>After the Tone</Text>
      <Text style={styles.subtitle}>Voice Messaging MVP</Text>
      <Text style={styles.info}>
        ✅ React Native project configured{'\n'}
        ✅ Audio libraries installed{'\n'}
        ✅ Firebase SDK installed{'\n'}
        {'\n'}
        📝 Next: Run pod install on macOS{'\n'}
        📝 Then: Add GoogleService-Info.plist
      </Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 24,
  },
  info: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
});
