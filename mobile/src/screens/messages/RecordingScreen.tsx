/**
 * RecordingScreen - Audio Recording Interface
 *
 * Task #50: Create RecordingScreen (1.5 hours)
 *
 * Features:
 * - Modal presentation (slide up from bottom)
 * - Timer display with live updates
 * - Visual waveform (amplitude-based bars)
 * - Record → Stop → Preview → Send flow
 * - Cancel with confirmation dialog
 * - S3 upload integration (presigned URL → upload → create message)
 * - Loading states and error handling
 *
 * Flow:
 * 1. User taps Record → Recording starts, timer + waveform updates
 * 2. User taps Stop → Recording stops, shows preview UI
 * 3. User can Play/Pause preview
 * 4. User taps Send → Upload to S3 → Create message → Navigate back
 * 5. User taps Cancel → Confirmation dialog → Delete & dismiss
 *
 * Dependencies:
 * - audioRecorder service (Task #49)
 * - API client (messages.getUploadUrl, uploadAudioToS3, createMessage)
 * - Navigation params: groupId (passed from GroupChatScreen)
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Modal,
  Alert,
  Dimensions,
  Animated,
  ScrollView,
} from 'react-native';
import {
  Button,
  Text,
  IconButton,
  ActivityIndicator,
  ProgressBar,
  Surface,
  Title,
  Paragraph,
} from 'react-native-paper';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { audioRecorder, RecordingProgress, PlaybackProgress } from '../../services/audioRecorder';
import { api } from '../../services/api';
import Voice from '@react-native-voice/voice';

// ═════════════════════════════════════════════════════════════════════════════
// TYPE DEFINITIONS
// ═════════════════════════════════════════════════════════════════════════════

// Navigation types (will be added to AppNavigator later)
export type MessagesStackParamList = {
  Recording: {
    groupId: string;
  };
};

type RecordingScreenRouteProp = RouteProp<MessagesStackParamList, 'Recording'>;
type RecordingScreenNavigationProp = StackNavigationProp<MessagesStackParamList, 'Recording'>;

type RecordingState = 'idle' | 'recording' | 'stopped' | 'previewing' | 'uploading';

// ═════════════════════════════════════════════════════════════════════════════
// RECORDING SCREEN COMPONENT
// ═════════════════════════════════════════════════════════════════════════════

export default function RecordingScreen() {
  // ─────────────────────────────────────────────────────────────────────────
  // NAVIGATION & ROUTE
  // ─────────────────────────────────────────────────────────────────────────

  const route = useRoute<RecordingScreenRouteProp>();
  const navigation = useNavigation<RecordingScreenNavigationProp>();
  const { groupId } = route.params;

  // ─────────────────────────────────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────────────────────────────────

  const [state, setState] = useState<RecordingState>('idle');
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [recordingDurationFormatted, setRecordingDurationFormatted] = useState('00:00');
  const [recordingUri, setRecordingUri] = useState<string | null>(null);
  const [playbackPosition, setPlaybackPosition] = useState(0);
  const [playbackDuration, setPlaybackDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Waveform visualization data (array of amplitude values 0-1)
  const [waveformData, setWaveformData] = useState<number[]>([]);
  const maxWaveformBars = 50; // Display last 50 amplitude readings

  // Speech recognition state for live transcription
  const [transcript, setTranscript] = useState<string>('');
  const [isTranscribing, setIsTranscribing] = useState(false);

  // Animation for modal slide
  const slideAnim = useRef(new Animated.Value(Dimensions.get('window').height)).current;

  // ─────────────────────────────────────────────────────────────────────────
  // EFFECTS
  // ─────────────────────────────────────────────────────────────────────────

  // Slide in modal on mount
  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 50,
      friction: 10,
    }).start();
  }, []);

  // Auto-start recording on mount with speech recognition
  useEffect(() => {
    // Setup Voice listeners for live transcription
    Voice.onSpeechStart = () => {
      console.log('[RecordingScreen] Speech recognition started');
      setIsTranscribing(true);
    };

    Voice.onSpeechResults = (event: any) => {
      // iOS returns array of possible transcriptions, take the most confident one
      const transcribedText = event.value?.[0] || '';
      console.log('[RecordingScreen] Final transcript:', transcribedText);
      setTranscript(transcribedText);
    };

    Voice.onSpeechPartialResults = (event: any) => {
      // Partial results show transcript updating in real-time (iOS)
      const partialText = event.value?.[0] || '';
      setTranscript(partialText);
    };

    Voice.onSpeechError = (error: any) => {
      console.error('[RecordingScreen] Speech recognition error:', error);
      setIsTranscribing(false);
    };

    Voice.onSpeechEnd = () => {
      console.log('[RecordingScreen] Speech recognition ended');
      setIsTranscribing(false);
    };

    // Auto-start recording
    handleStartRecording();

    // Cleanup on unmount
    return () => {
      // Clean up Voice listeners
      Voice.destroy().then(Voice.removeAllListeners);

      if (audioRecorder.getIsRecording()) {
        audioRecorder.cancelRecording();
      }
      if (audioRecorder.getIsPlaying()) {
        audioRecorder.stopPlayer();
      }
    };
  }, []);

  // ─────────────────────────────────────────────────────────────────────────
  // RECORDING HANDLERS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Start recording audio
   */
  const handleStartRecording = async () => {
    try {
      setError(null);
      setWaveformData([]);
      setTranscript(''); // Clear previous transcript
      setState('recording');

      await audioRecorder.startRecording(
        // Progress callback (every 100ms)
        (progress: RecordingProgress) => {
          setRecordingDuration(progress.currentPosition);
          setRecordingDurationFormatted(progress.currentPositionFormatted);

          // Update waveform data (amplitude visualization)
          // currentMetering is in dB (typically -160 to 0), normalize to 0-1
          if (progress.currentMetering !== undefined) {
            setWaveformData((prev) => {
              // Convert dB to linear scale (0-1)
              // -160 dB = silence, 0 dB = max
              const db = progress.currentMetering ?? -160;
              const normalized = Math.max(0, Math.min(1, (db + 60) / 60)); // Map -60dB to 0dB -> 0 to 1
              const newData = [...prev, normalized];
              // Keep only last N bars
              return newData.slice(-maxWaveformBars);
            });
          }
        },
        // Max duration reached callback (5 minutes)
        () => {
          Alert.alert(
            'Maximum Duration Reached',
            'Recording has reached the 5-minute limit and has been stopped automatically.',
            [{ text: 'OK', onPress: handleStopRecording }]
          );
        }
      );

      // Start speech recognition simultaneously for live transcription
      try {
        await Voice.start('en-US'); // Change locale as needed
        console.log('[RecordingScreen] Speech recognition started');
      } catch (voiceError) {
        console.error('[RecordingScreen] Failed to start speech recognition:', voiceError);
        // Don't fail the recording if speech recognition fails
      }

      console.log('[RecordingScreen] Recording started');
    } catch (error: any) {
      console.error('[RecordingScreen] Failed to start recording:', error);
      setError(error.message || 'Failed to start recording');
      setState('idle');

      // Show permission error alert
      if (error.message?.includes('permission')) {
        Alert.alert(
          'Permission Required',
          'Microphone access is required to record voice messages. Please enable it in Settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'OK', onPress: () => navigation.goBack() },
          ]
        );
      }
    }
  };

  /**
   * Stop recording
   */
  const handleStopRecording = async () => {
    try {
      console.log('[RecordingScreen] Stopping recording...');

      const result = await audioRecorder.stopRecording();

      // Stop speech recognition
      try {
        await Voice.stop();
        console.log('[RecordingScreen] Speech recognition stopped');
      } catch (voiceError) {
        console.error('[RecordingScreen] Failed to stop speech recognition:', voiceError);
      }

      setRecordingUri(result.uri);
      setRecordingDuration(result.duration);
      setRecordingDurationFormatted(result.durationFormatted);
      setState('stopped');
      setIsTranscribing(false);

      console.log('[RecordingScreen] Recording stopped:', result);
      console.log('[RecordingScreen] Final transcript:', transcript);
    } catch (error: any) {
      console.error('[RecordingScreen] Failed to stop recording:', error);
      setError(error.message || 'Failed to stop recording');
    }
  };

  /**
   * Cancel recording with confirmation
   */
  const handleCancelRecording = () => {
    Alert.alert(
      'Cancel Recording',
      'Are you sure you want to cancel this recording? It will be deleted.',
      [
        { text: 'Keep Recording', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              if (state === 'recording') {
                await audioRecorder.cancelRecording();
              }

              // Stop preview if playing
              if (audioRecorder.getIsPlaying()) {
                await audioRecorder.stopPlayer();
              }

              console.log('[RecordingScreen] Recording cancelled by user');
              navigation.goBack();
            } catch (error) {
              console.error('[RecordingScreen] Failed to cancel:', error);
              navigation.goBack();
            }
          },
        },
      ]
    );
  };

  // ─────────────────────────────────────────────────────────────────────────
  // PREVIEW PLAYBACK HANDLERS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Play preview of recording
   */
  const handlePlayPreview = async () => {
    try {
      if (!recordingUri) {
        throw new Error('No recording to preview');
      }

      setState('previewing');

      await audioRecorder.startPlayer(
        recordingUri,
        (progress: PlaybackProgress) => {
          setPlaybackPosition(progress.currentPosition);
          setPlaybackDuration(progress.duration);

          // Auto-stop when finished
          if (progress.currentPosition >= progress.duration && progress.duration > 0) {
            setState('stopped');
          }
        }
      );

      console.log('[RecordingScreen] Preview playback started');
    } catch (error: any) {
      console.error('[RecordingScreen] Failed to play preview:', error);
      setError(error.message || 'Failed to play preview');
      setState('stopped');
    }
  };

  /**
   * Pause preview playback
   */
  const handlePausePreview = async () => {
    try {
      await audioRecorder.pausePlayer();
      setState('stopped');
      console.log('[RecordingScreen] Preview paused');
    } catch (error: any) {
      console.error('[RecordingScreen] Failed to pause preview:', error);
    }
  };

  /**
   * Stop preview playback
   */
  const handleStopPreview = async () => {
    try {
      await audioRecorder.stopPlayer();
      setState('stopped');
      setPlaybackPosition(0);
      console.log('[RecordingScreen] Preview stopped');
    } catch (error: any) {
      console.error('[RecordingScreen] Failed to stop preview:', error);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // UPLOAD & SEND HANDLERS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Send recording (upload to S3 → create message)
   *
   * Flow:
   * 1. Get presigned S3 upload URL from backend
   * 2. Upload audio file to S3 using presigned URL
   * 3. Create message record in database
   * 4. Navigate back to group chat
   */
  const handleSendRecording = async () => {
    try {
      if (!recordingUri) {
        throw new Error('No recording to send');
      }

      setState('uploading');
      setError(null);
      setUploadProgress(0);

      console.log('[RecordingScreen] Starting upload flow...');

      // ─────────────────────────────────────────────────────────────────────
      // STEP 1: Get presigned S3 upload URL
      // ─────────────────────────────────────────────────────────────────────

      console.log('[RecordingScreen] Getting presigned URL...');
      const uploadResponse = await api.messages.getUploadUrl(groupId);
      const { uploadUrl, messageID } = uploadResponse;

      setUploadProgress(0.3); // 30% - got URL

      // ─────────────────────────────────────────────────────────────────────
      // STEP 2: Upload audio file to S3
      // ─────────────────────────────────────────────────────────────────────

      console.log('[RecordingScreen] Uploading to S3...');
      const durationSeconds = Math.floor(recordingDuration / 1000);

      await api.messages.uploadAudioToS3(uploadUrl, recordingUri, durationSeconds);

      setUploadProgress(0.7); // 70% - uploaded to S3

      // ─────────────────────────────────────────────────────────────────────
      // STEP 3: Create message record with transcript
      // ─────────────────────────────────────────────────────────────────────

      console.log('[RecordingScreen] Creating message record...');
      console.log('[RecordingScreen] Transcript to send:', transcript);

      // Include transcript if available
      const transcriptData = transcript
        ? {
            text: transcript,
            status: 'completed' as const,
            processedAt: new Date().toISOString(),
          }
        : null;

      await api.messages.createMessage(groupId, messageID, durationSeconds, transcriptData);

      setUploadProgress(1.0); // 100% - complete

      console.log('[RecordingScreen] Upload successful, message created with transcript');

      // ─────────────────────────────────────────────────────────────────────
      // STEP 4: Navigate back to group chat
      // ─────────────────────────────────────────────────────────────────────

      // Small delay to show 100% progress
      setTimeout(() => {
        navigation.goBack();
      }, 500);
    } catch (error: any) {
      console.error('[RecordingScreen] Upload failed:', error);
      setError(error.message || 'Failed to send recording');
      setState('stopped');

      Alert.alert(
        'Upload Failed',
        error.message || 'Failed to send your recording. Please try again.',
        [{ text: 'OK' }]
      );
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <Modal
      visible={true}
      animationType="none" // Using custom animation
      transparent={true}
      onRequestClose={handleCancelRecording}
    >
      <Animated.View
        style={[
          styles.modalContainer,
          {
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        <Surface style={styles.surface}>
          {/* Header */}
          <View style={styles.header}>
            <IconButton
              icon="close"
              size={24}
              onPress={handleCancelRecording}
              disabled={state === 'uploading'}
            />
            <Title style={styles.headerTitle}>
              {state === 'recording' && 'Recording...'}
              {state === 'stopped' && 'Recording Complete'}
              {state === 'previewing' && 'Playing Preview'}
              {state === 'uploading' && 'Sending...'}
              {state === 'idle' && 'Voice Message'}
            </Title>
            <View style={styles.headerSpacer} />
          </View>

          <ScrollView contentContainerStyle={styles.content}>
            {/* Timer Display */}
            <View style={styles.timerContainer}>
              <Text style={styles.timerText}>
                {state === 'previewing'
                  ? audioRecorder.formatDuration(playbackPosition)
                  : recordingDurationFormatted}
              </Text>
              {state === 'recording' && (
                <Text style={styles.maxDurationText}>Max: 5:00</Text>
              )}
            </View>

            {/* Waveform Visualization - Apple Voice Memo style */}
            <View style={styles.waveformContainer}>
              {state === 'recording' && waveformData.length > 0 ? (
                <View style={styles.waveform}>
                  {waveformData.map((amplitude, index) => {
                    // Height grows from center, min 4px, max 40px
                    const barHeight = Math.max(4, amplitude * 36 + 4);
                    return (
                      <View
                        key={index}
                        style={[
                          styles.waveformBar,
                          {
                            height: barHeight,
                          },
                        ]}
                      />
                    );
                  })}
                </View>
              ) : state === 'stopped' || state === 'previewing' ? (
                <View style={styles.waveformPlaceholder}>
                  <IconButton icon="waveform" size={48} iconColor="#666" />
                  <Paragraph style={styles.waveformPlaceholderText}>
                    {recordingDurationFormatted} voice message
                  </Paragraph>
                </View>
              ) : (
                <View style={styles.waveformPlaceholder}>
                  <IconButton icon="microphone" size={64} iconColor="#999" />
                </View>
              )}
            </View>

            {/* Live Transcript Display */}
            {state === 'recording' && transcript && (
              <View style={styles.transcriptContainer}>
                <Text style={styles.transcriptLabel}>Live Transcript:</Text>
                <Text style={styles.transcriptText}>{transcript}</Text>
                {isTranscribing && (
                  <ActivityIndicator size="small" color="#1976d2" style={styles.transcriptIndicator} />
                )}
              </View>
            )}

            {/* Final Transcript Display */}
            {(state === 'stopped' || state === 'previewing') && transcript && (
              <View style={styles.transcriptContainer}>
                <Text style={styles.transcriptLabel}>Transcript:</Text>
                <Text style={styles.transcriptText}>{transcript}</Text>
              </View>
            )}

            {/* Upload Progress */}
            {state === 'uploading' && (
              <View style={styles.uploadProgressContainer}>
                <ProgressBar progress={uploadProgress} style={styles.progressBar} />
                <Text style={styles.uploadProgressText}>
                  {Math.round(uploadProgress * 100)}% uploaded
                </Text>
              </View>
            )}

            {/* Error Message */}
            {error && (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {/* Action Buttons */}
            <View style={styles.actionsContainer}>
              {state === 'recording' && (
                <>
                  <Button
                    mode="contained"
                    onPress={handleStopRecording}
                    icon="stop"
                    style={styles.primaryButton}
                    buttonColor="#d32f2f"
                  >
                    Stop Recording
                  </Button>
                </>
              )}

              {(state === 'stopped' || state === 'previewing') && (
                <>
                  {/* Preview Controls */}
                  <View style={styles.previewControls}>
                    {state === 'stopped' ? (
                      <Button
                        mode="outlined"
                        onPress={handlePlayPreview}
                        icon="play"
                        style={styles.secondaryButton}
                      >
                        Play Preview
                      </Button>
                    ) : (
                      <Button
                        mode="outlined"
                        onPress={handlePausePreview}
                        icon="pause"
                        style={styles.secondaryButton}
                      >
                        Pause
                      </Button>
                    )}
                  </View>

                  {/* Send Button */}
                  <Button
                    mode="contained"
                    onPress={handleSendRecording}
                    icon="send"
                    style={styles.primaryButton}
                  >
                    Send
                  </Button>
                </>
              )}

              {state === 'uploading' && (
                <ActivityIndicator size="large" style={styles.loadingIndicator} />
              )}
            </View>
          </ScrollView>
        </Surface>
      </Animated.View>
    </Modal>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// STYLES
// ═════════════════════════════════════════════════════════════════════════════

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  surface: {
    height: '80%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  headerSpacer: {
    width: 48, // Same as IconButton to center title
  },
  content: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'space-between',
  },
  timerContainer: {
    alignItems: 'center',
    marginVertical: 24,
  },
  timerText: {
    fontSize: 56,
    fontWeight: 'bold',
    fontVariant: ['tabular-nums'],
    color: '#1976d2',
  },
  maxDurationText: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
  },
  waveformContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    height: 80,
    marginVertical: 16,
    backgroundColor: '#f8f8f8',
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  waveform: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 50,
    gap: 2,
  },
  waveformBar: {
    width: 3,
    backgroundColor: '#FF3B30', // Apple red color
    borderRadius: 1.5,
  },
  waveformPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  waveformPlaceholderText: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
  },
  transcriptContainer: {
    backgroundColor: '#f5f5f5',
    padding: 16,
    borderRadius: 12,
    marginVertical: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#1976d2',
  },
  transcriptLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  transcriptText: {
    fontSize: 16,
    color: '#000',
    lineHeight: 24,
  },
  transcriptIndicator: {
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  uploadProgressContainer: {
    marginVertical: 16,
  },
  progressBar: {
    height: 8,
    borderRadius: 4,
  },
  uploadProgressText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginTop: 8,
  },
  errorContainer: {
    backgroundColor: '#ffebee',
    padding: 12,
    borderRadius: 8,
    marginVertical: 16,
  },
  errorText: {
    color: '#d32f2f',
    fontSize: 14,
    textAlign: 'center',
  },
  actionsContainer: {
    gap: 12,
    marginTop: 24,
  },
  previewControls: {
    alignItems: 'center',
  },
  primaryButton: {
    paddingVertical: 8,
  },
  secondaryButton: {
    paddingVertical: 8,
  },
  loadingIndicator: {
    marginVertical: 24,
  },
});
