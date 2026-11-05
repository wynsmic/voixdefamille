import { Inject, Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { DefaultEventsMap, Server, Socket } from 'socket.io';
import { IdentityService } from '../identity/application/identity.service';
import { TokenVerifier } from '../identity/application/token-verifier';
import { CONTACT_POLICY, type ContactPolicy } from './contact-policy';

interface SocketUser {
  id: string;
  phone: string | null;
  firstname: string;
  lastname: string;
}

interface SocketData {
  user?: SocketUser;
  /** Phones this socket is currently allowed to exchange call/signal events with. */
  peers: Set<string>;
}

type MemoriSocket = Socket<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, SocketData>;

/**
 * WebRTC signaling relay.
 *
 * Security model: the socket is authenticated at handshake (same token as the
 * HTTP API, `auth: { token }`). Identity (`from`) is always taken from the
 * server-side user, never from the payload. A peer relationship is opened only
 * by `call-user` towards someone sharing a project with the caller.
 *
 * Scaling limit: the phone -> socket registry is in memory, so this gateway
 * must run as a single task until a socket.io Redis adapter is added
 * (docs/backlog.md).
 */
@WebSocketGateway()
export class SignalingGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(SignalingGateway.name);
  private readonly socketsByPhone = new Map<string, string>();

  @WebSocketServer() server!: Server;

  constructor(
    private readonly verifier: TokenVerifier,
    private readonly identity: IdentityService,
    @Inject(CONTACT_POLICY) private readonly contacts: ContactPolicy,
  ) {}

  async handleConnection(socket: MemoriSocket): Promise<void> {
    socket.data.peers = new Set();
    try {
      const token = (socket.handshake.auth as { token?: string } | undefined)?.token;
      const principal = await this.verifier.verify(token);
      const user = await this.identity.requireUser(principal);
      socket.data.user = user;
      if (user.phone) this.socketsByPhone.set(user.phone, socket.id);
    } catch {
      socket.emit('auth:error', { message: 'Unauthorized' });
      socket.disconnect(true);
    }
  }

  handleDisconnect(socket: MemoriSocket): void {
    const phone = socket.data.user?.phone;
    if (phone && this.socketsByPhone.get(phone) === socket.id) {
      this.socketsByPhone.delete(phone);
    }
  }

  /** Legacy event kept for client compatibility; registration happens at handshake. */
  @SubscribeMessage('user:connect')
  handleUserConnect(@ConnectedSocket() socket: MemoriSocket) {
    socket.emit('user:registered', { phone: socket.data.user?.phone ?? null });
  }

  @SubscribeMessage('call-user')
  async handleCallUser(
    @MessageBody() data: { targetUserId?: string },
    @ConnectedSocket() socket: MemoriSocket,
  ) {
    const caller = socket.data.user;
    const target = typeof data?.targetUserId === 'string' ? data.targetUserId : undefined;
    if (!caller || !target) return;

    const targetSocketId = this.socketsByPhone.get(target);
    if (!targetSocketId || !(await this.contacts.canContact(caller.id, target))) {
      // Same answer whether offline or not allowed: no presence leak.
      socket.emit('user:not_connected', { userId: target });
      return;
    }
    socket.data.peers.add(target);
    const targetSocket = this.server.sockets.sockets.get(targetSocketId) as
      MemoriSocket | undefined;
    if (caller.phone) targetSocket?.data.peers.add(caller.phone);
    this.server.to(targetSocketId).emit('call:incoming', {
      from: {
        id: caller.id,
        firstname: caller.firstname,
        lastname: caller.lastname,
        phone: caller.phone,
      },
    });
  }

  @SubscribeMessage('call:accept')
  handleCallAccept(@MessageBody() data: { to?: string }, @ConnectedSocket() socket: MemoriSocket) {
    this.relay(socket, data?.to, 'call:accepted', {});
  }

  @SubscribeMessage('call:reject')
  handleCallReject(@MessageBody() data: { to?: string }, @ConnectedSocket() socket: MemoriSocket) {
    this.relay(socket, data?.to, 'call:rejected', {});
  }

  @SubscribeMessage('signal')
  handleSignal(
    @MessageBody() data: { to?: string; type?: string; payload?: unknown },
    @ConnectedSocket() socket: MemoriSocket,
  ) {
    // The payload (SDP offer/answer, ICE candidate) MUST be forwarded:
    // dropping it made WebRTC negotiation impossible before this fix.
    this.relay(socket, data?.to, 'signal', {
      type: data?.type,
      payload: data?.payload,
    });
  }

  private relay(socket: MemoriSocket, to: string | undefined, event: string, body: object) {
    const from = socket.data.user?.phone;
    if (!from || !to || !socket.data.peers.has(to)) {
      socket.emit('call:error', { message: 'Not in a call with this user' });
      return;
    }
    const targetSocketId = this.socketsByPhone.get(to);
    if (!targetSocketId) {
      socket.emit('user:not_connected', { userId: to });
      return;
    }
    this.server.to(targetSocketId).emit(event, { ...body, from, to });
  }
}
