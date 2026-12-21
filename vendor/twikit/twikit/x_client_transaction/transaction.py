import re
import bs4
import math
import time
import random
import base64
import hashlib
from typing import Union, List
from functools import reduce
from .cubic_curve import Cubic
from .interpolate import interpolate
from .rotation import convert_rotation_to_matrix
from .utils import float_to_hex, is_odd, base64_encode, handle_x_migration

# Patched 2026-05-17 (unclecode/twikit fork): X switched their webpack chunk
# format on 2026-03-18; the old layout had `"ondemand.s":"abc123"` inline,
# the new layout splits it into a name map (`,123:"ondemand.s"`) and a
# separate hash map (`,123:"abc123"`). Two-step lookup matches upstream
# iSarabjitDhiman/XClientTransaction v1.0.2. Refs upstream PRs #410, #411,
# #416 (all unmerged on d60/twikit).
ON_DEMAND_FILE_REGEX = re.compile(
    r""",(\d+):["']ondemand\.s["']""", flags=(re.VERBOSE | re.MULTILINE))
ON_DEMAND_HASH_PATTERN = r',{}:"([0-9a-f]+)"'
X_WEB_BASE = "https://abs.twimg.com/x-web/x-web/"
X_WEB_ENTRY_REGEX = re.compile(r"""x-web/x-web/(entry-client[\w-]*\.js)""")
X_WEB_STARTUP_REGEX = re.compile(r"""assets/(startup-dynamic[\w-]*\.js)""")
X_WEB_LAZY_DEFAULT_REGEX = re.compile(r"""import\(`\./([\w-]+\.js)`\)\.then\(\w+=>\w+\.default\(\)\)""")
FRAME_ID = re.compile(r"loading-x-anim-\d+")
INDICES_REGEX = re.compile(
    r"""(\(\w{1}\[(\d{1,2})\],\s*16\))+""", flags=(re.VERBOSE | re.MULTILINE))


