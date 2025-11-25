/**
 * Audio Store (Zustand)
 *
 * Task #52: Create Zustand audio store (30 min)
 *
 * Global state management for audio playback (Play All feature).
 * Integrates with audioPlayer service and syncs state from TrackPlayer events.
 *
 * Features:
 * - Track playback state (isPlaying, currentTrackIndex, messages)
 * - Handle playback controls (play, pause, stop, skip)
 * - Auto-mark messages as played when track changes
 * - Error handling and loading states
 *
 * Dependencies:
 * - audioPlayer service (Task #51)
 * - messagesApi.markAsPlayed() for marking messages
 *
 * Implemented in Task #52
 */

import { create } from 'zustand';
import { VoiceMessage } from '../types';
import { audioPlayer } from '../services/audioPlayer';
import { messagesApi } from '../services/api';

// ═════════════════════════════════════════════════════════════════════════════
// TYPE DEFINITIONS
// ═════════════════════════════════════════════════════════════════════════════

interface AudioState {
  // ─────────────────────────────────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────────────────────────────────

  /** Current playback state (true = playing, false = paused) */
  isPlaying: boolean;

  /** Current track index in queue (0-based, null if no track) */
  currentTrackIndex: number | null;

  /** Queue of voice messages currently loaded */
  messages: VoiceMessage[];

  /** Loading state for async operations (starting playback, API calls) */
  isLoading: boolean;

  /** Error message from last failed operation (null if no error) */
  error: string | null;

  /** Track if playback has finished (all messages played) */
  hasFinished: boolean;

  /** Current playback rate (speed) */
  playbackRate: number;

  // ─────────────────────────────────────────────────────────────────────────
  // ACTIONS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Start Play All with array of unheard messages
   * Loads messages into queue and starts playback
   * @param messages - Array of unheard voice messages
   */
  startPlayAll: (messages: VoiceMessage[]) => Promise<void>;

  /**
   * Resume playback (if paused)
   */
  play: () => Promise<void>;

  /**
   * Pause playback
   */
  pause: () => Promise<void>;

  /**
   * Stop playback and clear queue
   * Call this when closing PlayAllScreen
   */
  stop: () => Promise<void>;

  /**
   * Skip to next message in queue
   */
  skipToNext: () => Promise<void>;

  /**
   * Replay all messages (restart from beginning)
   */
  replayAll: () => Promise<void>;

  /**
   * Set playback rate (speed)
   * @param rate - Playback rate (0.5 to 3.0)
   */
  setPlaybackRate: (rate: number) => Promise<void>;

  /**
   * Clear error message
   */
  clearError: () => void;

  /**
   * Reset store to initial state
   */
  reset: () => void;
}

// ═════════════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Mark message as played via API
 * Called when track changes (user moved to next message)
 *
 * @param messageId - Message ID to mark as played
 */
