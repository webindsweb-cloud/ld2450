# LD2450 Zone Editor card

Interactive Lovelace card for the two **53l3cu5** ESPHome LD2450 devices:

| Tab | HA device | Entity prefix |
| --- | --- | --- |
| Room | Room | `hpsz_room` |
| Webinds | Webinds | `webinds_room` |

## Features

- Top-down **mm grid**, sensor at origin, FOV cone
- Optional **floor-plan** image overlay (`floorplan: /local/...`)
- Live dots from `sensor.<prefix>_target{1,2,3}_x/y`
- Draggable / resizable rectangles for **Zone1–6** and **Zout1–3**
- **Angle** slider → `number.<prefix>_angle`
- Writes with `number.set_value` on pointer release / slider change
- Zone polygons match firmware math in `zone.h` (x/y anchor + width/height + angle)

## Install on Home Assistant

Already done on your instance (by the agent):

- Lovelace **resource** registered: `/local/ld2450-zone-editor-card.js` (JavaScript Module)
- Overview view **Zone Editor** (`path: zone-editor`) with the card configured for `hpsz_room` + `webinds_room`

You only need to place the JS file once:

### 1. Copy the card into HA

Create `/config/www/` if missing, then copy this repo file:

```text
lovelace/ld2450-zone-editor-card.js  →  /config/www/ld2450-zone-editor-card.js
```

Easiest path: open **File Editor** (or Studio Code / Samba), create `www/ld2450-zone-editor-card.js`, paste the full contents of the repo file, save.

HA serves it as `/local/ld2450-zone-editor-card.js`.

### 2. Hard-refresh

In the browser on HA: Ctrl/Cmd+Shift+R, then open **Overview → Zone Editor**.

### 3. (Only if the view is missing)

Add a Manual card:

```yaml
type: custom:ld2450-zone-editor-card
title: Zone Editor
devices:
  - id: room
    label: Room
    prefix: hpsz_room
  - id: webinds
    label: Webinds
    prefix: webinds_room
```

### Optional floor plan

Put an image in `/config/www/floorplan.png` and set:

```yaml
floorplan: /local/floorplan.png
floorplan_opacity: 0.35
```

Per-device floor plans are also supported via `devices[].floorplan`.

## Usage

1. Open the **Room** or **Webinds** tab.
2. Click a zone chip (or a rectangle) to select it.
3. Drag the body to move; drag corner handles to resize.
4. Use the angle slider if the sensor is mounted off-axis.
5. On release, values are pushed to the matching `number.*` entities.

Empty zones (`x=y=width=height=0`) are hidden until you set numbers manually once (Developer Tools) or extend the card to “create default size” — start from Room’s existing Zone1/2 as reference.