class ClientTransaction:
    ADDITIONAL_RANDOM_NUMBER = 3
    DEFAULT_KEYWORD = "obfiowerehiring"
    DEFAULT_ROW_INDEX = None
    DEFAULT_KEY_BYTES_INDICES = None

    def __init__(self):
        self.home_page_response = None

    def state(self):
        if not self.home_page_response or not getattr(self, "animation_key", None):
            return None
        return {
            "key": self.key,
            "animationKey": self.animation_key,
            "rowIndex": self.DEFAULT_ROW_INDEX,
            "keyBytesIndices": self.DEFAULT_KEY_BYTES_INDICES,
        }

    def restore(self, state):
        if not state or not state.get("key") or not state.get("animationKey"):
            return False
        self.key = state["key"]
        self.key_bytes = self.get_key_bytes(key=self.key)
        self.animation_key = state["animationKey"]
        self.DEFAULT_ROW_INDEX = state.get("rowIndex")
        self.DEFAULT_KEY_BYTES_INDICES = state.get("keyBytesIndices")
        self.home_page_response = "restored"
        return True

    async def init(self, session, headers):
        home_page_response = await handle_x_migration(session, headers)

        self.home_page_response = self.validate_response(home_page_response)
        self.DEFAULT_ROW_INDEX, self.DEFAULT_KEY_BYTES_INDICES = await self.get_indices(
            self.home_page_response, session, headers)
        self.key = self.get_key(response=self.home_page_response)
        self.key_bytes = self.get_key_bytes(key=self.key)
        self.animation_key = self.get_animation_key(
            key_bytes=self.key_bytes, response=self.home_page_response)

    async def get_indices(self, home_page_response, session, headers):
        # Patched 2026-05-17: two-step lookup for X's new webpack chunk format.
        # 1) find the numeric index where "ondemand.s" appears in the name map
        # 2) using that index, find the hash in the hash map
        # 3) build the ondemand.s.<hash>a.js URL and fetch indices from it
        key_byte_indices = []
        response = self.validate_response(
            home_page_response) or self.home_page_response
        body = str(response)
        idx_match = ON_DEMAND_FILE_REGEX.search(body)
        if idx_match:
            chunk_idx = idx_match.group(1)
            hash_regex = re.compile(ON_DEMAND_HASH_PATTERN.format(chunk_idx))
            hash_match = hash_regex.search(body)
            if hash_match:
                on_demand_file_url = (
                    "https://abs.twimg.com/responsive-web/client-web/"
                    f"ondemand.s.{hash_match.group(1)}a.js"
                )
                on_demand_file_response = await session.request(
                    method="GET", url=on_demand_file_url, headers=headers
                )
                key_byte_indices_match = INDICES_REGEX.finditer(
                    str(on_demand_file_response.text))
                for item in key_byte_indices_match:
                    key_byte_indices.append(item.group(2))
        if not key_byte_indices:
            key_byte_indices = await self.get_x_web_indices(body, session, headers)
        if not key_byte_indices:
            raise Exception("Couldn't get KEY_BYTE indices")
        key_byte_indices = list(map(int, key_byte_indices))
        return key_byte_indices[0], key_byte_indices[1:]

    async def get_x_web_indices(self, body, session, headers):
        entry = X_WEB_ENTRY_REGEX.search(body)
        if not entry:
            return []
        entry_text = (await session.request(method="GET", url=X_WEB_BASE + entry.group(1), headers=headers)).text
        startup = X_WEB_STARTUP_REGEX.search(str(entry_text))
        if not startup:
            return []
        startup_text = (await session.request(method="GET", url=X_WEB_BASE + "assets/" + startup.group(1), headers=headers)).text
        for name in dict.fromkeys(X_WEB_LAZY_DEFAULT_REGEX.findall(str(startup_text))):
            module_text = (await session.request(method="GET", url=X_WEB_BASE + "assets/" + name, headers=headers)).text
            found = [item.group(2) for item in INDICES_REGEX.finditer(str(module_text))]
            if found:
                return found
        return []

    def validate_response(self, response: bs4.BeautifulSoup):
        if not isinstance(response, bs4.BeautifulSoup):
            raise Exception("invalid response")
        return response

    def get_key(self, response=None):
        response = self.validate_response(response) or self.home_page_response
        # <meta name="twitter-site-verification" content="mentU...+1yPz..../IcNS+......./RaF...R+b"/>
        element = response.select_one("[name='twitter-site-verification']")
        if not element:
            raise Exception("Couldn't get key from the page source")
        return element.get("content")

    def get_key_bytes(self, key: str):
        return list(base64.b64decode(bytes(key, 'utf-8')))

    def get_frames(self, response=None):
        response = self.validate_response(response) or self.home_page_response
        frames = [frame for frame in response.select("[id^='loading-x-anim-']") if FRAME_ID.fullmatch(frame.get("id") or "")]
        return sorted(frames, key=lambda frame: int(frame["id"].rsplit("-", 1)[1]))

    def get_2d_array(self, key_bytes: List[Union[float, int]], response, frames: bs4.ResultSet = None):
        if not frames:
            frames = self.get_frames(response)
        # return list(list(frames[key[5] % 4].children)[0].children)[1].get("d")[9:].split("C")
        return [[int(x) for x in re.sub(r"[^\d]+", " ", item).strip().split()] for item in list(list(frames[key_bytes[5] % 4].children)[0].children)[1].get("d")[9:].split("C")]

    def solve(self, value, min_val, max_val, rounding: bool):
        result = value * (max_val-min_val) / 255 + min_val
        return math.floor(result) if rounding else round(result, 2)

    def animate(self, frames, target_time):
        # from_color = f"#{''.join(['{:x}'.format(digit) for digit in frames[:3]])}"
        # to_color = f"#{''.join(['{:x}'.format(digit) for digit in frames[3:6]])}"
        # from_rotation = "rotate(0deg)"
        # to_rotation = f"rotate({solve(frames[6], 60, 360, True)}deg)"
        # easing_values = [solve(value, -1 if count % 2 else 0, 1, False)
        #                  for count, value in enumerate(frames[7:])]
        # easing = f"cubic-bezier({','.join([str(value) for value in easing_values])})"
        # current_time = round(target_time / 10) * 10

        from_color = [float(item) for item in [*frames[:3], 1]]
        to_color = [float(item) for item in [*frames[3:6], 1]]
        from_rotation = [0.0]
        to_rotation = [self.solve(float(frames[6]), 60.0, 360.0, True)]
        frames = frames[7:]
        curves = [self.solve(float(item), is_odd(counter), 1.0, False)
                  for counter, item in enumerate(frames)]
        cubic = Cubic(curves)
        val = cubic.get_value(target_time)
        color = interpolate(from_color, to_color, val)
        color = [value if value > 0 else 0 for value in color]
        rotation = interpolate(from_rotation, to_rotation, val)
        matrix = convert_rotation_to_matrix(rotation[0])
        # str_arr = [format(int(round(color[i])), '02x') for i in range(len(color) - 1)]
        # str_arr = [format(int(round(color[i])), 'x') for i in range(len(color) - 1)]
        str_arr = [format(round(value), 'x') for value in color[:-1]]
        for value in matrix:
            rounded = round(value, 2)
            if rounded < 0:
                rounded = -rounded
            hex_value = float_to_hex(rounded)
            str_arr.append(f"0{hex_value}".lower() if hex_value.startswith(
                ".") else hex_value if hex_value else '0')
        str_arr.extend(["0", "0"])
        animation_key = re.sub(r"[.-]", "", "".join(str_arr))
        return animation_key

    def get_animation_key(self, key_bytes, response):
        total_time = 4096
        # row_index, frame_time = [key_bytes[2] % 16, key_bytes[12] % 16 * (key_bytes[14] % 16) * (key_bytes[7] % 16)]
        # row_index, frame_time = [key_bytes[2] % 16, key_bytes[2] % 16 * (key_bytes[42] % 16) * (key_bytes[45] % 16)]

        row_index = key_bytes[self.DEFAULT_ROW_INDEX] % 16
        frame_time = reduce(lambda num1, num2: num1*num2,
                            [key_bytes[index] % 16 for index in self.DEFAULT_KEY_BYTES_INDICES])
        arr = self.get_2d_array(key_bytes, response)
        frame_row = arr[row_index]

        target_time = float(frame_time) / total_time
        animation_key = self.animate(frame_row, target_time)
        return animation_key

    def generate_transaction_id(self, method: str, path: str, response=None, key=None, animation_key=None, time_now=None):
        time_now = time_now or math.floor(
            (time.time() * 1000 - 1682924400 * 1000) / 1000)
        time_now_bytes = [(time_now >> (i * 8)) & 0xFF for i in range(4)]
        key = key or self.key or self.get_key(response)
        key_bytes = self.get_key_bytes(key)
        animation_key = animation_key or self.animation_key or self.get_animation_key(
            key_bytes, response)
        # hash_val = hashlib.sha256(f"{method}!{path}!{time_now}bird{animation_key}".encode()).digest()
        hash_val = hashlib.sha256(
            f"{method}!{path}!{time_now}{self.DEFAULT_KEYWORD}{animation_key}".encode()).digest()
        # hash_bytes = [int(hash_val[i]) for i in range(len(hash_val))]
        hash_bytes = list(hash_val)
        random_num = random.randint(0, 255)
        bytes_arr = [*key_bytes, *time_now_bytes, *
                     hash_bytes[:16], self.ADDITIONAL_RANDOM_NUMBER]
        out = bytearray(
            [random_num, *[item ^ random_num for item in bytes_arr]])
        return base64_encode(out).strip("=")
