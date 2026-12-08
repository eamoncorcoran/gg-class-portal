/* The chat between an examiner and the student in their room.
   The messages live on the server; this draws them and sends new ones. */

import { esc, icon } from '/oral/common.js';

/**
 * @param panel    the element to build the chat in
 * @param me       'examiner' or 'student': whose messages sit on the right
 * @param onSend   called with the text of a new message
 * @param onToggle called when the panel opens or closes
 */
export function makeChat({ panel, me, onSend, onToggle }) {
  panel.innerHTML = `
    <div class="chat-head"><span data-title>Chat</span><button class="x" type="button" aria-label="Close chat">${icon.x}</button></div>
    <div class="chat-list" aria-live="polite"></div>
    <form class="chat-form">
      <input class="input" maxlength="500" placeholder="Type a message" aria-label="Message" autocomplete="off">
      <button class="btn primary" type="submit">Send</button>
    </form>`;
  const list = panel.querySelector('.chat-list');
  const input = panel.querySelector('input');
  let open = false;
  let count = 0; // messages drawn
  let seen = 0; // messages the person has had on screen
  let drawn = '';

  function setOpen(value, focus = true) {
    open = value;
    panel.hidden = !value;
    if (value) {
      seen = count;
      list.scrollTop = list.scrollHeight;
      if (focus) input.focus();
    }
    onToggle?.();
  }

  panel.querySelector('.x').addEventListener('click', () => setOpen(false));
  panel.querySelector('form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    onSend(text);
  });

  return {
    get open() { return open; },
    get unread() { return open ? 0 : Math.max(0, count - seen); },
    toggle() { setOpen(!open); },
    /** Back to an empty, closed chat, ready for the next student. */
    reset() {
      count = 0;
      seen = 0;
      drawn = '';
      list.innerHTML = '';
      input.value = '';
      if (open) setOpen(false);
    },
    render(messages, title) {
      panel.querySelector('[data-title]').textContent = title;
      const key = JSON.stringify(messages);
      if (key === drawn) return;
      drawn = key;
      const arrived = messages.length > count && messages[messages.length - 1].from !== me;
      count = messages.length;
      list.innerHTML = messages.map((m) => `<div class="bubble ${m.from === me ? 'mine' : 'theirs'}">${esc(m.text)}</div>`).join('')
        || '<div class="empty">No messages yet. Use this to type a word, a spelling or a note.</div>';
      // A new message opens the chat by itself, so it is never missed.
      if (arrived && !open) setOpen(true, false);
      else if (open) seen = count;
      list.scrollTop = list.scrollHeight;
      onToggle?.();
    },
  };
}
