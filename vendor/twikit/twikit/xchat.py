from __future__ import annotations

import base64
import hashlib
import hmac
import json
import struct


def _read_fields(data: bytes) -> dict[int, object]:
    """Reads the top-level fields of a Thrift binary-protocol struct.

    X Chat message events are Thrift binary structs. This walks the
    top-level fields and returns the ones needed to know who sent a
    message and when; it does not descend into nested structs and never
    touches the end-to-end-encrypted message body.
    """
    fields: dict[int, object] = {}
    i, n = 0, len(data)
    try:
        while i < n:
            ftype = data[i]
            i += 1
            if ftype == 0:
                break
            fid = struct.unpack(">h", data[i:i + 2])[0]
            i += 2
            if ftype == 11:
                length = struct.unpack(">i", data[i:i + 4])[0]
                i += 4
                fields[fid] = data[i:i + length]
                i += length
            elif ftype == 10:
                fields[fid] = struct.unpack(">q", data[i:i + 8])[0]
                i += 8
            elif ftype == 8:
                fields[fid] = struct.unpack(">i", data[i:i + 4])[0]
                i += 4
            elif ftype == 2:
                fields[fid] = bool(data[i])
                i += 1
            else:
                break
    except (struct.error, IndexError):
        pass
    return fields


KEEPALIVE = bytes.fromhex('0c00020c0002000000')
"""Message{messageInstruction{keepAliveInstruction{}}}, the frame X's own
chat app sends every 30 seconds to hold the chat-ws socket open."""

_INSTRUCTIONS = {
    1: 'pullMessages', 2: 'keepAlive', 3: 'pullMessagesFinished', 4: 'pinReminder',
    5: 'switchToHybridPull', 6: 'displayTemporaryPasscode', 7: 'deviceEnrollment',
}
_FIXED = {2: 1, 3: 1, 4: 8, 6: 2, 8: 4, 10: 8}


def _skip(data: bytes, i: int, ftype: int) -> int:
    """Returns the offset just past one Thrift binary value of ``ftype``."""
    if ftype in _FIXED:
        return i + _FIXED[ftype]
    if ftype == 11:
        return i + 4 + struct.unpack(">i", data[i:i + 4])[0]
    if ftype == 12:
        while True:
            inner = data[i]
            i += 1
            if inner == 0:
                return i
            i = _skip(data, i + 2, inner)
    if ftype in (14, 15):
        etype, size = data[i], struct.unpack(">i", data[i + 1:i + 5])[0]
        i += 5
        for _ in range(size):
            i = _skip(data, i, etype)
        return i
    if ftype == 13:
        ktype, vtype, size = data[i], data[i + 1], struct.unpack(">i", data[i + 2:i + 6])[0]
        i += 6
        for _ in range(size):
            i = _skip(data, _skip(data, i, ktype), vtype)
        return i
    raise ValueError(f'unknown thrift type {ftype}')


def _struct_at(data: bytes, i: int) -> dict[int, tuple[int, int]]:
    """Maps each field of the Thrift struct starting at ``i`` to its type and
    the offset its value starts at."""
    fields: dict[int, tuple[int, int]] = {}
    while i < len(data):
        ftype = data[i]
        if ftype == 0:
            break
        fid = struct.unpack(">h", data[i + 1:i + 3])[0]
        fields[fid] = (ftype, i + 3)
        i = _skip(data, i + 3, ftype)
    return fields


def key_version_of(encoded: str) -> str | None:
    """The conversation key version a message event was encrypted under
    (``MessageEvent.detail.messageCreateEvent.conversation_key_version``,
    ``vendor/chatXdk/thrift/event.thrift``), or the version a key-change
    event sets (``conversationKeyChangeEvent.conversation_key_version``)."""
    try:
        data = base64.b64decode(encoded)
        detail = _struct_at(data, 0).get(7)
        if not detail or detail[0] != 12:
            return None
        union = _struct_at(data, detail[1])
        for fid, version_field in ((1, 101), (3, 1)):
            inner = union.get(fid)
            if inner and inner[0] == 12:
                found = _struct_at(data, inner[1]).get(version_field)
                if found and found[0] == 11:
                    start = found[1]
                    length = struct.unpack(">i", data[start:start + 4])[0]
                    return data[start + 4:start + 4 + length].decode("utf-8", "replace")
    except (ValueError, struct.error, IndexError):
        return None
    return None


