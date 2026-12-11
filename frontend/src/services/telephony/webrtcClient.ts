import {
  Invitation,
  Inviter,
  Registerer,
  Session,
  SessionState,
  UserAgent,
} from 'sip.js';

export type WebRtcStatus =
  | 'UNCONFIGURED'
  | 'DISCONNECTED'
  | 'REGISTERING'
  | 'REGISTERED'
  | 'RINGING'
  | 'IN_CALL'
  | 'ERROR';

export interface WebRtcInitOptions {
  extensionNumber: string;
  sipUsername: string;
  sipSecret: string;
  displayName: string;
  wssUrl: string;
  sipDomain: string;
  stunServers?: string[];
  onStatusChange?: (status: WebRtcStatus, detail?: string) => void;
  onIncomingInvite?: (fromExtension: string, invitation: Invitation) => void;
}

class IntelliCallWebRtcClient {
  private userAgent: UserAgent | null = null;
  private registerer: Registerer | null = null;
  private activeSession: Session | null = null;
  private remoteAudio: HTMLAudioElement | null = null;
  private onStatusChange?: (status: WebRtcStatus, detail?: string) => void;
  private onIncomingInvite?: (fromExtension: string, invitation: Invitation) => void;
  private sipDomain = '';

  private setStatus(status: WebRtcStatus, detail?: string) {
    this.onStatusChange?.(status, detail);
  }

  private attachAudioStreams(session: Session) {
    const sdh = session.sessionDescriptionHandler as unknown as {
      peerConnection?: RTCPeerConnection;
    };
    const pc = sdh?.peerConnection;
    if (!pc) return;

    if (!this.remoteAudio) {
      this.remoteAudio = new Audio();
      this.remoteAudio.autoplay = true;
    }

    const remoteStream = new MediaStream();
    pc.getReceivers().forEach((receiver) => {
      if (receiver.track) remoteStream.addTrack(receiver.track);
    });
    this.remoteAudio.srcObject = remoteStream;
    void this.remoteAudio.play().catch(() => {});
  }

  private cleanupAudio() {
    if (this.remoteAudio?.srcObject) {
      const stream = this.remoteAudio.srcObject as MediaStream;
      stream.getTracks().forEach((t) => t.stop());
      this.remoteAudio.srcObject = null;
    }
  }

  private wireSessionLifecycle(session: Session) {
    this.activeSession = session;
    session.stateChange.addListener((state) => {
      if (state === SessionState.Establishing) {
        this.setStatus('RINGING');
      } else if (state === SessionState.Established) {
        this.setStatus('IN_CALL');
        this.attachAudioStreams(session);
      } else if (state === SessionState.Terminated) {
        this.cleanupAudio();
        this.activeSession = null;
        this.setStatus('REGISTERED');
      }
    });
  }

  async connect(opts: WebRtcInitOptions) {
    this.onStatusChange = opts.onStatusChange;
    this.onIncomingInvite = opts.onIncomingInvite;
    this.sipDomain = opts.sipDomain;

    if (!opts.wssUrl || !opts.sipDomain) {
      this.setStatus('UNCONFIGURED', 'Asterisk WSS URL or SIP Domain not configured');
      return;
    }

    await this.disconnect();
    this.setStatus('REGISTERING');

    const uri = UserAgent.makeURI(`sip:${opts.sipUsername}@${opts.sipDomain}`);
    if (!uri) {
      this.setStatus('ERROR', 'Invalid SIP URI configuration');
      return;
    }

    const ua = new UserAgent({
      uri,
      displayName: opts.displayName,
      authorizationUsername: opts.sipUsername,
      authorizationPassword: opts.sipSecret,
      transportOptions: {
        server: opts.wssUrl,
      },
      sessionDescriptionHandlerFactoryOptions: {
        peerConnectionConfiguration: {
          iceServers: (opts.stunServers?.length
            ? opts.stunServers
            : ['stun:stun.l.google.com:19302']
          ).map((urls) => ({ urls })),
        },
      },
      delegate: {
        onInvite: (invitation) => {
          const from =
            invitation.remoteIdentity?.uri?.user ||
            invitation.remoteIdentity?.displayName ||
            'Unknown';
          this.wireSessionLifecycle(invitation);
          this.setStatus('RINGING', `Incoming SIP call from ${from}`);
          this.onIncomingInvite?.(from, invitation);
        },
      },
    });

    this.userAgent = ua;

    try {
      await ua.start();
      const reg = new Registerer(ua);
      this.registerer = reg;
      await reg.register();
      this.setStatus('REGISTERED', `Registered as Ext ${opts.extensionNumber}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Asterisk WebSocket registration failed';
      this.setStatus('ERROR', msg);
    }
  }

  async callExtension(targetExtension: string) {
    if (!this.userAgent || !this.sipDomain) {
      throw new Error('SIP WebRTC UserAgent is not registered with Asterisk WSS');
    }
    const targetUri = UserAgent.makeURI(`sip:${targetExtension}@${this.sipDomain}`);
    if (!targetUri) {
      throw new Error(`Invalid target extension URI: ${targetExtension}`);
    }

    const inviter = new Inviter(this.userAgent, targetUri, {
      sessionDescriptionHandlerOptions: {
        constraints: { audio: true, video: false },
      },
    });
    this.wireSessionLifecycle(inviter);
    await inviter.invite();
    return inviter;
  }

  async acceptInvitation(invitation: Invitation) {
    await invitation.accept({
      sessionDescriptionHandlerOptions: {
        constraints: { audio: true, video: false },
      },
    });
  }

  async rejectInvitation(invitation: Invitation) {
    await invitation.reject();
    this.activeSession = null;
    this.setStatus('REGISTERED');
  }

  setMuted(muted: boolean) {
    const sdh = this.activeSession?.sessionDescriptionHandler as unknown as {
      peerConnection?: RTCPeerConnection;
    };
    sdh?.peerConnection?.getSenders().forEach((sender) => {
      if (sender.track?.kind === 'audio') {
        sender.track.enabled = !muted;
      }
    });
  }

  setHeld(held: boolean) {
    const sdh = this.activeSession?.sessionDescriptionHandler as unknown as {
      peerConnection?: RTCPeerConnection;
    };
    sdh?.peerConnection?.getSenders().forEach((sender) => {
      if (sender.track?.kind === 'audio') {
        sender.track.enabled = !held;
      }
    });
    if (this.remoteAudio) {
      this.remoteAudio.muted = held;
    }
  }

  async hangup() {
    if (!this.activeSession) return;
    try {
      if (this.activeSession.state === SessionState.Established) {
        await this.activeSession.bye();
      } else if (this.activeSession instanceof Inviter) {
        await this.activeSession.cancel();
      } else if (this.activeSession instanceof Invitation) {
        await this.activeSession.reject();
      }
    } finally {
      this.cleanupAudio();
      this.activeSession = null;
      this.setStatus('REGISTERED');
    }
  }

  async disconnect() {
    try {
      await this.hangup();
      if (this.registerer) {
        await this.registerer.unregister().catch(() => {});
      }
      if (this.userAgent) {
        await this.userAgent.stop().catch(() => {});
      }
    } finally {
      this.registerer = null;
      this.userAgent = null;
      this.setStatus('DISCONNECTED');
    }
  }
}

export const webrtcClient = new IntelliCallWebRtcClient();