async function markMessageAsPlayed(messageId: string): Promise<void> {
  try {
    console.log(`[Audio Store] Marking message ${messageId} as played...`);
    await messagesApi.markAsPlayed(messageId);
    console.log(`[Audio Store] Message ${messageId} marked as played`);
  } catch (error: any) {
    // Don't throw - just log error
    // We don't want to interrupt playback if mark-as-played fails
    console.error('[Audio Store] Failed to mark message as played:', error);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// AUDIO STORE
// ═════════════════════════════════════════════════════════════════════════════

export const useAudioStore = create<AudioState>((set, get) => {
  // ─────────────────────────────────────────────────────────────────────────
  // EVENT HANDLERS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Handle track change event from TrackPlayer
   * Marks current message as played immediately when it starts playing
   */
  const handleTrackChange = async (
    currentIndex: number,
    previousIndex: number | null
  ): Promise<void> => {
    console.log(`[Audio Store] Track changed: ${previousIndex} → ${currentIndex}`);

    const state = get();
    const messages = state.messages;

    // Update current track index
    set({ currentTrackIndex: currentIndex });

    // Check if playback has finished (currentIndex is beyond queue)
    // This happens when the last track finishes naturally
    if (currentIndex >= messages.length) {
      console.log('[Audio Store] Playback finished - all messages played');
      set({ hasFinished: true, isPlaying: false });
      return;
    }

    // Mark CURRENT message as played immediately when it starts
    // This ensures messages are marked as "heard" the moment playback begins
    if (currentIndex < messages.length) {
      const currentMessage = messages[currentIndex];
      console.log(`[Audio Store] Marking message ${currentIndex + 1}/${messages.length} as played immediately`);
      await markMessageAsPlayed(currentMessage.messageID);
    }

    // Check if we've reached the last message in the queue
    if (currentIndex >= messages.length - 1) {
      console.log('[Audio Store] Now playing last message in queue');
    }
  };

  /**
   * Handle playback state change event from TrackPlayer
   */
  const handlePlaybackStateChange = (isPlaying: boolean): void => {
    console.log(`[Audio Store] Playback state changed: ${isPlaying}`);
    set({ isPlaying });
  };

  /**
   * Handle error event from TrackPlayer
   */
  const handleError = (error: Error): void => {
    console.error('[Audio Store] Player error:', error);
    set({ error: error.message });
  };

  // Register event callbacks with audioPlayer service
  audioPlayer.registerEventCallbacks({
    onTrackChange: handleTrackChange,
    onPlaybackStateChange: handlePlaybackStateChange,
    onError: handleError,
  });

  // ─────────────────────────────────────────────────────────────────────────
  // INITIAL STATE
  // ─────────────────────────────────────────────────────────────────────────

  return {
    isPlaying: false,
    currentTrackIndex: null,
    messages: [],
    isLoading: false,
    error: null,
    hasFinished: false,
    playbackRate: 1.0,

    // ─────────────────────────────────────────────────────────────────────────
    // ACTIONS
    // ─────────────────────────────────────────────────────────────────────────

    /**
     * Start Play All with array of unheard messages
     */
    startPlayAll: async (messages: VoiceMessage[]): Promise<void> => {
      set({ isLoading: true, error: null, hasFinished: false });

      try {
        console.log(`[Audio Store] Starting Play All with ${messages.length} messages`);

        // Validate messages array
        if (!messages || messages.length === 0) {
          throw new Error('No messages to play');
        }

        // Store messages in state
        set({ messages });

        // Start playback via audioPlayer service
        await audioPlayer.playAll(messages);

        // Update state
        set({
          isLoading: false,
          isPlaying: true,
          currentTrackIndex: 0,
        });

        // Mark the first message as played immediately
        // (Track change event may not fire for index 0)
        console.log('[Audio Store] Marking first message as played immediately');
        await markMessageAsPlayed(messages[0].messageID);

        console.log('[Audio Store] Play All started successfully');
      } catch (error: any) {
        console.error('[Audio Store] Failed to start Play All:', error);
        set({
          error: error.message || 'Failed to start playback',
          isLoading: false,
        });
        throw error;
      }
    },

    /**
     * Resume playback
     */
    play: async (): Promise<void> => {
      try {
        await audioPlayer.play();
        set({ isPlaying: true, error: null });
      } catch (error: any) {
        console.error('[Audio Store] Failed to play:', error);
        set({ error: error.message || 'Failed to resume playback' });
      }
    },

    /**
     * Pause playback
     */
    pause: async (): Promise<void> => {
      try {
        await audioPlayer.pause();
        set({ isPlaying: false, error: null });
      } catch (error: any) {
        console.error('[Audio Store] Failed to pause:', error);
        set({ error: error.message || 'Failed to pause playback' });
      }
    },

    /**
     * Stop playback and clear queue
     * MEMORY LEAK FIX: This now properly cleans up event listeners via audioPlayer.stop()
     */
    stop: async (): Promise<void> => {
      try {
        // audioPlayer.stop() now cleans up event listeners
        await audioPlayer.stop();
        set({
          isPlaying: false,
          currentTrackIndex: null,
          messages: [],
          hasFinished: false,
          error: null,
        });
        console.log('[Audio Store] Playback stopped and listeners cleaned up');
      } catch (error: any) {
        console.error('[Audio Store] Failed to stop:', error);
        set({ error: error.message || 'Failed to stop playback' });
      }
    },

    /**
     * Skip to next message
     */
    skipToNext: async (): Promise<void> => {
      try {
        await audioPlayer.skipToNext();
        // State will be updated by onTrackChange event
      } catch (error: any) {
        console.error('[Audio Store] Failed to skip:', error);
        set({ error: error.message || 'Failed to skip to next' });
      }
    },

    /**
     * Replay all messages from the beginning
     */
    replayAll: async (): Promise<void> => {
      const state = get();
      const messages = state.messages;

      if (messages.length === 0) {
        console.warn('[Audio Store] No messages to replay');
        return;
      }

      try {
        console.log('[Audio Store] Replaying all messages...');

        // Reset finished state
        set({ hasFinished: false, error: null });

        // Restart playback from beginning
        await audioPlayer.playAll(messages);

        set({
          isPlaying: true,
          currentTrackIndex: 0,
        });

        // Mark the first message as played immediately
        console.log('[Audio Store] Marking first message as played immediately (replay)');
        await markMessageAsPlayed(messages[0].messageID);

        console.log('[Audio Store] Replay started');
      } catch (error: any) {
        console.error('[Audio Store] Failed to replay:', error);
        set({ error: error.message || 'Failed to replay messages' });
      }
    },

    /**
     * Set playback rate (speed)
     */
    setPlaybackRate: async (rate: number): Promise<void> => {
      try {
        await audioPlayer.setPlaybackRate(rate);
        set({ playbackRate: rate, error: null });
        console.log(`[Audio Store] Playback rate set to ${rate}x`);
      } catch (error: any) {
        console.error('[Audio Store] Failed to set playback rate:', error);
        set({ error: error.message || 'Failed to set playback rate' });
      }
    },

    /**
     * Clear error message
     */
    clearError: (): void => {
      set({ error: null });
    },

    /**
     * Reset store to initial state
     * MEMORY LEAK FIX: Also cleans up audio player event listeners
     */
    reset: (): void => {
      // Clean up audio player and event listeners
      audioPlayer.stop().catch((error) => {
        console.error('[Audio Store] Failed to stop audio during reset:', error);
      });

      set({
        isPlaying: false,
        currentTrackIndex: null,
        messages: [],
        isLoading: false,
        error: null,
        hasFinished: false,
        playbackRate: 1.0,
      });
    },
  };
});
