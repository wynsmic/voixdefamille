import type { IdentityService } from '../identity/application/identity.service';
import type { TokenVerifier } from '../identity/application/token-verifier';
import type { ContactPolicy } from './contact-policy';
import { SignalingGateway } from './signaling.gateway';

type Emitted = { room?: string; event: string; body: unknown };

function setup() {
  const users: Record<string, { id: string; phone: string; firstname: string; lastname: string }> =
    {
      'tok-alice': {
        id: 'alice',
        phone: '+33600000001',
        firstname: 'Alice',
        lastname: 'A',
      },
      'tok-bob': {
        id: 'bob',
        phone: '+33600000002',
        firstname: 'Bob',
        lastname: 'B',
      },
      'tok-eve': {
        id: 'eve',
        phone: '+33600000003',
        firstname: 'Eve',
        lastname: 'E',
      },
    };
  const verifier = {
    verify: async (t?: string) => {
      if (!t || !users[t]) throw new Error('bad token');
      return { sub: t };
    },
  } as unknown as TokenVerifier;
  const identity = {
    requireUser: async (p: { sub: string }) => users[p.sub],
  } as unknown as IdentityService;
  // Alice and Bob share a project; Eve shares nothing.
  const contacts: ContactPolicy = {
    canContact: async (caller, phone) =>
      (caller === 'alice' && phone === users['tok-bob'].phone) ||
      (caller === 'bob' && phone === users['tok-alice'].phone),
  };

  const gateway = new SignalingGateway(verifier, identity, contacts);
  const emitted: Emitted[] = [];
  const sockets = new Map<string, unknown>();
  gateway.server = {
    to: (room: string) => ({
      emit: (event: string, body: unknown) => emitted.push({ room, event, body }),
    }),
    sockets: { sockets },
  } as unknown as SignalingGateway['server'];

  const connect = async (id: string, token?: string) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- minimal socket double
    const socket: any = {
      id,
      handshake: { auth: { token } },
      data: {},
      own: [] as Emitted[],
      emit(event: string, body: unknown) {
        this.own.push({ event, body });
      },
      disconnected: false,
      disconnect() {
        this.disconnected = true;
      },
    };
    sockets.set(id, socket);
    await gateway.handleConnection(socket);
    return socket;
  };
  return { gateway, emitted, connect };
}

describe('SignalingGateway', () => {
  it('disconnects sockets without a valid token', async () => {
    const { connect } = setup();
    const anon = await connect('s0');
    expect(anon.disconnected).toBe(true);
    expect(anon.own[0].event).toBe('auth:error');
  });

  it('relays a call and forwards the WebRTC payload with server-side identity', async () => {
    const { gateway, emitted, connect } = setup();
    const alice = await connect('sA', 'tok-alice');
    const bob = await connect('sB', 'tok-bob');

    await gateway.handleCallUser({ targetUserId: '+33600000002' }, alice);
    expect(emitted.at(-1)).toMatchObject({
      room: 'sB',
      event: 'call:incoming',
    });

    const offer = { sdp: 'v=0...', type: 'offer' };
    gateway.handleSignal({ to: '+33600000001', type: 'offer', payload: offer }, bob);
    expect(emitted.at(-1)).toEqual({
      room: 'sA',
      event: 'signal',
      body: {
        type: 'offer',
        payload: offer,
        from: '+33600000002',
        to: '+33600000001',
      },
    });
  });

  it('refuses calls to people outside the caller projects, without leaking presence', async () => {
    const { gateway, emitted, connect } = setup();
    const eve = await connect('sE', 'tok-eve');
    await connect('sA', 'tok-alice');
    await gateway.handleCallUser({ targetUserId: '+33600000001' }, eve);
    expect(emitted).toHaveLength(0);
    expect(eve.own.at(-1).event).toBe('user:not_connected');
  });

  it('refuses signals to a peer the socket is not in a call with', async () => {
    const { gateway, emitted, connect } = setup();
    const eve = await connect('sE', 'tok-eve');
    await connect('sA', 'tok-alice');
    gateway.handleSignal({ to: '+33600000001', type: 'offer', payload: {} }, eve);
    expect(emitted).toHaveLength(0);
    expect(eve.own.at(-1).event).toBe('call:error');
  });
});
