export type {
  DrsResolvedPayload,
  ErrorEventPayload,
  LocalTransportOptions,
  ManualSdpBundle,
  MatchBallResolvedPayload,
  MatchEndedPayload,
  MatchOpponentDisconnectedPayload,
  MatchStartedPayload,
  MatchStateSyncPayload,
  MatchTransport,
  OnlineMatchSetupRequest,
  RoomCreatedPayload,
  RoomJoinPayload,
  SocketTransportOptions,
  TransportConnectionStatus,
  TransportEvent,
  TransportFactoryConfig,
  TransportListener,
  TurnBowlCommittedPayload,
  TurnPhasePayload,
  WebRtcBootstrapMeta,
  WebRtcMatchTransport,
  WebRtcSignalPayload,
  WebRtcTransportOptions,
} from './types';

export { createLocalAiTransport } from './localAiTransport';
export { createPassAndPlayTransport } from './passAndPlayTransport';
export {
  createWebRtcTransport,
  decodeSdpBundle,
  encodeSdpBundle,
} from './webrtcTransport';
export {
  createOnlineSocket,
  createPrivateRoom,
  createSocketTransport,
  joinMatchmakingQueue,
  joinPrivateRoom,
  leaveMatchmakingQueue,
} from './socketTransport';

import { createLocalAiTransport } from './localAiTransport';
import { createPassAndPlayTransport } from './passAndPlayTransport';
import { createSocketTransport } from './socketTransport';
import { createWebRtcTransport } from './webrtcTransport';
import type { MatchTransport, TransportFactoryConfig } from './types';

export function createTransport(config: TransportFactoryConfig): MatchTransport {
  switch (config.mode) {
    case 'AI':
      return createLocalAiTransport(config);
    case 'PASS_AND_PLAY':
      return createPassAndPlayTransport(config);
    case 'WEBRTC':
      return createWebRtcTransport(config);
    case 'SOCKET':
      return createSocketTransport(config);
  }
}