MESSAGE_KEY_SALT = b'xchat-message-key'
ATTACHMENT_KEY_SALT = b'xchat-attachment-key'


def contents_version_of(encoded: str) -> int:
    try:
        data = base64.b64decode(encoded)
        detail = _struct_at(data, 0).get(7)
        if not detail or detail[0] != 12:
            return 0
        created = _struct_at(data, detail[1]).get(1)
        if not created or created[0] != 12:
            return 0
        found = _struct_at(data, created[1]).get(112)
        return struct.unpack('>h', data[found[1]:found[1] + 2])[0] if found and found[0] == 6 else 0
    except (ValueError, struct.error, IndexError):
        return 0


def message_id_of(encoded: str) -> str | None:
    return _as_text(_read_fields(base64.b64decode(encoded)).get(2))


def derived_key(secret: bytes, salt: bytes, info: str) -> bytes:
    extracted = hmac.new(salt, secret, hashlib.sha256).digest()
    return hmac.new(extracted, info.encode('utf-8') + b'\x01', hashlib.sha256).digest()


def message_key(conversation_key: bytes, sender_id: str, message_id: str) -> bytes:
    return derived_key(conversation_key, MESSAGE_KEY_SALT, f'{int(sender_id)}:{message_id}')


def attachment_key(conversation_key: bytes, sender_id: str, message_id: str, attachment_id: str) -> bytes:
    return derived_key(message_key(conversation_key, sender_id, message_id), ATTACHMENT_KEY_SALT, attachment_id)


EVENT_KINDS = {1: 'messageCreate', 3: 'conversationKeyChange', 4: 'groupChange', 5: 'messageFailure', 6: 'messageTyping', 7: 'messageDelete', 8: 'conversationDelete', 9: 'conversationMetadataChange', 10: 'grokSearchResponse', 12: 'markConversationRead', 13: 'markConversationUnread', 14: 'memberAccountDelete'}


def event_kind_of(encoded: str) -> str | None:
    """Which ``MessageEventDetail`` a message event carries
    (``vendor/chatXdk/thrift/event.thrift``)."""
    try:
        data = base64.b64decode(encoded)
        detail = _struct_at(data, 0).get(7)
        if not detail or detail[0] != 12:
            return None
        union = _struct_at(data, detail[1])
        return next((EVENT_KINDS.get(fid, str(fid)) for fid in union), None)
    except (ValueError, struct.error, IndexError):
        return 'unreadable'


def frame_of(raw: bytes) -> dict:
    """Reads one chat-ws socket frame, a Thrift binary ``Message`` union.

    Returns ``kind`` (``messageEvent``, ``messageInstruction``,
    ``batchedMessageEvents`` or ``unknown``), the frame's message events as
    base64 ``MessageEvent`` structs in ``events`` (what chat-xdk's
    ``decrypt_event`` takes), and for an instruction its ``instruction``
    name and, on a pull, the ``sequence_start`` X says to pull from.
    """
    out: dict = {'kind': 'unknown', 'events': []}
    if len(raw) < 4 or raw[0] != 12:
        return out
    fid = struct.unpack(">h", raw[1:3])[0]
    if fid == 1:
        end = _skip(raw, 3, 12)
        out.update(kind='messageEvent', events=[base64.b64encode(raw[3:end]).decode()])
    elif fid == 2:
        out['kind'] = 'messageInstruction'
        if raw[3] == 12:
            which = struct.unpack(">h", raw[4:6])[0]
            out['instruction'] = _INSTRUCTIONS.get(which, f'instruction{which}')
            if which == 1:
                start = _read_fields(raw[6:]).get(1)
                out['sequence_start'] = _as_text(start)
    elif fid == 3:
        out['kind'] = 'batchedMessageEvents'
        i = 3
        while i < len(raw) and raw[i] != 0:
            ftype, inner = raw[i], struct.unpack(">h", raw[i + 1:i + 3])[0]
            i += 3
            if ftype == 15 and inner == 1 and raw[i] == 12:
                size = struct.unpack(">i", raw[i + 1:i + 5])[0]
                i += 5
                for _ in range(size):
                    end = _skip(raw, i, 12)
                    out['events'].append(base64.b64encode(raw[i:end]).decode())
                    i = end
            else:
                i = _skip(raw, i, ftype)
    return out


