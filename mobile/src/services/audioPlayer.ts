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
let currentMessages: VoiceMessage[] = [];
let eventCallbacks: AudioPlayerEvents = {};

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

      // Continue playing when app is killed (iOS)
      appKilledPlaybackBehavior: AppKilledPlaybackBehavior.ContinuePlayback,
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
 */
function setupEventListeners(): void {
  // Track change event - fires when moving to next/previous track
  TrackPlayer.addEventListener(Event.PlaybackTrackChanged, async (event) => {
    // event.track is the NEW track index
    // event.lastTrack is the PREVIOUS track index (can be undefined)
    const currentIndex = event.track ?? 0;
    const previousIndex = event.lastTrack ?? null;

    console.log(
      `[AudioPlayer] Track changed: ${previousIndex} → ${currentIndex}`
    );

    // Notify callback (audioStore will handle marking previous message as played)
    if (eventCallbacks.onTrackChange) {
      eventCallbacks.onTrackChange(currentIndex, previousIndex);
    }
  });

  // Playback state change event
  TrackPlayer.addEventListener(Event.PlaybackState, async (event) => {
    const isPlaying = event.state === State.Playing;
    console.log(`[AudioPlayer] Playback state: ${event.state} (playing: ${isPlaying})`);

    // Notify callback
    if (eventCallbacks.onPlaybackStateChange) {
      eventCallbacks.onPlaybackStateChange(isPlaying);
    }
  });

  // Error events
  TrackPlayer.addEventListener(Event.PlaybackError, async (event) => {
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

  console.log('[AudioPlayer] Event listeners setup complete');
}

// ═════════════════════════════════════════════════════════════════════════════
// QUEUE MANAGEMENT
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Convert VoiceMessage to TrackPlayer Track format
 *
 * @param message - Voice message to convert
 * @param index - Index in queue (for unique ID)
 * @returns TrackPlayer Track object
 */
function messageToTrack(message: VoiceMessage, index: number): Track {
  console.log(`[AudioPlayer] Converting message ${index} to track:`, {
    messageID: message.messageID,
    audioUrl: message.audioUrl,
    audioUrlLength: message.audioUrl?.length,
    duration: message.duration,
    sender: message.senderPhoneNumber,
  });

  return {
    id: message.messageID, // Use messageID as track ID
    url: message.audioUrl, // Presigned S3 URL
    title: `Message from ${message.senderPhoneNumber}`,
    artist: message.senderPhoneNumber,
    duration: message.duration,
    // Additional metadata for UI
    artwork: undefined, // No artwork for voice messages
  };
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

    // Convert messages to tracks
    const tracks: Track[] = messages.map((message, index) =>
      messageToTrack(message, index)
    );

    // DEBUG: Test if first URL is accessible
    if (tracks.length > 0) {
      try {
        console.log('[AudioPlayer] Testing URL accessibility:', tracks[0].url);
        const response = await fetch(tracks[0].url, { method: 'HEAD' });
        console.log('[AudioPlayer] URL test - Status:', response.status);
        console.log('[AudioPlayer] URL test - OK:', response.ok);
        console.log('[AudioPlayer] URL test - StatusText:', response.statusText);
      } catch (error) {
        console.error('[AudioPlayer] URL fetch test failed:', error);
      }
    }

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
 */
export async function stop(): Promise<void> {
  try {
    await TrackPlayer.reset(); // Stop and clear queue
    currentMessages = [];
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

  // State queries
  getCurrentTrackIndex,
  getIsPlaying,
  getCurrentMessages,
  getMessageAtIndex,

  // Event handling
  registerEventCallbacks,
};

export default audioPlayer;
