/**
 * PlayAllScreen - Play All Unheard Messages
 *
 * Task #53: Create PlayAllScreen (1.5 hours)
 *
 * Full-screen audio player for playing all unheard messages in a group.
 * Fetches unheard messages on mount, starts playback, and marks as played.
 *
 * Features:
 * - Fetch unheard messages for group on mount
 * - Auto-start playback when messages loaded
 * - Display current message (sender phone, timestamp, message count)
 * - Progress bar using react-native-track-player's useProgress hook
 * - Play/pause/skip controls
 * - Mark as played on track change (handled by audioStore)
 * - Empty state (no unheard messages)
 * - Error handling (network errors, playback errors)
 * - Replay All button when finished
 * - Stop playback on unmount (cleanup)
 *
 * Dependencies:
 * - audioStore (Task #52) for playback state
 * - audioPlayer (Task #51) for TrackPlayer integration
 * - messagesApi.getUnheardMessages() for fetching
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Alert,
  ScrollView,
} from 'react-native';
import {
  Text,
  Button,
  ActivityIndicator,
  Card,
  Title,
  Paragraph,
  IconButton,
  ProgressBar,
  Menu,
} from 'react-native-paper';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useProgress } from 'react-native-track-player';
import { useAudioStore } from '../../stores/audioStore';
import { messagesApi } from '../../services/api';
import { PLAYBACK_SPEEDS } from '../../services/audioPlayer';
import { VoiceMessage } from '../../types';
import type { MainStackParamList } from '../../navigation/AppNavigator';

// ═════════════════════════════════════════════════════════════════════════════
// TYPE DEFINITIONS
// ═════════════════════════════════════════════════════════════════════════════

type PlayAllScreenNavigationProp = StackNavigationProp<MainStackParamList, 'PlayAll'>;
type PlayAllScreenRouteProp = RouteProp<MainStackParamList, 'PlayAll'>;

// ═════════════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Format timestamp to absolute time
 * Examples: "Today at 3:45 PM", "Yesterday at 10:30 AM", "Nov 18 at 2:15 PM"
 */
function formatTimestamp(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const messageDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  // Format time (e.g., "3:45 PM")
  const timeStr = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  // Determine date prefix
  if (messageDate.getTime() === today.getTime()) {
    return `Today at ${timeStr}`;
  } else if (messageDate.getTime() === yesterday.getTime()) {
    return `Yesterday at ${timeStr}`;
  } else {
    const dateStr = date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
    return `${dateStr} at ${timeStr}`;
  }
}

/**
 * Format duration in seconds to MM:SS
 */
function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const secsStr = secs < 10 ? `0${secs}` : `${secs}`;
  return `${mins}:${secsStr}`;
}

// ═════════════════════════════════════════════════════════════════════════════
// PLAY ALL SCREEN COMPONENT
// ═════════════════════════════════════════════════════════════════════════════

