import type { CarModelId, MultiplayerRoomState } from '../types/game';

export type WsConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

export interface MultiplayerCallbacks {
  onStatusChange: (status: WsConnectionStatus) => void;
  onRoomUpdate: (room: MultiplayerRoomState | null, playerId: string | null) => void;
  onRaceStarted: (room: MultiplayerRoomState, playerId: string | null) => void;
  onRaceFinished: (
    room: MultiplayerRoomState,
    playerId: string | null,
    onlineRaceToken?: string
  ) => void;
  onError: (message: string) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: MultiplayerCallbacks;
  private playerId: string | null = null;
  private activeRoomCode: string | null = null;
  private shouldReconnect = false;
  private reconnectTimer: number | null = null;
  private lastJoinMeta: { username: string; carId: CarModelId; color: string } | null = null;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  public connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.shouldReconnect = true;
    this.callbacks.onStatusChange('connecting');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      this.callbacks.onStatusChange('connected');
      // Auto-rejoin active room after unexpected disconnect
      if (this.activeRoomCode && this.playerId && this.lastJoinMeta) {
        this.send({
          type: 'room:join',
          code: this.activeRoomCode,
          playerId: this.playerId,
          ...this.lastJoinMeta,
        });
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data));
        if (msg.type === 'room:joined') {
          this.playerId = msg.playerId;
          this.activeRoomCode = msg.room?.code || null;
          this.callbacks.onRoomUpdate(msg.room, this.playerId);
        } else if (msg.type === 'room:state' || msg.type === 'room:tick') {
          this.callbacks.onRoomUpdate(msg.room, this.playerId);
        } else if (msg.type === 'room:race_started') {
          this.callbacks.onRoomUpdate(msg.room, this.playerId);
          this.callbacks.onRaceStarted(msg.room, this.playerId);
        } else if (msg.type === 'room:race_finished') {
          this.callbacks.onRoomUpdate(msg.room, this.playerId);
          this.callbacks.onRaceFinished(
            msg.room,
            this.playerId,
            typeof msg.onlineRaceToken === 'string' ? msg.onlineRaceToken : undefined
          );
        } else if (msg.type === 'room:error') {
          this.callbacks.onError(msg.error || 'Multiplayer error.');
        }
      } catch {
        // ignore malformed packets
      }
    };

    ws.onclose = () => {
      if (this.shouldReconnect) {
        this.callbacks.onStatusChange('reconnecting');
        this.reconnectTimer = window.setTimeout(() => this.connect(), 2000);
      } else {
        this.callbacks.onStatusChange('disconnected');
      }
    };

    ws.onerror = () => {
      // handled by onclose
    };
  }

  private send(payload: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public createRoom(params: { username: string; carId: CarModelId; color: string; isPublic: boolean }) {
    this.lastJoinMeta = { username: params.username, carId: params.carId, color: params.color };
    this.send({ type: 'room:create', ...params, playerId: this.playerId || undefined });
  }

  public quickMatchmake(params: { username: string; carId: CarModelId; color: string }) {
    this.lastJoinMeta = params;
    this.send({ type: 'room:matchmake', ...params, playerId: this.playerId || undefined });
  }

  public joinRoom(params: { code: string; username: string; carId: CarModelId; color: string }) {
    this.lastJoinMeta = { username: params.username, carId: params.carId, color: params.color };
    this.send({ type: 'room:join', ...params, playerId: this.playerId || undefined });
  }

  public setReady(ready: boolean) {
    this.send({ type: 'room:ready', ready });
  }

  public startRace() {
    this.send({ type: 'room:start' });
  }

  public sendProgress(typed: string, currentWpm: number) {
    this.send({ type: 'race:progress', typed, currentWpm });
  }

  public leaveRoom() {
    this.activeRoomCode = null;
    this.send({ type: 'room:leave' });
    this.callbacks.onRoomUpdate(null, this.playerId);
  }

  public disconnect() {
    this.shouldReconnect = false;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.callbacks.onStatusChange('disconnected');
  }
}