def token_of(response: dict) -> str | None:
    """Finds the chat-ws JWT in a ``GenerateXChatTokenMutation`` answer."""
    stack = [response]
    while stack:
        item = stack.pop()
        if isinstance(item, dict):
            stack.extend(item.values())
        elif isinstance(item, list):
            stack.extend(item)
        elif isinstance(item, str) and item.count('.') == 2 and len(item) > 100:
            return item
    return None


def _as_text(value: object) -> str | None:
    if isinstance(value, (bytes, bytearray)):
        try:
            return value.decode("utf-8")
        except UnicodeDecodeError:
            return None
    return None


def decode_event(encoded: str) -> dict:
    """Decodes an X Chat message event's who/when from its base64 Thrift.

    Returns the event id, sender id, conversation id and time in epoch
    milliseconds. The message text is encrypted in a separate field and is
    not decoded here.
    """
    fields = _read_fields(base64.b64decode(encoded))
    time_raw = _as_text(fields.get(6))
    return {
        "event_id": _as_text(fields.get(1)),
        "sender_id": _as_text(fields.get(3)),
        "conversation_id": _as_text(fields.get(4)),
        "time_ms": int(time_raw) if time_raw and time_raw.isdigit() else None,
    }


def public_keys_of(response: dict) -> list[dict]:
    """Flattens a GetPublicKeysQuery answer into one dict per user.

    Each entry carries the user's rest id, their latest registered key
    (identity ``public_key``, ``signing_public_key``, the binding
    signature and its ``version``) and, when tokens were asked for, the
    Juicebox ``token_map`` their keys are stored under.
    """
    out = []
    data = (response or {}).get('data') or {}
    for user in data.get('user_results_by_rest_ids') or []:
        rest_id = str(user.get('rest_id') or '')
        keys = (((user.get('result') or {}).get('get_public_keys')) or {})
        entries = keys.get('public_keys_with_token_map') or []
        best = None
        for entry in entries:
            meta = entry.get('public_key_with_metadata') or {}
            version = str(meta.get('version') or '')
            if best is None or int(version or 0) > int(best['version'] or 0):
                key = meta.get('public_key') or {}
                best = {
                    'user_id': rest_id,
                    'version': version,
                    'public_key': key.get('public_key'),
                    'signing_public_key': key.get('signing_public_key'),
                    'identity_public_key_signature': key.get('identity_public_key_signature'),
                    'token_map': entry.get('token_map'),
                }
        if best:
            out.append(best)
    return out


def signing_key_entry(key: dict) -> dict:
    """Maps one user's public keys to the shape chat-xdk verifies against."""
    return {
        'user_id': key['user_id'],
        'public_key_version': key['version'],
        'public_key': key['signing_public_key'],
        'identity_public_key': key['public_key'],
        'identity_public_key_signature': key['identity_public_key_signature'],
    }


def juicebox_config(token_map: dict) -> str:
    """Builds the Juicebox config chat-xdk unlocks with from a token map."""
    return json.dumps({
        'key_store_token_map_json': token_map['key_store_token_map_json'],
        'token_map': [
            {'key': t['key'], 'value': {'address': t['value']['address'], 'token': t['value']['token']}}
            for t in token_map.get('token_map') or []
        ],
        'max_guess_count': token_map.get('max_guess_count'),
    })


