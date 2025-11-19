/**
 * Playback Service for react-native-track-player
 *
 * This service handles background audio playback for the Play All feature.
 * It must be registered with TrackPlayer before using the player.
 *
 * MEMORY LEAK FIX: Event listeners are now properly stored and can be cleaned up.
 * These listeners handle system-level playback controls (lock screen, headphones, etc.)
 */

import TrackPlayer, { Event } from 'react-native-track-player';

// Track if service has been initialized to prevent duplicate listeners
let isServiceInitialized = false;
let serviceSubscriptions: any[] = [];

/**
 * Background playback service
 * This function will be executed when the app is in the background
 *
 * CRITICAL: This function is called by TrackPlayer and should only set up listeners once
 */
export async function PlaybackService() {
  // Prevent duplicate initialization
  if (isServiceInitialized) {
    console.log('[PlaybackService] Already initialized - skipping');
    return;
  }

  console.log('[PlaybackService] Initializing background playback service...');

  // Remote control event listeners (for lock screen, headphones, etc.)
  const playSubscription = TrackPlayer.addEventListener(Event.RemotePlay, () => TrackPlayer.play());
  serviceSubscriptions.push(playSubscription);

  const pauseSubscription = TrackPlayer.addEventListener(Event.RemotePause, () => TrackPlayer.pause());
  serviceSubscriptions.push(pauseSubscription);

  const stopSubscription = TrackPlayer.addEventListener(Event.RemoteStop, () => TrackPlayer.stop());
  serviceSubscriptions.push(stopSubscription);

  const nextSubscription = TrackPlayer.addEventListener(Event.RemoteNext, () => TrackPlayer.skipToNext());
  serviceSubscriptions.push(nextSubscription);

  const previousSubscription = TrackPlayer.addEventListener(Event.RemotePrevious, () => TrackPlayer.skipToPrevious());
  serviceSubscriptions.push(previousSubscription);

  isServiceInitialized = true;
  console.log('[PlaybackService] Background playback service initialized');
}

/**
 * Clean up playback service event listeners
 * Call this when the app is shutting down or when you need to reset the service
 */
export function cleanupPlaybackService(): void {
  if (!isServiceInitialized) {
    return;
  }

  console.log('[PlaybackService] Cleaning up background service listeners...');

  // Remove all subscriptions
  serviceSubscriptions.forEach((subscription) => {
    subscription.remove();
  });

  serviceSubscriptions = [];
  isServiceInitialized = false;

  console.log('[PlaybackService] Background service listeners cleaned up');
}
