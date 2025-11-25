/**
 * Audio Player Service
 *
 * Task #51: Implement audio player service with track-player (2 hours)
 *
 * Wraps react-native-track-player for Play All feature.
 * Handles queue management, playback controls, and background audio.
 *
 * Features:
 * - Initialize TrackPlayer with background audio capabilities
 * - Load queue of voice messages and start playback
 * - Play/pause/stop/skipNext controls
 * - Event handling for track changes and playback state
 * - Background audio support (lock screen, control center)
 *
 * Dependencies:
 * - react-native-track-player (installed)
 * - playback-service.ts (background playback service)
 */

import TrackPlayer, {
  Capability,
  Event,
  State,
  Track,
  AppKilledPlaybackBehavior,
  RepeatMode,
} from 'react-native-track-player';
import { VoiceMessage } from '../types';
import { storage } from './storage';

// ═════════════════════════════════════════════════════════════════════════════
// TYPE DEFINITIONS
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Event callback types for audio player
 */
export interface AudioPlayerEvents {
  /** Called when track changes (includes previous track info for marking as played) */
  onTrackChange?: (currentIndex: number, previousIndex: number | null) => void;

  /** Called when playback state changes */
  onPlaybackStateChange?: (isPlaying: boolean) => void;

  /** Called when playback error occurs */
  onError?: (error: Error) => void;
}

// ═════════════════════════════════════════════════════════════════════════════
// STATE
// ═════════════════════════════════════════════════════════════════════════════

let isPlayerInitialized = false;
let areEventListenersSetup = false;
let currentMessages: VoiceMessage[] = [];
let eventCallbacks: AudioPlayerEvents = {};

// Store event listener subscriptions for cleanup
let eventSubscriptions: any[] = [];

// ═════════════════════════════════════════════════════════════════════════════
// INITIALIZATION
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Initialize TrackPlayer with background audio capabilities
 *
 * Call this once on app startup (in App.tsx).
 * Safe to call multiple times - will only initialize once.
 *
 * @returns Promise that resolves when player is ready
 */