def message_of(decrypted: dict) -> dict:
    """Reads one chat-xdk decrypted event into who, when and what was said."""
    event = decrypted.get('event') or {}
    raw = decrypted.get('original_b64')
    head = decode_event(raw) if raw else {}
    if event.get('type') in ('GroupChange', 'SettingsChange'):
        return changed_message(event, raw, head)
    content = event.get('content') if isinstance(event.get('content'), dict) else {}
    kind = content.get('content_type') or ('Text' if 'text' in content else None)
    out = {
        'event_id': head.get('event_id') or event.get('message_id'),
        'conversation_id': event.get('conversation_id') or head.get('conversation_id'),
        'sender_id': str(event.get('sender_id') or head.get('sender_id') or ''),
        'time_ms': head.get('time_ms'),
        'type': event.get('type'),
        'kind': kind,
        'text': None,
    }
    if kind == 'Text':
        said = content.get('text') or ''
        shared = [a for a in (attachment_text(x) for x in content.get('attachments') or []) if a and a not in said]
        out['text'] = ' '.join([said, *shared]).strip()
        sealed = bool(raw) and contents_version_of(raw) >= 1
        message_id = message_id_of(raw) if sealed else None
        media = []
        for index, attachment in enumerate(content.get('attachments') or []):
            found = media_of(attachment)
            if not found:
                continue
            if sealed:
                own = (attachment.get('media') or {}).get('attachment_id')
                found['sealed'] = [out['sender_id'], message_id, own if own is not None else message_id if index == 0 else f'{message_id}#{index}']
            media.append(found)
        others = [a for a in content.get('attachments') or [] if isinstance(a, dict) and any(a.get(k) for k in ('post', 'url', 'unified_card', 'money'))]
        if others:
            out['shared'] = others
        passed = content.get('forwarded_message')
        if isinstance(passed, dict):
            out['forwarded'] = passed.get('message_text') or ''
            out['text'] = out['text'] or out['forwarded']
        if isinstance(content.get('quick_reply'), dict):
            out['asked'] = content['quick_reply']
        if content.get('ctas'):
            out['buttons'] = content['ctas']
        if media:
            out['media'] = media
            out['key_version'] = str(event.get('key_version') or head.get('key_version') or '') or None
    elif kind == 'Edit':
        out['text'] = f"(edited) {content.get('new_text') or ''}".strip()
        out['target_message_id'] = str(content.get('target_message_id') or '')
    elif kind == 'Reaction':
        out['text'] = f"(reacted {content.get('emoji') or ''})".replace(' )', ')')
        out['target_message_id'] = str(content.get('target_message_id') or '')
    return out


RECEIPT_KINDS = ('markConversationRead', 'markConversationUnread', 'messageTyping')


def unopened_of(encoded: str | None, error: Exception | str) -> dict:
    """An event chat-xdk couldn't open. A read receipt, an unread marker or
    a typing notice says nothing, so it comes back as a marker
    (``kind`` ``MarkRead``) whatever its signature; anything else keeps its
    error."""
    head = decode_event(encoded) if encoded else {}
    text = str(error)
    if (encoded and event_kind_of(encoded) in RECEIPT_KINDS) or 'ReadReceipt' in text:
        return {**head, 'type': 'Message', 'kind': 'MarkRead', 'text': None}
    return {**head, 'type': 'Message', 'text': None, 'error': text[:200], 'original_b64': encoded}


GROUP_RULES_CHANGE = 12
SETTINGS = {
    'MessageDurationRemoved': ('disappearingOff', 'Turned off disappearing messages'),
    'ScreenCaptureDetectionEnabled': ('screenshotAlertsOn', 'Turned on screenshot alerts'),
    'ScreenCaptureDetectionDisabled': ('screenshotAlertsOff', 'Turned off screenshot alerts'),
    'ScreenCaptureBlockingEnabled': ('screenshotsBlocked', 'Blocked screenshots'),
    'ScreenCaptureBlockingDisabled': ('screenshotsAllowed', 'Allowed screenshots'),
}
GROUP_PEOPLE = {
    'AdminsAdded': ('adminsAdded', 'Made {people} an admin', 'admin_ids'),
    'AdminsRemoved': ('adminsRemoved', 'Took admin away from {people}', 'admin_ids'),
    'MembersAdded': ('peopleAdded', 'Added {people}', 'member_ids'),
    'MembersRemoved': ('peopleRemoved', 'Removed {people}', 'member_ids'),
    'JoinRejected': ('joinRefused', 'Turned down {people}', 'user_ids'),
    'JoinRequested': ('joinAsked', '{people} asked to join', 'user_id'),
}
BY_THEMSELVES = {
    'AdminsRemoved': 'Stopped being an admin',
    'MembersAdded': 'Joined the group',
    'MembersRemoved': 'Left the group',
    'JoinRequested': 'Asked to join',
}
GROUP_PLAIN = {
    'AvatarChanged': ('groupPicture', "Changed the group's picture"),
    'InviteEnabled': ('inviteOn', 'Turned on the invite link'),
    'InviteDisabled': ('inviteOff', 'Turned off the invite link'),
}
DURATIONS = ((604800, 'week'), (86400, 'day'), (3600, 'hour'), (60, 'minute'), (1, 'second'))


