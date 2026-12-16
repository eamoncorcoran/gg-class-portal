/* The video call of one chat: two people, or three.
   LiveKit's browser library is loaded as a plain script before this module.
   Every other person gets a tile in `tilesEl`; our own camera goes in `localEl`. */

const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('');

/**
 * Join a chat. `onChange(info)` fires whenever something changes:
 *   info.connected      we are in the room
 *   info.reconnecting   the connection dropped and is being restored
 *   info.others         how many other people are in the room
 *   info.mic            our microphone is on
 *   info.mediaError     why the camera or microphone could not start
 *   info.audioBlocked   the browser wants a tap before it plays sound
 *   info.lost           the call ended without us ending it (the network went)
 *   info.elsewhere      this person opened the chat in another tab or device
 */
export async function startCall({ url, token, tilesEl, localEl, onChange }) {
  const LK = window.LivekitClient;
  if (!LK) throw new Error('The video library did not load.');
  const room = new LK.Room({ adaptiveStream: true, dynacast: true, disconnectOnPageLeave: true });
  const info = {
    connected: false, reconnecting: false, others: 0, mic: false,
    mediaError: '', audioBlocked: false, lost: false, elsewhere: false,
  };
  const me = room.localParticipant;
  let over = false;

  const update = () => {
    if (over) return;
    info.others = room.remoteParticipants.size;
    info.mic = me.isMicrophoneEnabled;
    info.audioBlocked = !room.canPlaybackAudio;
    tilesEl.dataset.count = String(Math.max(1, tilesEl.children.length));
    onChange?.(info);
  };

  const tileFor = (who) => {
    let tile = tilesEl.querySelector(`[data-who="${who.sid}"]`);
    if (!tile) {
      tile = document.createElement('div');
      tile.className = 'tile';
      tile.dataset.who = who.sid;
      const face = document.createElement('div');
      face.className = 'face';
      face.textContent = initials(who.name);
      const name = document.createElement('div');
      name.className = 'name';
      name.textContent = who.name || '';
      tile.append(face, name);
      tilesEl.append(tile);
    }
    return tile;
  };

  const showLocal = () => {
    if (over) return;
    const pub = me.getTrackPublication(LK.Track.Source.Camera);
    if (pub?.videoTrack && me.isCameraEnabled) {
      pub.videoTrack.attach(localEl);
      localEl.hidden = false;
    } else {
      localEl.hidden = true;
    }
  };

  room
    .on(LK.RoomEvent.TrackSubscribed, (track, pub, who) => {
      const tile = tileFor(who);
      const el = track.attach();
      el.dataset.sid = pub.trackSid;
      if (track.kind === 'video') {
        el.setAttribute('playsinline', '');
        el.setAttribute('webkit-playsinline', '');
        el.muted = true; // a camera carries no sound; muted video is never held back by a browser
        if (pub.isMuted) el.setAttribute('data-muted', '');
        el.play?.().catch(() => {});
      } else {
        el.hidden = true;
      }
      tile.prepend(el);
      update();
    })
    .on(LK.RoomEvent.TrackUnsubscribed, (track, pub) => {
      track.detach();
      for (const el of tilesEl.querySelectorAll(`[data-sid="${pub.trackSid}"]`)) el.remove();
      update();
    })
    .on(LK.RoomEvent.TrackMuted, (pub, who) => {
      if (who !== me) tilesEl.querySelector(`video[data-sid="${pub.trackSid}"]`)?.setAttribute('data-muted', '');
      update();
      showLocal();
    })
    .on(LK.RoomEvent.TrackUnmuted, (pub, who) => {
      if (who !== me) tilesEl.querySelector(`video[data-sid="${pub.trackSid}"]`)?.removeAttribute('data-muted');
      update();
      showLocal();
    })
    .on(LK.RoomEvent.ParticipantConnected, (who) => { tileFor(who); update(); })
    .on(LK.RoomEvent.ParticipantDisconnected, (who) => {
      tilesEl.querySelector(`[data-who="${who.sid}"]`)?.remove();
      update();
    })
    // Whoever is talking gets a green edge, so three people can tell who has the floor.
    .on(LK.RoomEvent.ActiveSpeakersChanged, (speakers) => {
      const talking = new Set(speakers.map((who) => who.sid));
      for (const tile of tilesEl.children) tile.classList.toggle('speaking', talking.has(tile.dataset.who));
    })
    .on(LK.RoomEvent.LocalTrackPublished, () => { update(); showLocal(); })
    .on(LK.RoomEvent.LocalTrackUnpublished, () => { update(); showLocal(); })
    .on(LK.RoomEvent.AudioPlaybackStatusChanged, update)
    .on(LK.RoomEvent.Reconnecting, () => { info.reconnecting = true; update(); })
    .on(LK.RoomEvent.Reconnected, () => { info.reconnecting = false; update(); })
    .on(LK.RoomEvent.Disconnected, (reason) => {
      info.connected = false;
      info.reconnecting = false;
      info.elsewhere = reason === LK.DisconnectReason?.DUPLICATE_IDENTITY;
      // Taken out by the server (a change of group, the end of a chat) is not a lost call.
      const R = LK.DisconnectReason || {};
      const meant = [R.PARTICIPANT_REMOVED, R.ROOM_DELETED, R.CLIENT_INITIATED].filter((r) => r !== undefined).includes(reason);
      info.lost = !info.elsewhere && !meant;
      update();
    });

  await room.connect(url, token);
  info.connected = true;
  for (const who of room.remoteParticipants.values()) tileFor(who);

  // Camera and microphone are tried apart, so the message can say which failed.
  const problems = [];
  try { await me.setMicrophoneEnabled(true); } catch { problems.push('microphone'); }
  try { await me.setCameraEnabled(true, { facingMode: 'user' }); } catch { problems.push('camera'); }
  if (problems.length) info.mediaError = `Could not start your ${problems.join(' and ')}.`;
  room.startAudio().catch(() => {});
  update();
  showLocal();

  return {
    info,
    async setMic(on) {
      try { await me.setMicrophoneEnabled(on); } catch { /* stays as it was */ }
      update();
    },
    async unblockAudio() { await room.startAudio().catch(() => {}); update(); },
    async leave() {
      over = true;
      room.removeAllListeners();
      await room.disconnect().catch(() => {});
      tilesEl.innerHTML = '';
      tilesEl.dataset.count = '1';
      localEl.srcObject = null;
      localEl.hidden = true;
    },
  };
}
