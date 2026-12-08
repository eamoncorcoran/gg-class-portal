/* The video call, shared by the examiner's room and the student's exam.
   LiveKit's browser library is loaded as a plain script before this module. */

const LK = window.LivekitClient;

/**
 * Join a room. The other person's camera and any shared screen go in
 * `remoteEl`; our own camera goes in `localEl`. `onChange(info)` fires
 * whenever something changes:
 *   info.connected      we are in the room
 *   info.reconnecting   the connection dropped and is being restored
 *   info.others         how many other people are in the room
 *   info.mic / info.cam whether ours are on
 *   info.sharing        we are sharing our screen
 *   info.remoteCam      the other person's camera is showing
 *   info.remoteSharing  the other person is sharing their screen
 *   info.mediaError     why the camera or microphone could not start
 *   info.audioBlocked   the browser wants a click before it plays sound
 */
export async function startCall({ url, token, remoteEl, localEl, onChange }) {
  const room = new LK.Room({ adaptiveStream: true, dynacast: true });
  const info = {
    connected: false, reconnecting: false, others: 0,
    mic: false, cam: false, sharing: false,
    remoteCam: false, remoteSharing: false,
    mediaError: '', audioBlocked: false,
  };
  const me = room.localParticipant;

  const update = () => {
    info.others = room.remoteParticipants.size;
    info.mic = me.isMicrophoneEnabled;
    info.cam = me.isCameraEnabled;
    info.sharing = me.isScreenShareEnabled;
    info.remoteCam = !!remoteEl.querySelector('video[data-source="camera"]:not([data-muted])');
    info.remoteSharing = !!remoteEl.querySelector('video[data-source="screen_share"]');
    info.audioBlocked = !room.canPlaybackAudio;
    onChange?.(info);
  };

  const showLocal = () => {
    const pub = me.getTrackPublication(LK.Track.Source.Camera);
    if (pub?.videoTrack && me.isCameraEnabled) {
      pub.videoTrack.attach(localEl);
      localEl.hidden = false;
    } else {
      localEl.hidden = true;
    }
  };

  const setMuted = (pub, muted) => {
    const el = remoteEl.querySelector(`[data-sid="${pub.trackSid}"]`);
    if (el) el.toggleAttribute('data-muted', muted);
  };

  room
    .on(LK.RoomEvent.TrackSubscribed, (track, pub, who) => {
      const el = track.attach();
      el.dataset.source = pub.source;
      el.dataset.sid = pub.trackSid;
      el.dataset.who = who.sid;
      if (track.kind === 'video') el.setAttribute('playsinline', '');
      if (pub.isMuted) el.setAttribute('data-muted', '');
      remoteEl.appendChild(el);
      update();
    })
    // Elements are found by the ids put on them above: by the time these fire,
    // LiveKit has often detached the track already and no longer knows the element.
    .on(LK.RoomEvent.TrackUnsubscribed, (track, pub) => {
      track.detach();
      for (const el of remoteEl.querySelectorAll(`[data-sid="${pub.trackSid}"]`)) el.remove();
      update();
    })
    .on(LK.RoomEvent.TrackMuted, (pub, who) => { if (who !== me) setMuted(pub, true); update(); showLocal(); })
    .on(LK.RoomEvent.TrackUnmuted, (pub, who) => { if (who !== me) setMuted(pub, false); update(); showLocal(); })
    .on(LK.RoomEvent.ParticipantConnected, update)
    .on(LK.RoomEvent.ParticipantDisconnected, (who) => {
      for (const el of remoteEl.querySelectorAll(`[data-who="${who.sid}"]`)) el.remove();
      update();
    })
    .on(LK.RoomEvent.LocalTrackPublished, () => { update(); showLocal(); })
    // Fires when sharing is stopped from the browser's own "Stop sharing" bar.
    .on(LK.RoomEvent.LocalTrackUnpublished, () => { update(); showLocal(); })
    .on(LK.RoomEvent.AudioPlaybackStatusChanged, update)
    .on(LK.RoomEvent.Reconnecting, () => { info.reconnecting = true; update(); })
    .on(LK.RoomEvent.Reconnected, () => { info.reconnecting = false; update(); })
    .on(LK.RoomEvent.Disconnected, () => { info.connected = false; info.reconnecting = false; update(); });

  await room.connect(url, token);
  info.connected = true;

  // Camera and microphone are tried apart, so losing one does not lose both.
  const problems = [];
  try { await me.setMicrophoneEnabled(true); } catch { problems.push('microphone'); }
  try { await me.setCameraEnabled(true); } catch { problems.push('camera'); }
  if (problems.length) info.mediaError = `Could not start your ${problems.join(' and ')}.`;
  room.startAudio().catch(() => {});
  update();
  showLocal();

  const attempt = async (what, fn) => {
    try {
      await fn();
      info.mediaError = '';
    } catch {
      info.mediaError = `Could not start your ${what}.`;
    }
    update();
    showLocal();
  };

  return {
    info,
    setMic: (on) => attempt('microphone', () => me.setMicrophoneEnabled(on)),
    setCam: (on) => attempt('camera', () => me.setCameraEnabled(on)),
    /** Share a screen, window or tab (with its sound). Cancelling the browser's picker is not an error. */
    async setShare(on) {
      try { await me.setScreenShareEnabled(on, { audio: true }); } catch { /* picker cancelled */ }
      update();
    },
    async unblockAudio() { await room.startAudio().catch(() => {}); update(); },
    async leave() {
      await room.disconnect();
      remoteEl.innerHTML = '';
      localEl.srcObject = null;
      localEl.hidden = true;
    },
  };
}