def how_many(people: list) -> str:
    return 'someone' if len(people) == 1 else f'{len(people)} people'


def lasting(milliseconds: object) -> str | None:
    seconds = int(milliseconds or 0) // 1000
    size, name = next(((size, name) for size, name in DURATIONS if seconds and seconds % size == 0), (0, ''))
    return f"{seconds // size} {name}{'' if seconds == size else 's'}" if size else None


def group_change_id(encoded: str | None) -> int | None:
    try:
        data = base64.b64decode(encoded or '')
        at = 0
        for fid in (7, 4, 1):
            found = _struct_at(data, at).get(fid)
            if not found or found[0] != 12:
                return None
            at = found[1]
        return next(iter(_struct_at(data, at)), None)
    except (ValueError, struct.error, IndexError):
        return None


def group_happened(change: dict, sender: str, encoded: str | None) -> dict | None:
    name = change.get('change_type')
    title = ' '.join(str(change.get('new_title') or change.get('title') or '').split())
    if name == 'Created':
        return {'sort': 'groupCreated', 'text': f'Started the group \u201c{title}\u201d' if title else 'Started the group'}
    if name == 'TitleChanged':
        return {'sort': 'groupRenamed', 'text': f"Changed the group's name to \u201c{title}\u201d" if title else "Took the group's name off"}
    if name in GROUP_PLAIN:
        sort, text = GROUP_PLAIN[name]
        return {'sort': sort, 'text': text}
    if name in GROUP_PEOPLE:
        sort, words, field = GROUP_PEOPLE[name]
        held = change.get(field)
        people = [str(one) for one in (held if isinstance(held, list) else [held]) if one]
        if name in BY_THEMSELVES and people == [sender]:
            return {'sort': sort, 'text': BY_THEMSELVES[name]}
        told = words.replace('{people}', how_many(people) if people else 'someone')
        return {'sort': sort, 'text': told[:1].upper() + told[1:], **({'words': words, 'people': people} if people else {})}
    if group_change_id(encoded) == GROUP_RULES_CHANGE:
        return {'sort': 'groupRules', 'text': 'Changed what people can do in the group'}
    return None


def settings_happened(change: dict) -> dict | None:
    name = change.get('setting')
    if name == 'MessageDuration':
        long = lasting(change.get('ttl_msec'))
        return {'sort': 'disappearingOn', 'text': f'Set messages to disappear after {long}' if long else 'Turned on disappearing messages'}
    return {'sort': SETTINGS[name][0], 'text': SETTINGS[name][1]} if name in SETTINGS else None


def changed_message(event: dict, raw: str | None, head: dict) -> dict:
    change = event.get('change') if isinstance(event.get('change'), dict) else {}
    sender = str(event.get('sender_id') or head.get('sender_id') or '')
    out = {
        'event_id': head.get('event_id') or event.get('message_id'),
        'conversation_id': event.get('conversation_id') or head.get('conversation_id'),
        'sender_id': sender,
        'time_ms': head.get('time_ms'),
        'type': 'Message',
        'kind': 'Quiet',
        'text': None,
    }
    if change.get('setting') in ('Muted', 'Unmuted'):
        return out
    found = group_happened(change, sender, raw) if event.get('type') == 'GroupChange' else settings_happened(change)
    return with_happened(out, found) if found else with_unread(out, event_kind_of(raw) if raw else event.get('type'))


def with_unread(message: dict, name: object) -> dict:
    return {**message, 'kind': 'Unknown', 'unread': str(name or 'message'), 'text': "(something log can't read yet)"}


