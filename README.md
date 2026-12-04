# Card LD2450 Zone Editor

Card Lovelace personalizzata per sensori di presenza basati sul radar **HLK-LD2450** (integrazioni in stile **53l3cu5** / ESPHome *Human Presence Sensor by Zone*). Offre una mappa interattiva dall’alto in **millimetri**: griglia, sensore all’origine, cono di campo visivo (FOV), bersagli in tempo reale e rettangoli modificabili per le zone di rilevamento e di esclusione. La geometria delle zone segue la stessa logica del firmware (`zone.h` del progetto ESP32_LD2450): ancoraggio x/y, larghezza, altezza e angolo.

## Cosa fa la card

- **Griglia e FOV**: visualizza l’area configurabile (`grid`) e un cono (`fov_deg`, `fov_range`) che rappresenta l’apertura e la portata del radar.
- **Bersagli live**: punti arancioni per fino a tre target, letti da entità `sensor` di posizione X/Y; tiene conto anche di `all_target_counts` per nascondere posizioni vuote.
- **Zone 1–6 e Zout 1–3**: rettangoli trascinabili e ridimensionabili (angoli di presa) per le zone di presenza e le zone di esclusione; evidenziazione quando `binary_sensor` di presenza è `on`.
- **Angolo**: cursore 0–90° collegato a `number.<prefisso>_angle`; aggiorna l’orientamento del disegno e delle zone.
- **Scrittura su Home Assistant**: al rilascio del puntatore o al cambio angolo chiama `number.set_value` sulle entità `number.*` corrispondenti (coordinate, dimensioni e angolo). Supporta più dispositivi tramite **tab** (`devices` con `prefix` distinti).
- **Piano (opzionale)**: immagine di sfondo da `/local/...` (`floorplan`, `floorplan_opacity`, anche per singolo device).

## Installazione in Lovelace

1. **Copia il file JavaScript**  
   Dal repository copia `lovelace/ld2450-zone-editor-card.js` in  
   `/config/www/ld2450-zone-editor-card.js`  
   (crea la cartella `www` se non esiste). Home Assistant lo espone come  
   `/local/ld2450-zone-editor-card.js`.

2. **Registra la risorsa**  
   *Impostazioni → Dashboard → Risorse* (o *Risorse Lovelace*): aggiungi  
   - URL: `/local/ld2450-zone-editor-card.js`  
   - Tipo: **JavaScript Module**

3. **Aggiorna il browser**  
   Dopo l’aggiunta, esegui un hard refresh (Ctrl/Cmd+Shift+R) sulla dashboard.

4. **Entità richieste**  
   Per ogni device imposti un `prefix` (es. `sensore_stanza`). La card si aspetta:

   | Tipo | Pattern entità (esempio con `prefix: sensore_stanza`) |
   |------|--------------------------------------------------------|
   | `sensor` | `sensor.sensore_stanza_target1_x`, `…_target1_y`, `…_target2_x`, `…_target2_y`, `…_target3_x`, `…_target3_y`, `sensor.sensore_stanza_all_target_counts` |
   | `number` | `number.sensore_stanza_angle`; per ogni *N* da 1 a 6: `…_zone{N}_x`, `…_zone{N}_y`, `…_zone{N}_width`, `…_zone{N}_height`; per ogni *N* da 1 a 3: `…_zout{N}_x`, `…_zout{N}_y`, `…_zout{N}_width`, `…_zout{N}_height` |
   | `binary_sensor` | `binary_sensor.sensore_stanza_zone{N}_presence` (N=1…6), `binary_sensor.sensore_stanza_zout{N}_presence` (N=1…3) |

   Zone con tutti i valori numerici a zero non vengono disegnate finché non imposti almeno una dimensione (anche da *Strumenti per sviluppatori* o con il pulsante *Init 2×2m* nella card).

## Esempio di configurazione

Aggiungi una **card manuale** (o incorpora il blocco in una vista, come in `lovelace/zone-editor-view.yaml`):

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
    prefix: sensore_stanza
  - id: ingresso
    label: Ingresso
    prefix: sensore_ingresso
    # floorplan: /local/piantina_ingresso.png
```

**Uso rapido**: seleziona un chip Zone/Zout o clicca un rettangolo, trascina per spostare o usa le maniglie per ridimensionare; regola l’angolo se il sensore non è montato in asse.
