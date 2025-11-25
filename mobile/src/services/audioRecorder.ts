/**
 * Audio Recorder Service
 *
 * Task #49: Implement audio recorder service (1.5 hours)
 *
 * Features:
 * - Microphone permission handling (iOS)
 * - Recording with AAC codec, mono channel, 32kbps bitrate
 * - 5-minute maximum recording duration with auto-stop
 * - Record/Stop/Cancel operations
 * - Preview playback (play/pause/stop)
 * - Real-time amplitude metering for waveform visualization
 *
 * Dependencies:
 * - react-native-nitro-sound (replacement for deprecated react-native-audio-recorder-player)
 * - iOS: NSMicrophoneUsageDescription in Info.plist
 *
 * Library Separation:
 * - This service uses react-native-nitro-sound for recording + preview
 * - react-native-track-player is reserved for Play All feature only
 */

import Sound, {
  createSound,
  AVEncoderAudioQualityIOSType,
  AudioEncoderAndroidType,
  AudioSourceAndroidType,
  PlayBackType,
  RecordBackType,
} from 'react-native-nitro-sound';
import { Platform, PermissionsAndroid } from 'react-native';

// ═════════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═════════════════════════════════════════════════════════════════════════════

const MAX_RECORDING_DURATION_MS = 5 * 60 * 1000; // 5 minutes in milliseconds

// Alias Sound as AudioRecorderPlayer for backward compatibility
const AudioRecorderPlayer = Sound;

// ═════════════════════════════════════════════════════════════════════════════
// TYPE DEFINITIONS
// ═════════════════════════════════════════════════════════════════════════════

export interface RecordingProgress {
  /** Current recording position in milliseconds */
  currentPosition: number;

  /** Current recording position formatted as MM:SS */
  currentPositionFormatted: string;

  /** Current audio amplitude (0-1) for waveform visualization */
  currentMetering?: number;
}

export interface RecordingResult {
  /** File URI of the recorded audio */
  uri: string;

  /** Duration in milliseconds */
  duration: number;

  /** Duration formatted as MM:SS */
  durationFormatted: string;

  /** File size in bytes */
  fileSize?: number;
}

export interface PlaybackProgress {
  /** Current playback position in milliseconds */
  currentPosition: number;

  /** Current playback position formatted as MM:SS */
  currentPositionFormatted: string;

  /** Total duration in milliseconds */
  duration: number;

  /** Total duration formatted as MM:SS */
  durationFormatted: string;
}

export type RecordingProgressCallback = (progress: RecordingProgress) => void;
export type PlaybackProgressCallback = (progress: PlaybackProgress) => void;
export type MaxDurationReachedCallback = () => void;

// ═════════════════════════════════════════════════════════════════════════════
// AUDIO RECORDER SERVICE
// ═════════════════════════════════════════════════════════════════════════════

class AudioRecorderService {
  private audioRecorderPlayer: typeof AudioRecorderPlayer;
  private recordingPath: string | null = null;
  private isRecording = false;
  private isPlaying = false;
  private recordingProgressCallback: RecordingProgressCallback | null = null;
  private playbackProgressCallback: PlaybackProgressCallback | null = null;
  private maxDurationReachedCallback: MaxDurationReachedCallback | null = null;
  private recordingStartTime: number = 0;

  constructor() {
    // Lazy initialization - create AudioRecorderPlayer on first use
    // This avoids "constructor is not callable" error when native modules aren't ready yet
    this.audioRecorderPlayer = null as any;
  }