APP_CARD = 'Payment attachment'
CARD_TEXT = '(a card)'
MARK_READ = 5
SAYS_NOTHING = (3, MARK_READ, 6, 7, 8, 12, 15)
CALLS = {10: 'ended', 11: 'missed', 16: 'started'}
HAPPENED = {9: ('screenCapture', 'Took a screenshot'), 13: ('requestAccepted', 'Accepted the message request'), 14: ('nickname', 'Set a nickname')}
SCREEN_RECORDING = 2
CALL_AUDIO_FIELD = {'ended': 3, 'missed': 2, 'started': 1}


def call_in(contents: bytes) -> dict | None:
    holder = _struct_at(contents, 0).get(1)
    if not holder or holder[0] != 12:
        return None
    for fid, (ftype, start) in _struct_at(contents, holder[1]).items():
        if fid not in CALLS or ftype != 12:
            continue
        fields = _struct_at(contents, start)
        change = CALLS[fid]
        audio = fields.get(CALL_AUDIO_FIELD[change])
        lasted = fields.get(2) if change == 'ended' else None
        return {
            'change': change,
            'sort': ('voice' if contents[audio[1]] else 'video') if audio and audio[0] == 2 else None,
            'seconds': struct.unpack('>q', contents[lasted[1]:lasted[1] + 8])[0] if lasted and lasted[0] == 10 else None,
        }
    return None


def happened_in(contents: bytes) -> dict | None:
    holder = _struct_at(contents, 0).get(1)
    if not holder or holder[0] != 12:
        return None
    for fid, (ftype, start) in _struct_at(contents, holder[1]).items():
        if fid not in HAPPENED or ftype != 12:
            continue
        sort, text = HAPPENED[fid]
        kind = _struct_at(contents, start).get(1) if fid == 9 else None
        recorded = kind and kind[0] == 8 and struct.unpack('>i', contents[kind[1]:kind[1] + 4])[0] == SCREEN_RECORDING
        return {'sort': sort, 'text': 'Recorded the screen' if recorded else text}
    return None


def string_at(data: bytes, start: int) -> str:
    size = struct.unpack('>i', data[start:start + 4])[0]
    return data[start + 4:start + 4 + size].decode('utf-8', 'replace')


def app_cards_in(contents: bytes) -> list[dict]:
    at = 0
    for fid, ftype in ((1, 12), (1, 12), (3, 15)):
        found = _struct_at(contents, at).get(fid)
        if not found or found[0] != ftype:
            return []
        at = found[1]
    kind, count = contents[at], struct.unpack('>i', contents[at + 1:at + 5])[0]
    at += 5
    cards = []
    for _ in range(count if kind == 12 else 0):
        card = _struct_at(contents, at).get(6)
        if card and card[0] == 12:
            fields = _struct_at(contents, card[1])
            cards.append({name: string_at(contents, fields[fid][1]) for fid, name in ((3, 'url'), (4, 'attachment_id')) if fid in fields and fields[fid][0] == 11})
        at = _skip(contents, at, 12)
    return cards


def is_app_card(attachment: dict) -> bool:
    money = attachment.get('money') or {}
    return money.get('fallback_text') == APP_CARD and not money.get('payload')


def with_app_cards(message: dict, encoded: str, conversation_key: bytes | None) -> dict:
    if not any(is_app_card(one) for one in message.get('shared') or []):
        return message
    contents = opened_contents(encoded, conversation_key) if conversation_key else None
    held = iter(app_cards_in(contents) if contents else [])
    shared = [{'jetfuel': next(held, {})} if is_app_card(one) else one for one in message['shared']]
    text = message.get('text') or ''
    for url in [one['jetfuel']['url'] for one in shared if (one.get('jetfuel') or {}).get('url')]:
        text = text.replace(CARD_TEXT, '' if url in text else url, 1).strip()
    return {**message, 'shared': shared, 'text': text}


def entry_id_in(contents: bytes) -> int | None:
    holder = _struct_at(contents, 0).get(1)
    return next(iter(_struct_at(contents, holder[1])), None) if holder and holder[0] == 12 else None


def told_apart(message: dict, encoded: str, conversation_key: bytes | None) -> dict:
    contents = opened_contents(encoded, conversation_key) if conversation_key else None
    if not contents:
        return message
    call = call_in(contents)
    happened = None if call else happened_in(contents)
    if call or happened:
        return with_call(message, call) if call else with_happened(message, happened)
    found = entry_id_in(contents)
    if found in SAYS_NOTHING:
        return {**message, 'kind': 'MarkRead' if found == MARK_READ else 'Quiet'}
    return with_unread(message, found)


