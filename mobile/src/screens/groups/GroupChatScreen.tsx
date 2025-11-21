/**
 * GroupChatScreen - View Group Messages
 *
 * Task #48: Create GroupChatScreen (1 hour)
 *
 * Features:
 * - Display group name in header with back button
 * - List messages in FlatList with sender phone and duration
 * - Play All banner (if unheard count > 0)
 * - Record button to create new message
 * - Pull-to-refresh to reload messages
 * - Placeholder navigation for PlayAll and Recording screens (Task #50, #53)
 *
 * Dependencies:
 * - Group store (Task #45)
 * - API client (Task #39)
 * - VoiceMessage type
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Text,
  Button,
  FAB,
  Divider,
  Banner,
  ActivityIndicator,
} from 'react-native-paper';
import { useNavigation, useRoute } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RouteProp } from '@react-navigation/native';
import { useGroupStore } from '../../stores/groupStore';
import { api } from '../../services/api';
import { VoiceMessage } from '../../types';
import type { MainStackParamList } from '../../navigation/AppNavigator';
import { audioPlayer } from '../../services/audioPlayer';

type GroupChatNavigationProp = StackNavigationProp<MainStackParamList, 'GroupChat'>;
type GroupChatRouteProp = RouteProp<MainStackParamList, 'GroupChat'>;

// ═════════════════════════════════════════════════════════════════════════════
// GROUP CHAT SCREEN COMPONENT
// ═════════════════════════════════════════════════════════════════════════════

export default function GroupChatScreen() {
  // ─────────────────────────────────────────────────────────────────────────
  // NAVIGATION
  // ─────────────────────────────────────────────────────────────────────────

  const navigation = useNavigation<GroupChatNavigationProp>();
  const route = useRoute<GroupChatRouteProp>();

  // ─────────────────────────────────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────────────────────────────────

  const { currentGroup } = useGroupStore();

  const [messages, setMessages] = useState<VoiceMessage[]>([]);
  const [unheardCount, setUnheardCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedTranscripts, setExpandedTranscripts] = useState<Set<string>>(new Set());

  // ─────────────────────────────────────────────────────────────────────────
  // EFFECTS
  // ─────────────────────────────────────────────────────────────────────────

  // Fetch messages on mount
  useEffect(() => {
    if (currentGroup) {
      console.log('[GroupChatScreen] Mounting, fetching messages for:', currentGroup.groupID);
      fetchMessages();
      fetchUnheardCount();
    } else {
      console.warn('[GroupChatScreen] No current group set!');
    }
  }, [currentGroup?.groupID]);

  // MEMORY LEAK FIX: Clean up audio player when unmounting
  useEffect(() => {
    return () => {
      console.log('[GroupChatScreen] Unmounting - stopping audio playback');
      // Stop any playing audio and clean up event listeners
      audioPlayer.stop().catch((error) => {
        console.error('[GroupChatScreen] Failed to stop audio on unmount:', error);
      });
    };
  }, []);

  // ─────────────────────────────────────────────────────────────────────────
  // DATA FETCHING
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Fetch messages for current group
   */
  const fetchMessages = useCallback(async () => {
    if (!currentGroup) return;

    setIsLoading(true);
    setError(null);

    try {
      console.log('[GroupChatScreen] Fetching messages...');
      const response = await api.messages.listMessages(currentGroup.groupID);

      console.log('[GroupChatScreen] Messages fetched:', response.messages.length);
      setMessages(response.messages);
    } catch (error: any) {
      console.error('[GroupChatScreen] Failed to fetch messages:', error);
      setError(error.message || 'Failed to load messages');
    } finally {
      setIsLoading(false);
    }
  }, [currentGroup?.groupID]);

  /**
   * Fetch unheard message count
   */
  const fetchUnheardCount = useCallback(async () => {
    if (!currentGroup) return;

    try {
      const response = await api.messages.getUnheardMessages(currentGroup.groupID);
      setUnheardCount(response.messages.length);
      console.log('[GroupChatScreen] Unheard count:', response.messages.length);
    } catch (error: any) {
      console.error('[GroupChatScreen] Failed to fetch unheard count:', error);
    }
  }, [currentGroup?.groupID]);

  // ─────────────────────────────────────────────────────────────────────────
  // HANDLERS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Handle pull-to-refresh
   */
  const handleRefresh = useCallback(async () => {
    console.log('[GroupChatScreen] Refreshing messages...');
    await Promise.all([fetchMessages(), fetchUnheardCount()]);
  }, [fetchMessages, fetchUnheardCount]);

  /**
   * Handle Play All button press
   */
  const handlePlayAll = useCallback(() => {
    if (!currentGroup) return;
    console.log('[GroupChatScreen] Play All pressed');
    navigation.navigate('PlayAll', { groupId: currentGroup.groupID });
  }, [currentGroup, navigation]);

  /**
   * Handle Record button press (FAB)
   */
  const handleRecord = useCallback(() => {
    if (!currentGroup) return;
    console.log('[GroupChatScreen] Record pressed');
    navigation.navigate('Recording', { groupId: currentGroup.groupID });
  }, [currentGroup, navigation]);

  /**
   * Handle back button press
   */
  const handleBack = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  /**
   * Handle play individual message
   */
  const handlePlayMessage = useCallback(async (message: VoiceMessage) => {
    try {
      console.log('[GroupChatScreen] Playing message:', message.messageID);

      // Play this single message
      await audioPlayer.playAll([message]);

      // TODO: Mark as played after playback completes (future enhancement)
    } catch (error: any) {
      console.error('[GroupChatScreen] Failed to play message:', error);
      // Show error to user (could add Alert here)
    }
  }, []);

  /**
   * Toggle transcript expansion for a message
   */
  const handleToggleTranscript = useCallback((messageId: string) => {
    setExpandedTranscripts(prev => {
      const newSet = new Set(prev);
      if (newSet.has(messageId)) {
        newSet.delete(messageId);
      } else {
        newSet.add(messageId);
      }
      return newSet;
    });
  }, []);

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER HELPERS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Render single message item
   */
  const renderMessageItem = useCallback(({ item: message }: { item: VoiceMessage }) => {
    // Format duration (seconds to mm:ss)
    const minutes = Math.floor(message.duration / 60);
    const seconds = Math.floor(message.duration % 60);
    const durationText = `${minutes}:${seconds.toString().padStart(2, '0')}`;

    // Format timestamp
    const messageDate = new Date(message.timestamp);
    const timeText = messageDate.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    return (
      <>
        <TouchableOpacity
          style={styles.messageItem}
          activeOpacity={0.7}
          onPress={() => handlePlayMessage(message)}
        >
          <View style={styles.messageContent}>
            {/* Sender Info */}
            <View style={styles.messageHeader}>
              <Text style={styles.senderPhone}>{message.senderPhoneNumber}</Text>
              <Text style={styles.messageTime}>{timeText}</Text>
            </View>

            {/* Duration */}
            <View style={styles.messageDuration}>
              <Text style={styles.durationIcon}>🎤</Text>
              <Text style={styles.durationText}>{durationText}</Text>
            </View>

            {/* Transcript Display */}
            {message.transcript && message.transcript.status === 'completed' && (
              <TouchableOpacity
                style={styles.transcriptPreview}
                onPress={() => handleToggleTranscript(message.messageID)}
                activeOpacity={0.7}
              >
                <Text
                  style={styles.transcriptPreviewText}
                  numberOfLines={expandedTranscripts.has(message.messageID) ? undefined : 2}
                >
                  {message.transcript.text}
                </Text>
                {message.transcript.text.length > 100 && (
                  <Text style={styles.transcriptToggle}>
                    {expandedTranscripts.has(message.messageID) ? 'Show less' : 'Show more'}
                  </Text>
                )}
              </TouchableOpacity>
            )}

            {message.transcript && message.transcript.status === 'pending' && (
              <View style={styles.transcriptPreviewPending}>
                <ActivityIndicator size="small" color="#999" />
                <Text style={styles.transcriptPendingText}>Transcribing...</Text>
              </View>
            )}
          </View>
        </TouchableOpacity>
        <Divider />
      </>
    );
  }, [handlePlayMessage, handleToggleTranscript, expandedTranscripts]);

  /**
   * Render empty state
   */
  const renderEmptyState = useCallback(() => {
    // Don't show empty state while loading
    if (isLoading && messages.length === 0) {
      return null;
    }

    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyStateIcon}>🎙️</Text>
        <Text style={styles.emptyStateTitle}>No messages yet</Text>
        <Text style={styles.emptyStateText}>
          Tap the mic button below to record your first message!
        </Text>
      </View>
    );
  }, [isLoading, messages.length]);

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────

  if (!currentGroup) {
    return (
      <View style={styles.errorScreen}>
        <Text style={styles.errorScreenText}>No group selected</Text>
        <Button mode="contained" onPress={handleBack}>
          Go Back
        </Button>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {currentGroup.name}
          </Text>
          <Text style={styles.headerSubtitle}>
            {currentGroup.members.length} member{currentGroup.members.length !== 1 ? 's' : ''}
            {currentGroup.pendingInvites && currentGroup.pendingInvites.length > 0 && (
              ` · ${currentGroup.pendingInvites.length} pending`
            )}
          </Text>
        </View>
      </View>

      {/* Play All Banner */}
      {unheardCount > 0 && (
        <Banner
          visible={true}
          actions={[
            {
              label: 'Play All',
              onPress: handlePlayAll,
            },
          ]}
          icon="play-circle"
          style={styles.playAllBanner}
        >
          You have {unheardCount} unheard {unheardCount === 1 ? 'message' : 'messages'}
        </Banner>
      )}

      {/* Error Display */}
      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Messages List */}
      <FlatList
        data={messages}
        renderItem={renderMessageItem}
        keyExtractor={(message) => message.messageID}
        contentContainerStyle={[
          styles.listContent,
          messages.length === 0 && styles.listContentEmpty,
        ]}
        ListEmptyComponent={renderEmptyState}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={handleRefresh}
            colors={['#6200ee']} // Android
            tintColor="#6200ee" // iOS
          />
        }
        // Add bottom padding so FAB doesn't overlap last item
        ListFooterComponent={<View style={styles.listFooter} />}
      />

      {/* Floating Action Button - Record */}
      <FAB
        icon="microphone"
        label="Record"
        style={styles.fab}
        onPress={handleRecord}
      />
    </SafeAreaView>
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

  // ───────────────────────────────────────────────────────────────────────
  // HEADER
  // ───────────────────────────────────────────────────────────────────────

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 12,
    backgroundColor: '#6200ee',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  backButton: {
    padding: 8,
    marginRight: 4,
  },
  backButtonText: {
    fontSize: 28,
    color: '#ffffff',
    fontWeight: '600',
  },
  headerTitleContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#e0e0e0',
    marginTop: 2,
  },

  // ───────────────────────────────────────────────────────────────────────
  // PLAY ALL BANNER
  // ───────────────────────────────────────────────────────────────────────

  playAllBanner: {
    backgroundColor: '#e3f2fd',
  },

  // ───────────────────────────────────────────────────────────────────────
  // ERROR
  // ───────────────────────────────────────────────────────────────────────

  errorContainer: {
    backgroundColor: '#ffebee',
    padding: 12,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#c62828',
  },
  errorText: {
    fontSize: 14,
    color: '#c62828',
    lineHeight: 20,
  },
  errorScreen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorScreenText: {
    fontSize: 18,
    color: '#666',
    marginBottom: 20,
  },

  // ───────────────────────────────────────────────────────────────────────
  // LIST
  // ───────────────────────────────────────────────────────────────────────

  listContent: {
    flexGrow: 1,
  },
  listContentEmpty: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  listFooter: {
    height: 80, // Space for FAB
  },

  // ───────────────────────────────────────────────────────────────────────
  // MESSAGE ITEM
  // ───────────────────────────────────────────────────────────────────────

  messageItem: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  messageContent: {
    flex: 1,
  },
  messageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  senderPhone: {
    fontSize: 15,
    fontWeight: '600',
    color: '#000',
    fontFamily: 'monospace',
  },
  messageTime: {
    fontSize: 12,
    color: '#999',
  },
  messageDuration: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  durationIcon: {
    fontSize: 16,
    marginRight: 6,
  },
  durationText: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'monospace',
  },
  transcriptPreview: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  transcriptPreviewText: {
    fontSize: 14,
    color: '#444',
    lineHeight: 20,
    fontStyle: 'italic',
  },
  transcriptToggle: {
    fontSize: 12,
    color: '#6200ee',
    marginTop: 4,
    fontWeight: '600',
  },
  transcriptPreviewPending: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    flexDirection: 'row',
    alignItems: 'center',
  },
  transcriptPendingText: {
    fontSize: 12,
    color: '#999',
    marginLeft: 8,
    fontStyle: 'italic',
  },

  // ───────────────────────────────────────────────────────────────────────
  // EMPTY STATE
  // ───────────────────────────────────────────────────────────────────────

  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingBottom: 100, // Account for FAB
  },
  emptyStateIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyStateTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
    textAlign: 'center',
  },
  emptyStateText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
  },

  // ───────────────────────────────────────────────────────────────────────
  // FAB
  // ───────────────────────────────────────────────────────────────────────

  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    backgroundColor: '#c62828',
  },
});