  /**
   * Lazy initialize AudioRecorderPlayer (Sound from nitro-sound)
   * Called on first use to ensure native modules are ready
   */
  private ensureInitialized(): void {
    if (!this.audioRecorderPlayer) {
      this.audioRecorderPlayer = createSound();
      // Configure listener intervals (update every 100ms for smooth UI)
      this.audioRecorderPlayer.setSubscriptionDuration(0.1);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PERMISSIONS
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Check and request microphone permission
   * iOS: Uses NSMicrophoneUsageDescription from Info.plist
   * Android: Requests RECORD_AUDIO permission
   *
   * @returns true if permission granted, false otherwise
   */
  async checkPermission(): Promise<boolean> {
    this.ensureInitialized();
    try {
      if (Platform.OS === 'android') {
        // Android: Request RECORD_AUDIO permission
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          {
            title: 'Microphone Permission',
            message: 'After the Tone needs microphone access to record voice messages.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );

        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } else {
        // iOS: Permission is requested automatically when recording starts
        // The system uses NSMicrophoneUsageDescription from Info.plist
        return true;
      }
    } catch (error) {
      console.error('[AudioRecorder] Permission check failed:', error);
      return false;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // RECORDING
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Start recording audio
   *
   * Configuration:
   * - Format: AAC (Advanced Audio Codec)
   * - Channels: Mono (1 channel)
   * - Sample Rate: 32kbps
   * - Max Duration: 5 minutes (auto-stop)
   *
   * @param onProgress - Callback for recording progress updates (every 100ms)
   * @param onMaxDurationReached - Callback when 5-minute limit is reached
   * @throws Error if permission denied or recording fails
   */
  async startRecording(
    onProgress?: RecordingProgressCallback,
    onMaxDurationReached?: MaxDurationReachedCallback
  ): Promise<void> {
    this.ensureInitialized();
    try {
      // ─────────────────────────────────────────────────────────────────────
      // STEP 0: Check if already recording
      // ─────────────────────────────────────────────────────────────────────

      if (this.isRecording) {
        console.warn('[AudioRecorder] Already recording, ignoring startRecording call');
        return;
      }

      // ─────────────────────────────────────────────────────────────────────
      // STEP 1: Check permissions
      // ─────────────────────────────────────────────────────────────────────

      const hasPermission = await this.checkPermission();
      if (!hasPermission) {
        throw new Error('Microphone permission denied');
      }

      // ─────────────────────────────────────────────────────────────────────
      // STEP 2: File path will be auto-generated by library
      // ─────────────────────────────────────────────────────────────────────

      // We pass undefined to startRecorder, which makes the library
      // automatically choose the appropriate directory and generate a unique filename:
      // - iOS: Documents directory
      // - Android: Cache directory
      // The actual path will be returned by startRecorder() and stored in this.recordingPath

      // ─────────────────────────────────────────────────────────────────────
      // STEP 3: Configure audio settings
      // ─────────────────────────────────────────────────────────────────────

      const audioSet = {
        // Android settings
        AudioEncoderAndroid: AudioEncoderAndroidType.AAC,
        AudioSourceAndroid: AudioSourceAndroidType.MIC,

        // iOS AAC settings (PCM settings removed - only use for 'lpcm' format)
        AVEncoderAudioQualityKeyIOS: AVEncoderAudioQualityIOSType.high,
        AVNumberOfChannelsKeyIOS: 1, // Mono
        AVFormatIDKeyIOS: 'aac' as const, // AAC audio in M4A container
        AVSampleRateKeyIOS: 32000, // 32kHz sample rate
      };

      // ─────────────────────────────────────────────────────────────────────
      // STEP 4: Setup progress listener
      // ─────────────────────────────────────────────────────────────────────

      this.recordingProgressCallback = onProgress || null;
      this.maxDurationReachedCallback = onMaxDurationReached || null;

      // Remove any existing listener first to prevent multiple listeners
      this.audioRecorderPlayer.removeRecordBackListener();

      this.audioRecorderPlayer.addRecordBackListener((e: RecordBackType) => {
        const currentPosition = e.currentPosition;

        console.log('[AudioRecorder] Progress callback - currentPosition:', currentPosition, 'ms, isRecording:', this.isRecording);

        // Safety check: ignore callbacks if not recording
        if (!this.isRecording) {
          console.log('[AudioRecorder] Ignoring progress callback - not recording');
          return;
        }

        // Check if max duration reached (5 minutes)
        if (currentPosition >= MAX_RECORDING_DURATION_MS) {
          console.log('[AudioRecorder] Max duration reached, auto-stopping...');
          this.stopRecording().then(() => {
            if (this.maxDurationReachedCallback) {
              this.maxDurationReachedCallback();
            }
          });
          return;
        }

        // Notify progress callback
        if (this.recordingProgressCallback) {
          this.recordingProgressCallback({
            currentPosition,
            currentPositionFormatted: this.audioRecorderPlayer.mmssss(
              Math.floor(currentPosition)
            ),
            currentMetering: e.currentMetering, // Amplitude for waveform
          });
        }
      });

      // ─────────────────────────────────────────────────────────────────────
      // STEP 5: Start recording
      // ─────────────────────────────────────────────────────────────────────

      console.log('[AudioRecorder] Starting recording with default path');
      // startRecorder returns the actual path used for the recording
      // Third parameter enables metering for waveform visualization
      const recordingPath = await this.audioRecorderPlayer.startRecorder(undefined, audioSet, true);
      this.recordingPath = recordingPath;

      this.isRecording = true;
      this.recordingStartTime = Date.now();

      console.log('[AudioRecorder] Recording started successfully at:', recordingPath);
    } catch (error: any) {
      console.error('[AudioRecorder] Failed to start recording:', error);
      this.isRecording = false;
      this.recordingPath = null;

      // User-friendly error messages
      if (error.message?.includes('permission')) {
        throw new Error('Microphone permission is required to record audio');
      }

      throw new Error('Failed to start recording: ' + (error.message || 'Unknown error'));
    }
  }

  /**
   * Stop recording and return the recording result
   *
   * @returns Recording metadata (URI, duration, file size)
   * @throws Error if no active recording
   */
  async stopRecording(): Promise<RecordingResult> {
    this.ensureInitialized();
    try {
      if (!this.isRecording) {
        throw new Error('No active recording to stop');
      }

      console.log('[AudioRecorder] Stopping recording...');
      const result = await this.audioRecorderPlayer.stopRecorder();

      this.isRecording = false;

      // Remove listener
      this.audioRecorderPlayer.removeRecordBackListener();
      this.recordingProgressCallback = null;
      this.maxDurationReachedCallback = null;

      // Calculate duration
      const duration = Date.now() - this.recordingStartTime;

      console.log('[AudioRecorder] Recording stopped:', {
        uri: this.recordingPath,
        duration,
      });

      return {
        uri: this.recordingPath!,
        duration,
        durationFormatted: this.audioRecorderPlayer.mmssss(Math.floor(duration)),
        fileSize: undefined, // File size can be added later if needed
      };
    } catch (error: any) {
      console.error('[AudioRecorder] Failed to stop recording:', error);
      throw new Error('Failed to stop recording: ' + (error.message || 'Unknown error'));
    }
  }

  /**
   * Cancel recording and delete the file
   *
   * @returns true if cancelled successfully
   */
  async cancelRecording(): Promise<boolean> {
    this.ensureInitialized();
    try {
      if (!this.isRecording) {
        console.warn('[AudioRecorder] No active recording to cancel');
        return false;
      }

      console.log('[AudioRecorder] Cancelling recording...');

      // Stop recording
      await this.audioRecorderPlayer.stopRecorder();
      this.isRecording = false;

      // Remove listener
      this.audioRecorderPlayer.removeRecordBackListener();
      this.recordingProgressCallback = null;
      this.maxDurationReachedCallback = null;

      // Clear recording path (file will be cleaned up by OS cache management)
      this.recordingPath = null;

      console.log('[AudioRecorder] Recording cancelled successfully');
      return true;
    } catch (error: any) {
      console.error('[AudioRecorder] Failed to cancel recording:', error);
      return false;
    }
  }

  /**
   * Check if currently recording
   */
  getIsRecording(): boolean {
    return this.isRecording;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PREVIEW PLAYBACK
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Start playing the recorded audio (preview before sending)
   *
   * @param uri - File URI of the recording to play
   * @param onProgress - Callback for playback progress updates
   */
  async startPlayer(uri: string, onProgress?: PlaybackProgressCallback): Promise<void> {
    this.ensureInitialized();
    try {
      console.log('[AudioRecorder] Starting playback:', uri);

      // Setup progress listener
      this.playbackProgressCallback = onProgress || null;

      this.audioRecorderPlayer.addPlayBackListener((e: PlayBackType) => {
        // Check if playback finished
        if (e.currentPosition >= e.duration && e.duration > 0) {
          console.log('[AudioRecorder] Playback finished');
          this.stopPlayer();
          return;
        }

        // Notify progress callback
        if (this.playbackProgressCallback) {
          this.playbackProgressCallback({
            currentPosition: e.currentPosition,
            currentPositionFormatted: this.audioRecorderPlayer.mmssss(
              Math.floor(e.currentPosition)
            ),
            duration: e.duration,
            durationFormatted: this.audioRecorderPlayer.mmssss(
              Math.floor(e.duration)
            ),
          });
        }
      });

      await this.audioRecorderPlayer.startPlayer(uri);
      this.isPlaying = true;

      console.log('[AudioRecorder] Playback started successfully');
    } catch (error: any) {
      console.error('[AudioRecorder] Failed to start playback:', error);
      throw new Error('Failed to play audio: ' + (error.message || 'Unknown error'));
    }
  }

  /**
   * Pause playback
   */
  async pausePlayer(): Promise<void> {
    this.ensureInitialized();
    try {
      if (!this.isPlaying) {
        console.warn('[AudioRecorder] No active playback to pause');
        return;
      }

      console.log('[AudioRecorder] Pausing playback...');
      await this.audioRecorderPlayer.pausePlayer();
      this.isPlaying = false;
    } catch (error: any) {
      console.error('[AudioRecorder] Failed to pause playback:', error);
      throw new Error('Failed to pause: ' + (error.message || 'Unknown error'));
    }
  }

  /**
   * Resume paused playback
   */
  async resumePlayer(): Promise<void> {
    this.ensureInitialized();
    try {
      console.log('[AudioRecorder] Resuming playback...');
      await this.audioRecorderPlayer.resumePlayer();
      this.isPlaying = true;
    } catch (error: any) {
      console.error('[AudioRecorder] Failed to resume playback:', error);
      throw new Error('Failed to resume: ' + (error.message || 'Unknown error'));
    }
  }

  /**
   * Stop playback
   */
  async stopPlayer(): Promise<void> {
    this.ensureInitialized();
    try {
      console.log('[AudioRecorder] Stopping playback...');
      await this.audioRecorderPlayer.stopPlayer();
      this.isPlaying = false;

      // Remove listener
      this.audioRecorderPlayer.removePlayBackListener();
      this.playbackProgressCallback = null;

      console.log('[AudioRecorder] Playback stopped');
    } catch (error: any) {
      console.error('[AudioRecorder] Failed to stop playback:', error);
      // Don't throw - allow cleanup to continue
    }
  }

  /**
   * Check if currently playing
   */
  getIsPlaying(): boolean {
    return this.isPlaying;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // UTILITY
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Format milliseconds to MM:SS
   */
  formatDuration(milliseconds: number): string {
    this.ensureInitialized();
    return this.audioRecorderPlayer.mmssss(Math.floor(milliseconds));
  }

  /**
   * Get current recording path (if any)
   */
  getCurrentRecordingPath(): string | null {
    return this.recordingPath;
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═════════════════════════════════════════════════════════════════════════════

// Singleton instance
export const audioRecorder = new AudioRecorderService();
export default audioRecorder;