def read_message(decrypted: dict, keys: dict | None) -> dict:
    message = message_of(decrypted)
    encoded = decrypted.get('original_b64')
    if not encoded:
        return message
    try:
        key = (keys or {}).get(str(key_version_of(encoded) or ''))
        if message.get('kind') == 'Unknown' and message.get('text') is None:
            return told_apart(message, encoded, key)
        return with_app_cards(message, encoded, key)
    except Exception:
        return message


def opened_contents(encoded: str, conversation_key: bytes) -> bytes | None:
    try:
        from nacl.secret import SecretBox

        data = base64.b64decode(encoded)
        detail = _struct_at(data, 0).get(7)
        created = _struct_at(data, detail[1]).get(1) if detail and detail[0] == 12 else None
        sealed = _struct_at(data, created[1]).get(100) if created and created[0] == 12 else None
        if not sealed or sealed[0] != 11:
            return None
        start = sealed[1]
        length = struct.unpack('>i', data[start:start + 4])[0]
        key = message_key(conversation_key, str(decode_event(encoded)['sender_id']), str(message_id_of(encoded))) if contents_version_of(encoded) >= 1 else conversation_key
        return SecretBox(bytes(key)).decrypt(data[start + 4:start + 4 + length])
    except Exception:
        return None


def with_happened(message: dict, happened: dict | None) -> dict:
    return {**message, 'kind': 'Happened', 'happened': happened, 'text': f"> *{happened['text']}*"} if happened else message


def with_call(message: dict, call: dict | None) -> dict:
    if not call:
        return message
    sort = f"{call['sort']} call" if call.get('sort') else 'call'
    return {**message, 'kind': 'Call', 'call': call, 'text': f"({sort} {call['change']})"}


def is_marker(message: dict) -> bool:
    """A decrypted event that says nothing: a read or unread marker, a
    reaction taken back, or a content type chat-xdk doesn't know."""
    return message.get('text') is None and not message.get('error') and message.get('kind') not in (None, 'Text')


XCHAT_MEDIA_URL = 'https://ton.x.com/i/ton/data/xchat_media/{conversation_id}/{media_hash_key}'
XCHAT_MEDIA_PART_BYTES = 1024 * 1024
XCHAT_MEDIA_AUDIO = 4


def media_of(attachment: dict) -> dict | None:
    """An encrypted media attachment's download reference, as X's chat app
    keeps it (``DmMessageEntryAttachment.Media``): the blob's hash key on
    ton.x.com, its filename and its kind."""
    if not isinstance(attachment, dict):
        return None
    media = attachment.get('media') or {}
    key = media.get('media_hash_key')
    if not key:
        return None
    return {
        'media_hash_key': key,
        'filename': media.get('filename'),
        'type': str(media.get('type') or 'media').lower(),
        'filesize_bytes': media.get('filesize_bytes'),
        **{k: v for k, v in (('width', (media.get('dimensions') or {}).get('width')), ('height', (media.get('dimensions') or {}).get('height')), ('duration_millis', media.get('duration_millis'))) if v},
    }


def attachment_text(attachment: dict) -> str | None:
    """A shared post, link, card, media or payment as one line of text."""
    if not isinstance(attachment, dict):
        return None
    post = attachment.get('post') or {}
    if post:
        return post.get('post_url') or (f"https://x.com/i/status/{post['rest_id']}" if post.get('rest_id') else '(a post)')
    url = attachment.get('url') or {}
    if url:
        return url.get('url') or url.get('display_title') or '(a link)'
    media = attachment.get('media') or {}
    if media:
        return f"({str(media.get('type') or 'media').lower()}{': ' + media['filename'] if media.get('filename') else ''})"
    if attachment.get('unified_card'):
        return attachment['unified_card'].get('url') or CARD_TEXT
    money = attachment.get('money') or {}
    if is_app_card(attachment):
        return CARD_TEXT
    if money:
        return money.get('fallback_text') or '(a payment)'
    return None