export async function setupPlayer(): Promise<void> {
  if (isPlayerInitialized) {
    console.log('[AudioPlayer] Already initialized');
    return;
  }

  try {
    console.log('[AudioPlayer] Initializing TrackPlayer...');

    // Setup player with background audio support
    await TrackPlayer.setupPlayer({
      // Wait for buffer to be ready before playing
      waitForBuffer: true,
    });

    // Configure capabilities for iOS Control Center and lock screen
    await TrackPlayer.updateOptions({
      // Background audio capabilities
      capabilities: [
        Capability.Play,
        Capability.Pause,
        Capability.Stop,
        Capability.SkipToNext,
      ],

      // Compact capabilities (lock screen)
      compactCapabilities: [Capability.Play, Capability.Pause, Capability.SkipToNext],

      // Android options
      android: {
        // Continue playing when app is killed
        appKilledPlaybackBehavior: AppKilledPlaybackBehavior.ContinuePlayback,
      },
    });

    // Set repeat mode to off (don't loop queue)
    await TrackPlayer.setRepeatMode(RepeatMode.Off);

    isPlayerInitialized = true;
    console.log('[AudioPlayer] TrackPlayer initialized successfully');
  } catch (error: any) {
    console.error('[AudioPlayer] Failed to initialize TrackPlayer:', error);
    throw new Error(`Failed to initialize audio player: ${error.message}`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// EVENT HANDLING
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Register event callbacks for audio player
 *
 * Used by audioStore to sync state with TrackPlayer events.
 *
 * @param callbacks - Event callback functions
 */
export function registerEventCallbacks(callbacks: AudioPlayerEvents): void {
  eventCallbacks = callbacks;
  console.log('[AudioPlayer] Event callbacks registered');
}

/**
 * Setup event listeners for TrackPlayer
 *
 * Listens to track changes and playback state changes.
 * Called internally when playAll() is invoked.
 * Uses a flag to ensure listeners are only registered once.
 */
function setupEventListeners(): void {
  // CRITICAL: Only set up event listeners once to prevent duplicates
  if (areEventListenersSetup) {
    console.log('[AudioPlayer] Event listeners already setup - skipping');
    return;
  }

  console.log('[AudioPlayer] Setting up event listeners...');

  // Track change event - fires when moving to next/previous track
  const trackChangeSubscription = TrackPlayer.addEventListener(Event.PlaybackTrackChanged, async (event) => {
    // event.nextTrack is the NEW track index
    // event.track is the PREVIOUS track index (can be null)
    const currentIndex = event.nextTrack ?? 0;
    const previousIndex = event.track ?? null;

    console.log(
      `[AudioPlayer] Track changed: ${previousIndex} → ${currentIndex}`
    );

    // Notify callback (audioStore will handle marking previous message as played)
    if (eventCallbacks.onTrackChange) {
      eventCallbacks.onTrackChange(currentIndex, previousIndex);
    }
  });
  eventSubscriptions.push(trackChangeSubscription);

  // Playback state change event
  const playbackStateSubscription = TrackPlayer.addEventListener(Event.PlaybackState, async (event) => {
    const isPlaying = event.state === State.Playing;
    console.log(`[AudioPlayer] Playback state: ${event.state} (playing: ${isPlaying})`);

    // Notify callback
    if (eventCallbacks.onPlaybackStateChange) {
      eventCallbacks.onPlaybackStateChange(isPlaying);
    }
  });
  eventSubscriptions.push(playbackStateSubscription);

  // Error events
  const errorSubscription = TrackPlayer.addEventListener(Event.PlaybackError, async (event) => {
    console.error('[AudioPlayer] Playback error:', event);

    if (eventCallbacks.onError) {
      eventCallbacks.onError(new Error('Playback error occurred'));
    }

    // Auto-skip to next track on error (don't interrupt playback flow)
    try {
      const queue = await TrackPlayer.getQueue();
      const currentIndex = await TrackPlayer.getCurrentTrack();

      // If there's a next track, skip to it
      if (currentIndex !== null && currentIndex < queue.length - 1) {
        console.log('[AudioPlayer] Auto-skipping to next track after error');
        await TrackPlayer.skipToNext();
      } else {
        // Last track failed - just stop
        console.log('[AudioPlayer] Last track failed - stopping playback');
        await TrackPlayer.stop();
      }
    } catch (error) {
      console.error('[AudioPlayer] Failed to handle playback error:', error);
    }
  });
  eventSubscriptions.push(errorSubscription);

  // Mark listeners as set up to prevent duplicates
  areEventListenersSetup = true;
  console.log('[AudioPlayer] Event listeners setup complete');
}

/**
 * Clean up event listeners
 *
 * CRITICAL: This removes all TrackPlayer event listeners to prevent memory leaks.
 * Call this when stopping playback or when the app no longer needs audio playback.
 */
function cleanupEventListeners(): void {
  if (!areEventListenersSetup) {
    console.log('[AudioPlayer] No event listeners to clean up');
    return;
  }

  console.log('[AudioPlayer] Cleaning up event listeners...');

  // Remove all event listener subscriptions
  eventSubscriptions.forEach((subscription) => {
    subscription.remove();
  });

  // Clear subscriptions array
  eventSubscriptions = [];

  // Reset flag
  areEventListenersSetup = false;

  console.log('[AudioPlayer] Event listeners cleaned up');
}

// ═════════════════════════════════════════════════════════════════════════════
// QUEUE MANAGEMENT
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Convert VoiceMessage to TrackPlayer Track format
 *
 * @param message - Voice message to convert
 * @param index - Index in queue (for unique ID)
 * @returns TrackPlayer Track object with authentication headers
 */
async function messageToTrack(message: VoiceMessage, index: number): Promise<Track> {
  // Load JWT token for authenticated proxy requests
  const token = await storage.loadToken();

  const track = {
    id: message.messageID, // Use messageID as track ID
    url: message.audioUrl, // Proxy URL (e.g., http://localhost:3000/messages/{id}/audio)
    title: `Message from ${message.senderPhoneNumber}`,
    artist: message.senderPhoneNumber,
    duration: message.duration,
    // Additional metadata for UI
    artwork: undefined, // No artwork for voice messages
    // CRITICAL: Include Authorization header for proxy endpoint
    headers: token
      ? {
          Authorization: `Bearer ${token}`,
        }
      : undefined,
  };

  console.log('[AudioPlayer] Created track:', {
    id: track.id,
    url: track.url,
    hasToken: !!token,
    hasHeaders: !!track.headers,
    headerKeys: track.headers ? Object.keys(track.headers) : [],
  });

  return track;
}

/**
 * Load queue of voice messages and start playback
 *
 * Main entry point for Play All feature.
 * Clears existing queue, loads new messages, and starts playing.
 *
 * @param messages - Array of unheard voice messages (from API)
 * @throws Error if player not initialized or messages array is empty
 */
export async function playAll(messages: VoiceMessage[]): Promise<void> {
  if (!isPlayerInitialized) {
    throw new Error('TrackPlayer not initialized. Call setupPlayer() first.');
  }

  if (!messages || messages.length === 0) {
    throw new Error('Cannot play empty message queue');
  }

  try {
    console.log(`[AudioPlayer] Loading ${messages.length} messages into queue...`);

    // Store messages for reference
    currentMessages = messages;

    // Setup event listeners
    setupEventListeners();

    // Reset player state
    await TrackPlayer.reset();

    // Convert messages to tracks (with authentication headers)
    const tracks: Track[] = await Promise.all(
      messages.map((message, index) => messageToTrack(message, index))
    );

    // Add tracks to queue
    await TrackPlayer.add(tracks);

    // Start playback from first track
    await TrackPlayer.play();

    console.log('[AudioPlayer] Playback started');
  } catch (error: any) {
    console.error('[AudioPlayer] Failed to start playback:', error);
    throw new Error(`Failed to start playback: ${error.message}`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// PLAYBACK CONTROLS
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Resume playback (if paused)
 */
export async function play(): Promise<void> {
  try {
    await TrackPlayer.play();
    console.log('[AudioPlayer] Playback resumed');
  } catch (error: any) {
    console.error('[AudioPlayer] Failed to play:', error);
    throw new Error(`Failed to resume playback: ${error.message}`);
  }
}

/**
 * Pause playback
 */
export async function pause(): Promise<void> {
  try {
    await TrackPlayer.pause();
    console.log('[AudioPlayer] Playback paused');
  } catch (error: any) {
    console.error('[AudioPlayer] Failed to pause:', error);
    throw new Error(`Failed to pause playback: ${error.message}`);
  }
}

/**
 * Stop playback and clear queue
 *
 * Call this when closing PlayAllScreen.
 * CRITICAL: This also cleans up event listeners to prevent memory leaks.
 */
export async function stop(): Promise<void> {
  try {
    await TrackPlayer.reset(); // Stop and clear queue
    currentMessages = [];

    // CRITICAL: Clean up event listeners to prevent memory leaks
    cleanupEventListeners();

    console.log('[AudioPlayer] Playback stopped and queue cleared');
  } catch (error: any) {
    console.error('[AudioPlayer] Failed to stop:', error);
    throw new Error(`Failed to stop playback: ${error.message}`);
  }
}

/**
 * Skip to next track in queue
 *
 * If already on last track, does nothing.
 */
export async function skipToNext(): Promise<void> {
  try {
    const queue = await TrackPlayer.getQueue();
    const currentIndex = await TrackPlayer.getCurrentTrack();

    // Check if there's a next track
    if (currentIndex !== null && currentIndex < queue.length - 1) {
      await TrackPlayer.skipToNext();
      console.log('[AudioPlayer] Skipped to next track');
    } else {
      console.log('[AudioPlayer] Already on last track - cannot skip');
    }
  } catch (error: any) {
    console.error('[AudioPlayer] Failed to skip:', error);
    throw new Error(`Failed to skip to next: ${error.message}`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// PLAYBACK RATE CONTROL
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Available playback speeds
 */
export const PLAYBACK_SPEEDS = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 2.5, 3.0];

/**
 * Set playback rate (speed)
 *
 * @param rate - Playback rate (0.5 to 3.0)
 */
export async function setPlaybackRate(rate: number): Promise<void> {
  try {
    await TrackPlayer.setRate(rate);
    console.log(`[AudioPlayer] Playback rate set to ${rate}x`);
  } catch (error: any) {
    console.error('[AudioPlayer] Failed to set playback rate:', error);
    throw new Error(`Failed to set playback rate: ${error.message}`);
  }
}

/**
 * Get current playback rate
 *
 * @returns Current playback rate
 */
export async function getPlaybackRate(): Promise<number> {
  try {
    const rate = await TrackPlayer.getRate();
    return rate;
  } catch (error: any) {
    console.error('[AudioPlayer] Failed to get playback rate:', error);
    return 1.0;
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// STATE QUERIES
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Get current track index
 *
 * @returns Current track index, or null if no track playing
 */
export async function getCurrentTrackIndex(): Promise<number | null> {
  try {
    const index = await TrackPlayer.getCurrentTrack();
    return index;
  } catch (error: any) {
    console.error('[AudioPlayer] Failed to get current track:', error);
    return null;
  }
}

/**
 * Get current playback state
 *
 * @returns true if currently playing, false otherwise
 */
export async function getIsPlaying(): Promise<boolean> {
  try {
    const state = await TrackPlayer.getState();
    return state === State.Playing;
  } catch (error: any) {
    console.error('[AudioPlayer] Failed to get playback state:', error);
    return false;
  }
}

/**
 * Get current messages in queue
 *
 * @returns Array of VoiceMessage objects currently in queue
 */
export function getCurrentMessages(): VoiceMessage[] {
  return currentMessages;
}

/**
 * Get message at specific index
 *
 * @param index - Index in queue
 * @returns VoiceMessage or null if index out of bounds
 */
export function getMessageAtIndex(index: number): VoiceMessage | null {
  if (index >= 0 && index < currentMessages.length) {
    return currentMessages[index];
  }
  return null;
}

// ═════════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═════════════════════════════════════════════════════════════════════════════

export const audioPlayer = {
  // Initialization
  setupPlayer,

  // Queue management
  playAll,

  // Playback controls
  play,
  pause,
  stop,
  skipToNext,

  // Playback rate
  setPlaybackRate,
  getPlaybackRate,
  PLAYBACK_SPEEDS,

  // State queries
  getCurrentTrackIndex,
  getIsPlaying,
  getCurrentMessages,
  getMessageAtIndex,

  // Event handling
  registerEventCallbacks,

  // Cleanup (for memory leak prevention)
  cleanup: cleanupEventListeners,
};

export default audioPlayer;
