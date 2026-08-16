"""
(R) Resolution Switcher — ComfyUI custom node.
Part of the Raduchits node collection.
https://github.com/raduchits · https://raduchits.com

Folder layout expected:
  custom_nodes/comfyui-raduchits-nodes/__init__.py   <- this file
  custom_nodes/comfyui-raduchits-nodes/js/resolution_presets.js

No third-party dependencies — uses ComfyUI's own aiohttp server instance.
"""

import json
import os

from aiohttp import web
from server import PromptServer

PRESETS_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "presets.json")


def _load():
    if not os.path.exists(PRESETS_FILE):
        return {}
    try:
        with open(PRESETS_FILE, "r") as f:
            return json.load(f)
    except (json.JSONDecodeError, OSError):
        return {}


def _save(data):
    with open(PRESETS_FILE, "w") as f:
        json.dump(data, f, indent=2)


routes = PromptServer.instance.routes


@routes.get("/resolution_presets/list")
async def list_presets(request):
    return web.json_response(_load())


@routes.post("/resolution_presets/add")
async def add_preset(request):
    body = await request.json()
    name = str(body.get("name", "")).strip()
    width = int(body.get("width", 0))
    height = int(body.get("height", 0))
    if not name or width <= 0 or height <= 0:
        return web.json_response({"error": "invalid name/width/height"}, status=400)
    data = _load()
    data[name] = [width, height]
    _save(data)
    return web.json_response(data)


@routes.post("/resolution_presets/delete")
async def delete_preset(request):
    body = await request.json()
    name = str(body.get("name", "")).strip()
    data = _load()
    data.pop(name, None)
    _save(data)
    return web.json_response(data)


class RDCHTS_ResolutionSwitcher:
    """Node UI is built dynamically in JS (js/resolution_presets.js).
    The 'preset' widget is a plain STRING here; the frontend keeps its
    combo options in sync with presets.json and adds the Add/Delete
    buttons. This Python side just needs to look the name up at run time.
    """

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "preset": ("STRING", {"default": ""}),
            }
        }

    RETURN_TYPES = ("INT", "INT")
    RETURN_NAMES = ("width", "height")
    FUNCTION = "get_size"
    CATEGORY = "Raduchits"

    def get_size(self, preset):
        data = _load()
        if preset not in data:
            raise ValueError(
                f"Resolution preset '{preset}' not found. "
                f"Add one with the button on the node."
            )
        width, height = data[preset]
        return (int(width), int(height))


NODE_CLASS_MAPPINGS = {
    "RDCHTS_ResolutionSwitcher": RDCHTS_ResolutionSwitcher,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "RDCHTS_ResolutionSwitcher": "(R) Resolution Switcher",
}

WEB_DIRECTORY = "js"

__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS", "WEB_DIRECTORY"]