export default function PlayAllScreen() {
  // ─────────────────────────────────────────────────────────────────────────
  // NAVIGATION & ROUTE
  // ─────────────────────────────────────────────────────────────────────────

  const navigation = useNavigation<PlayAllScreenNavigationProp>();
  const route = useRoute<PlayAllScreenRouteProp>();
  const { groupId } = route.params;

  // ─────────────────────────────────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────────────────────────────────

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEmpty, setIsEmpty] = useState(false);
  const [speedMenuVisible, setSpeedMenuVisible] = useState(false);

  // Audio store state
  const {
    isPlaying,
    currentTrackIndex,
    messages,
    hasFinished,
    playbackRate,
    startPlayAll,
    play,
    pause,
    stop,
    skipToNext,
    replayAll,
    setPlaybackRate,
  } = useAudioStore();

  // TrackPlayer progress (updates every 250ms)
  const progress = useProgress();

  // ─────────────────────────────────────────────────────────────────────────
  // COMPUTED VALUES
  // ─────────────────────────────────────────────────────────────────────────

  const currentMessage: VoiceMessage | null =
    currentTrackIndex !== null && messages[currentTrackIndex]
      ? messages[currentTrackIndex]
      : null;

  const messageCount = messages.length;
  const currentPosition = currentTrackIndex !== null ? currentTrackIndex + 1 : 0;

  // ─────────────────────────────────────────────────────────────────────────
  // LIFECYCLE - FETCH & START PLAYBACK
  // ─────────────────────────────────────────────────────────────────────────

  useEffect(() => {
    let isMounted = true;

    async function fetchAndPlay() {
      try {
        console.log('[PlayAllScreen] Fetching unheard messages for group:', groupId);

        // Fetch unheard messages
        const response = await messagesApi.getUnheardMessages(groupId);
        const unheardMessages = response.messages;

        if (!isMounted) return;

        console.log(`[PlayAllScreen] Fetched ${unheardMessages.length} unheard messages`);

        // Check if empty
        if (unheardMessages.length === 0) {
          setIsEmpty(true);
          setIsLoading(false);
          return;
        }

        // Start playback
        await startPlayAll(unheardMessages);

        setIsLoading(false);
      } catch (error: any) {
        if (!isMounted) return;

        console.error('[PlayAllScreen] Failed to fetch or play messages:', error);

        // Network error → Show Alert
        if (error.error === 'NetworkError') {
          Alert.alert(
            'Network Error',
            'Could not load messages. Please check your internet connection.',
            [{ text: 'OK' }]
          );
        }

        setError(error.message || 'Failed to load messages');
        setIsLoading(false);
      }
    }

    fetchAndPlay();

    // Cleanup on unmount - stop playback
    return () => {
      isMounted = false;
      console.log('[PlayAllScreen] Unmounting - stopping playback');
      stop();
    };
  }, [groupId]); // Only run once on mount

  // ─────────────────────────────────────────────────────────────────────────
  // HANDLERS
  // ─────────────────────────────────────────────────────────────────────────

  const handlePlayPause = async () => {
    if (isPlaying) {
      await pause();
    } else {
      await play();
    }
  };

  const handleSkipNext = async () => {
    await skipToNext();
  };

  const handleReplayAll = async () => {
    await replayAll();
  };

  const handleRetry = async () => {
    setError(null);
    setIsLoading(true);

    try {
      const response = await messagesApi.getUnheardMessages(groupId);
      const unheardMessages = response.messages;

      if (unheardMessages.length === 0) {
        setIsEmpty(true);
        setIsLoading(false);
        return;
      }

      await startPlayAll(unheardMessages);
      setIsLoading(false);
    } catch (error: any) {
      console.error('[PlayAllScreen] Retry failed:', error);
      setError(error.message || 'Failed to load messages');
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    navigation.goBack();
  };

  const handleSpeedSelect = async (rate: number) => {
    setSpeedMenuVisible(false);
    await setPlaybackRate(rate);
  };

  // Format playback rate for display
  const formatRate = (rate: number): string => {
    return rate === 1.0 ? '1x' : `${rate}x`;
  };

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER - LOADING STATE
  // ─────────────────────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <View style={styles.container}>
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color="#6200ee" />
          <Text style={styles.loadingText}>Loading messages...</Text>
        </View>
      </View>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER - EMPTY STATE
  // ─────────────────────────────────────────────────────────────────────────

  if (isEmpty) {
    return (
      <View style={styles.container}>
        <View style={styles.centerContent}>
          <IconButton icon="check-circle" size={64} iconColor="#4caf50" />
          <Title style={styles.emptyTitle}>All Caught Up!</Title>
          <Paragraph style={styles.emptyText}>No new messages to play</Paragraph>
          <Button mode="contained" onPress={handleClose} style={styles.actionButton}>
            Go Back
          </Button>
        </View>
      </View>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER - ERROR STATE
  // ─────────────────────────────────────────────────────────────────────────

  if (error) {
    return (
      <View style={styles.container}>
        <View style={styles.centerContent}>
          <IconButton icon="alert-circle" size={64} iconColor="#f44336" />
          <Title style={styles.errorTitle}>Couldn't Load Messages</Title>
          <Paragraph style={styles.errorText}>{error}</Paragraph>
          <View style={styles.errorButtons}>
            <Button mode="outlined" onPress={handleClose} style={styles.errorButton}>
              Go Back
            </Button>
            <Button mode="contained" onPress={handleRetry} style={styles.errorButton}>
              Retry
            </Button>
          </View>
        </View>
      </View>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER - FINISHED STATE (Show Replay button)
  // ─────────────────────────────────────────────────────────────────────────

  if (hasFinished) {
    return (
      <View style={styles.container}>
        <View style={styles.centerContent}>
          <IconButton icon="check-all" size={64} iconColor="#6200ee" />
          <Title style={styles.finishedTitle}>All Messages Played</Title>
          <Paragraph style={styles.finishedText}>
            You've listened to all {messageCount} messages
          </Paragraph>
          <View style={styles.finishedButtons}>
            <Button mode="outlined" onPress={handleClose} style={styles.finishedButton}>
              Close
            </Button>
            <Button
              mode="contained"
              onPress={handleReplayAll}
              icon="replay"
              style={styles.finishedButton}
            >
              Replay All
            </Button>
          </View>
        </View>
      </View>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER - PLAYING STATE (Main UI)
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <View style={styles.container}>
      {/* Main Content */}
      <View style={styles.content}>
        {/* Message Info Card */}
        <Card style={styles.messageCard}>
          <Card.Content>
            {/* Message Counter */}
            <Text style={styles.messageCounter}>
              Message {currentPosition} of {messageCount}
            </Text>

            {/* Sender Phone */}
            {currentMessage && (
              <>
                <Title style={styles.senderPhone}>
                  {currentMessage.senderPhoneNumber}
                </Title>

                {/* Timestamp */}
                <Paragraph style={styles.timestamp}>
                  {formatTimestamp(currentMessage.timestamp)}
                </Paragraph>

                {/* Transcript */}
                {currentMessage.transcript && currentMessage.transcript.status === 'completed' && (
                  <ScrollView style={styles.transcriptContainer} nestedScrollEnabled>
                    <Text style={styles.transcriptText}>
                      {currentMessage.transcript.text}
                    </Text>
                  </ScrollView>
                )}

                {currentMessage.transcript && currentMessage.transcript.status === 'pending' && (
                  <View style={styles.transcriptPending}>
                    <ActivityIndicator size="small" color="#999" />
                    <Text style={styles.transcriptPendingText}>Transcribing...</Text>
                  </View>
                )}
              </>
            )}
          </Card.Content>
        </Card>

        {/* Progress Bar */}
        <View style={styles.progressSection}>
          <ProgressBar
            progress={
              progress.duration > 0 ? progress.position / progress.duration : 0
            }
            color="#6200ee"
            style={styles.progressBar}
          />
          <View style={styles.progressLabels}>
            <Text style={styles.progressTime}>{formatDuration(progress.position)}</Text>
            <Text style={styles.progressTime}>{formatDuration(progress.duration)}</Text>
          </View>
        </View>

        {/* Playback Controls */}
        <View style={styles.controls}>
          {/* Speed Menu (Left) */}
          <View style={styles.leftControl}>
            <Menu
              visible={speedMenuVisible}
              onDismiss={() => setSpeedMenuVisible(false)}
              anchor={
                <Button
                  mode="outlined"
                  onPress={() => setSpeedMenuVisible(true)}
                  style={styles.speedButton}
                  labelStyle={styles.speedButtonLabel}
                  compact
                >
                  {formatRate(playbackRate)}
                </Button>
              }
              anchorPosition="top"
            >
              {PLAYBACK_SPEEDS.map((speed) => (
                <Menu.Item
                  key={speed}
                  onPress={() => handleSpeedSelect(speed)}
                  title={formatRate(speed)}
                  titleStyle={speed === playbackRate ? styles.selectedSpeed : undefined}
                />
              ))}
            </Menu>
          </View>

          {/* Play/Pause Button (Center) */}
          <IconButton
            icon={isPlaying ? 'pause-circle' : 'play-circle'}
            size={80}
            iconColor="#6200ee"
            onPress={handlePlayPause}
            style={styles.playPauseButton}
          />

          {/* Skip Next Button (Right) */}
          <View style={styles.rightControl}>
            <IconButton
              icon="skip-next"
              size={48}
              iconColor="#6200ee"
              onPress={handleSkipNext}
              disabled={currentTrackIndex === messageCount - 1}
              style={styles.skipButton}
            />
          </View>
        </View>

        {/* Close Button */}
        <Button
          mode="text"
          onPress={handleClose}
          style={styles.closeButton}
        >
          Close
        </Button>
      </View>
    </View>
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
  content: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },

  // Loading State
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },

  // Empty State
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 16,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    marginTop: 8,
    marginBottom: 24,
    textAlign: 'center',
  },
  actionButton: {
    minWidth: 200,
  },

  // Error State
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 16,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    marginBottom: 24,
    textAlign: 'center',
  },
  errorButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  errorButton: {
    minWidth: 120,
  },

  // Finished State
  finishedTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 16,
    textAlign: 'center',
  },
  finishedText: {
    fontSize: 16,
    color: '#666',
    marginTop: 8,
    marginBottom: 24,
    textAlign: 'center',
  },
  finishedButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  finishedButton: {
    minWidth: 140,
  },

  // Playing State - Message Card
  messageCard: {
    elevation: 4,
    borderRadius: 12,
    marginBottom: 40,
  },
  messageCounter: {
    fontSize: 14,
    color: '#999',
    marginBottom: 8,
    textAlign: 'center',
  },
  senderPhone: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  timestamp: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  transcriptContainer: {
    marginTop: 16,
    maxHeight: 120,
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    padding: 12,
  },
  transcriptText: {
    fontSize: 14,
    color: '#444',
    lineHeight: 20,
    fontStyle: 'italic',
  },
  transcriptPending: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  transcriptPendingText: {
    fontSize: 12,
    color: '#999',
    marginLeft: 8,
    fontStyle: 'italic',
  },

  // Progress Section
  progressSection: {
    marginBottom: 40,
  },
  progressBar: {
    height: 8,
    borderRadius: 4,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  progressTime: {
    fontSize: 14,
    color: '#666',
  },

  // Playback Controls
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 32,
    paddingHorizontal: 20,
  },
  leftControl: {
    flex: 1,
    alignItems: 'flex-start',
  },
  rightControl: {
    flex: 1,
    alignItems: 'flex-end',
  },
  playPauseButton: {
    margin: 0,
  },
  skipButton: {
    margin: 0,
  },
  speedButton: {
    minWidth: 56,
    borderColor: '#6200ee',
  },
  speedButtonLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginHorizontal: 4,
  },
  selectedSpeed: {
    fontWeight: 'bold',
    color: '#6200ee',
  },

  // Close Button
  closeButton: {
    marginTop: 16,
  },
});
