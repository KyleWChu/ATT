/**
 * Playback Service for react-native-track-player
 *
 * This service handles background audio playback for the Play All feature.
 * It must be registered with TrackPlayer before using the player.
 */

import TrackPlayer, { Event } from 'react-native-track-player';

/**
 * Background playback service
 * This function will be executed when the app is in the background
 */
export async function PlaybackService() {
  TrackPlayer.addEventListener(Event.RemotePlay, () => TrackPlayer.play());
  TrackPlayer.addEventListener(Event.RemotePause, () => TrackPlayer.pause());
  TrackPlayer.addEventListener(Event.RemoteStop, () => TrackPlayer.stop());
  TrackPlayer.addEventListener(Event.RemoteNext, () => TrackPlayer.skipToNext());
  TrackPlayer.addEventListener(Event.RemotePrevious, () => TrackPlayer.skipToPrevious());
}
