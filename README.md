**English** | [Italiano](#italiano)

<a id="english"></a>

# LD2450 Zone Editor Card

![LD2450 Zone Editor card](docs/screenshot.png)

Custom Lovelace card for **HLK-LD2450** mmWave presence sensors (e.g. **53l3cu5** / ESPHome *Human Presence Sensor by Zone* on ESP32). It shows a top-down **millimetre** map: grid, sensor at the origin, field-of-view cone, live targets, and draggable zones for detection and exclusion. Zone geometry matches the ESP32_LD2450 firmware (`zone.h`): anchor x/y, width, height, and mounting angle.

## What the card does

- **Grid and FOV**: draws the configurable `grid` area and a cone (`fov_deg`, `fov_range`) for radar coverage.
- **Live targets**: up to three orange dots from `sensor` X/Y entities; uses `all_target_counts` to hide empty positions.
- **Zones 1–6 and Zout 1–3**: drag and resize rectangles for presence zones and exclusion zones; highlights when the matching `binary_sensor` presence entity is `on`.
- **Angle**: slider 0–90° bound to `number.<prefix>_angle`; rotates the drawing and zone polygons.
- **Writes to Home Assistant**: on pointer release or angle change, calls `number.set_value` on the related `number.*` entities (position, size, angle). Multiple radars via **tabs** (`devices` with different `prefix` values).
- **Floor plan (optional)**: background image from `/local/...` (`floorplan`, `floorplan_opacity`, or per-device `devices[].floorplan`).

## Lovelace installation

1. **Copy the JavaScript file**  
   Copy `lovelace/ld2450-zone-editor-card.js` to  
   `/config/www/ld2450-zone-editor-card.js`  
   (create `www` if needed). Home Assistant serves it as  
   `/local/ld2450-zone-editor-card.js`.

2. **Add the resource**  
   *Settings → Dashboards → Resources* (Lovelace resources): add  
   - URL: `/local/ld2450-zone-editor-card.js`  
   - Resource type: **JavaScript Module**

3. **Refresh the browser**  
   Hard refresh the dashboard (Ctrl/Cmd+Shift+R) after adding the resource.

4. **Required entities**  
   For each device set a `prefix` (e.g. `ld2450_room`). The card expects:

   | Domain | Entity pattern (example with `prefix: ld2450_room`) |
   |--------|-----------------------------------------------------|
   | `sensor` | `sensor.ld2450_room_target1_x`, `…_target1_y`, `…_target2_x`, `…_target2_y`, `…_target3_x`, `…_target3_y`, `sensor.ld2450_room_all_target_counts` |
   | `number` | `number.ld2450_room_angle`; for *N* = 1…6: `…_zone{N}_x`, `…_zone{N}_y`, `…_zone{N}_width`, `…_zone{N}_height`; for *N* = 1…3: `…_zout{N}_x`, `…_zout{N}_y`, `…_zout{N}_width`, `…_zout{N}_height` |
   | `binary_sensor` | `binary_sensor.ld2450_room_zone{N}_presence` (N=1…6), `binary_sensor.ld2450_room_zout{N}_presence` (N=1…3) |

   Zones with all numeric values at zero are not drawn until you set dimensions (Developer Tools, or the card’s **Init 2×2m** button).

## Card configuration example

Add a **Manual card** or paste into a view (see also `lovelace/zone-editor-view.yaml`):

```yaml
type: custom:ld2450-zone-editor-card
title: LD2450 Zone Editor
fov_deg: 120
fov_range: 6000
# floorplan: /local/floorplan.png
# floorplan_opacity: 0.35
grid:
  x_min: -4000
  x_max: 4000
  y_min: 0
  y_max: 8000
devices:
  - id: room
    label: Room
    prefix: ld2450_room
  - id: hall
    label: Hall
    prefix: ld2450_hall
```

**Quick use**: select a Zone/Zout chip or click a rectangle; drag to move or use corner handles to resize; adjust angle if the sensor is not mounted straight.

## License

MIT — see [LICENSE](LICENSE).

---

[English](#english) | **Italiano**

<a id="italiano"></a>

# Card LD2450 Zone Editor

![Card LD2450 Zone Editor](docs/screenshot.png)

Card Lovelace personalizzata per sensori di presenza **HLK-LD2450** (es. **53l3cu5** / ESPHome *Human Presence Sensor by Zone* su ESP32). Mostra una mappa interattiva dall’alto in **millimetri**: griglia, sensore all’origine, cono di campo visivo (FOV), bersagli in tempo reale e rettangoli modificabili per zone di rilevamento ed esclusione. La geometria delle zone segue il firmware ESP32_LD2450 (`zone.h`): ancoraggio x/y, larghezza, altezza e angolo di montaggio.

## Cosa fa la card

- **Griglia e FOV**: disegna l’area `grid` e un cono (`fov_deg`, `fov_range`) per la copertura del radar.
- **Bersagli live**: fino a tre punti arancioni da entità `sensor` X/Y; usa `all_target_counts` per nascondere posizioni vuote.
- **Zone 1–6 e Zout 1–3**: rettangoli trascinabili e ridimensionabili; evidenziazione quando il `binary_sensor` di presenza corrispondente è `on`.
- **Angolo**: cursore 0–90° su `number.<prefisso>_angle`; ruota il disegno e i poligoni delle zone.
- **Scrittura su Home Assistant**: al rilascio o al cambio angolo chiama `number.set_value` sulle entità `number.*` (posizione, dimensioni, angolo). Più radar tramite **tab** (`devices` con `prefix` diversi).
- **Piano (opzionale)**: immagine di sfondo da `/local/...` (`floorplan`, `floorplan_opacity`, o `devices[].floorplan` per device).

## Installazione in Lovelace

1. **Copia il file JavaScript**  
   Copia `lovelace/ld2450-zone-editor-card.js` in  
   `/config/www/ld2450-zone-editor-card.js`  
   (crea `www` se manca). Home Assistant lo espone come  
   `/local/ld2450-zone-editor-card.js`.

2. **Registra la risorsa**  
   *Impostazioni → Dashboard → Risorse*: aggiungi  
   - URL: `/local/ld2450-zone-editor-card.js`  
   - Tipo: **JavaScript Module**

3. **Aggiorna il browser**  
   Hard refresh sulla dashboard (Ctrl/Cmd+Shift+R) dopo aver aggiunto la risorsa.

4. **Entità richieste**  
   Per ogni device imposta un `prefix` (es. `ld2450_stanza`). La card si aspetta:

   | Dominio | Pattern entità (esempio con `prefix: ld2450_stanza`) |
   |---------|--------------------------------------------------------|
   | `sensor` | `sensor.ld2450_stanza_target1_x`, `…_target1_y`, `…_target2_x`, `…_target2_y`, `…_target3_x`, `…_target3_y`, `sensor.ld2450_stanza_all_target_counts` |
   | `number` | `number.ld2450_stanza_angle`; per *N* = 1…6: `…_zone{N}_x`, `…_zone{N}_y`, `…_zone{N}_width`, `…_zone{N}_height`; per *N* = 1…3: `…_zout{N}_x`, `…_zout{N}_y`, `…_zout{N}_width`, `…_zout{N}_height` |
   | `binary_sensor` | `binary_sensor.ld2450_stanza_zone{N}_presence` (N=1…6), `binary_sensor.ld2450_stanza_zout{N}_presence` (N=1…3) |

   Zone con tutti i valori a zero non vengono disegnate finché non imposti le dimensioni (Strumenti per sviluppatori o pulsante **Init 2×2m** nella card).

## Esempio di configurazione

Aggiungi una **card manuale** o incolla in una vista (vedi anche `lovelace/zone-editor-view.yaml`):

```yaml
type: custom:ld2450-zone-editor-card
title: Editor zone LD2450
fov_deg: 120
fov_range: 6000
# floorplan: /local/piantina.png
# floorplan_opacity: 0.35
grid:
  x_min: -4000
  x_max: 4000
  y_min: 0
  y_max: 8000
devices:
  - id: stanza
    label: Stanza
    prefix: ld2450_stanza
  - id: ingresso
    label: Ingresso
    prefix: ld2450_ingresso
```

**Uso rapido**: seleziona un chip Zone/Zout o clicca un rettangolo; trascina per spostare o usa le maniglie; regola l’angolo se il sensore non è in asse.

## Licenza

MIT — vedi [LICENSE](LICENSE).