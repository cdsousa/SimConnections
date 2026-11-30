# SimConnections

*99% vibe-coded, experimental app for creating browser-based cockpit panels for MSFS2024*

![EXT LT panel — iniBuilds A320neo v2](./panels/ext-light/screenshot.png)

I wanted a simple way to have a cockpit panel in a browser tab (on a second monitor, a tablet, etc.) and have it talk to the sim. I also wanted to be able to design the panels in HTML and related web technologies, decoupled from the backend. SimConnections is that: a small Node server that holds a SimConnect connection and links it to HTML-designed panels.

Fair warning: this is experimental vibe code. I use it to switch external lights on the iniBuilds A320neo from my phone.

## What you need

- [Bun](https://bun.sh) or Node (examples below use Bun)
- MSFS 2024 with the right aircraft loaded, with SimConnect over TCP enabled, with host/port matching `config.json` (same idea as `SimConnect.cfg` on the sim side; TCP port is usually 500)

## Get it running

### Setup (once)

From the project folder:

```bash
bun install
```

The server reads `config.json` if there is one, otherwise it uses the bundled `config.default.json` (HTTP 3847, SimConnect 127.0.0.1:500). Copy that file to `config.json` and edit it when you need different host/port.

### Run a panel

Start the server with some panel (it keeps running until you Ctrl+C). 

```bash
bun run start -- --panel ./panels/parking_brake_example
```

For the A320neo exterior lights panel (the screenshot at the top):

```bash
bun run start -- --panel ./panels/ext-light
```

## Offline mode

You can also open a panel and click through the switches without having the simulator running:

```bash
bun run start -- --offline --panel ./panels/ext-light
```

Widget state stays in memory on the server, the status line shows offline, and nothing is sent to MSFS.

## Making your own panel

Each panel is just a folder the server serves as static files. You need at least:

| File | What it's for |
|------|----------------|
| `index.html` | Layout, switches, labels—your UI |
| `panel.json` | Which sim/L: variables each control maps to |
| `style.css`, images, … | Optional; most panels have some |

In `index.html`:

1. Load the runtime: `<script src="/__simconnections/client.js"></script>`
2. Put connection text on something with `data-sc-status` (see the ext-light panel for placement).
3. Wire controls with `data-sc-widget="idFromPanelJson"`.

Simple on/off (sim event style) looks like a checkbox:

```html
<input type="checkbox" data-sc-widget="parkingBrake" />
```

Multi-position switches use a small button group—copy from `panels/ext-light/`:

```html
<div data-sc-type="enum" data-sc-widget="strobeLight" role="group">
  <button type="button" class="enum__btn" data-sc-value="0">ON</button>
  <button type="button" class="enum__btn" data-sc-value="1">AUTO</button>
  <button type="button" class="enum__btn" data-sc-value="2">OFF</button>
</div>
```

(Your CSS can make those look like overhead rockers; the ext-light folder is the reference.)

### `panel.json`

Version is always `1` for now. Each widget has an `id` that must match the HTML.

Classic simvar + client event (parking brake style):

```json
{
  "version": 1,
  "widgets": [
    {
      "id": "parkingBrake",
      "type": "bool",
      "read": {
        "name": "BRAKE PARKING POSITION",
        "unit": "bool",
        "datum": "int32"
      },
      "write": {
        "event": "PARKING_BRAKE_SET",
        "on": 1,
        "off": 0
      }
    }
  ]
}
```

`panels/parking_brake_example/` is the living minimal version of that.

### L: variables (typical add-on aircraft)

Many payware planes expose switches as local vars. SimConnections reads/writes them as floats.

Two-state ON/OFF on one L: var—either `lvar-bool` in the manifest or `lvar-enum` with two states (ext-light uses enums so everything shares the same rocker UI):

```json
{
  "id": "beaconLight",
  "type": "lvar-enum",
  "lvar": "INI_BEACON_LIGHT_SWITCH",
  "states": [
    { "value": 1, "label": "ON" },
    { "value": 0, "label": "OFF" }
  ]
}
```

Three-or-more positions on one L: var:

```json
{
  "id": "strobeLight",
  "type": "lvar-enum",
  "lvar": "INI_STROBE_LIGHT_SWITCH",
  "states": [
    { "value": 0, "label": "ON" },
    { "value": 1, "label": "AUTO" },
    { "value": 2, "label": "OFF" }
  ]
}
```

The numeric `value` entries have to match what the aircraft expects—when in doubt, flip the switch in the sim, watch the variable in the Behaviours/Variables UI, and steal the numbers from there.

## WebSocket protocol (if you're curious)

The browser opens `/ws` on the same host as the panel. Main message types:

| Message | Meaning |
|---------|---------|
| `{"type":"status","connected":true,"sim":"SunRise"}` | Sim link is up |
| `{"type":"status","connected":true,"offline":true}` | Offline mode |
| `{"type":"values","widgets":{…}}` | Full snapshot of widget values |
| `{"type":"set","id":"…","value":…}` | Browser asking to change a widget |

The bundled `client/simconnections.js` already handles this; you only need the protocol if you're building your own client.

## Where things live in the repo

```
config.default.json      # default ports and SimConnect target (committed)
config.json              # optional local overrides (gitignored)
src/server.ts            # HTTP, static panel, WebSocket
src/simconnect.ts        # sim session when not offline
src/offline-session.ts   # in-memory state when --offline
src/panel.ts             # loads and validates panel.json
client/simconnections.js # what runs in the browser
panels/parking_brake_example/  # default demo (parking brake)
panels/ext-light/        # A320neo EXT LT (screenshot at top)
```

## SimConnect stack

Under the hood this uses [node-simconnect](https://github.com/EvenAR/node-simconnect) over TCP—no extra wrapper required. If you outgrow the hand-rolled `src/simconnect.ts`, something like [msfs-simconnect-api-wrapper](https://github.com/Pomax/msfs-simconnect-api-wrapper) could sit behind the same WebSocket API without touching your HTML.

---

If something doesn't connect, it's usually the SimConnect port/host or an L: name that doesn't match your aircraft.