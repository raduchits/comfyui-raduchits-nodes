# comfyui-raduchits-nodes

Custom ComfyUI nodes by [Raduchits](https://raduchits.com) ([@raduchits](https://github.com/raduchits)).

## (R) Resolution Switcher

A width/height output node with named, savable presets — add, rename, and
delete presets right from the node UI, no editing files or restarting
ComfyUI required.

- One dropdown, no manual width/height typing for resolutions you use often
- Add a new preset: click **Add new preset**, type a name and size, hit **Save**
- Delete: select a preset, click **Delete selected preset** twice to confirm
- Presets are stored in `presets.json` next to the node — back it up or
  share it with your own workflows

### Install

```bash
cd ComfyUI/custom_nodes
git clone https://github.com/raduchits/comfyui-raduchits-nodes.git
```

Restart ComfyUI, then right-click the canvas and search for
**(R) Resolution Switcher**.

No third-party Python dependencies — uses ComfyUI's own web server.

## License

MIT
