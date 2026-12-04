/**
 * LD2450 Zone Editor Card
 * Interactive top-down mm map for 53l3cu5 Human_Presence_Sensor_by_Zone devices.
 *
 * Wires Zone1–6 / Zout1–3 rectangles + angle to existing number.* entities via
 * number.set_value. Live targets from sensor.*_target{n}_x/y.
 *
 * Zone corner math mirrors zone.h from https://github.com/53l3cu5/ESP32_LD2450
 */
(() => {
  const CARD_TYPE = "ld2450-zone-editor-card";
  const ZONE_COLORS = [
    "#22c55e", "#3b82f6", "#a855f7", "#f59e0b", "#14b8a6", "#e11d48",
  ];
  const ZOUT_COLOR = "#94a3b8";
  const HANDLE = 7;

  const DEFAULTS = {
    title: "Zone Editor",
    grid: { x_min: -4000, x_max: 4000, y_min: 0, y_max: 8000 },
    fov_deg: 120,
    fov_range: 6000,
    floorplan: null,
    floorplan_opacity: 0.35,
    devices: [
      { id: "room", label: "Room", prefix: "hpsz_room" },
      { id: "webinds", label: "Webinds", prefix: "webinds_room" },
    ],
  };

  function toRad(deg) {
    return (deg * Math.PI) / 180;
  }

  /** Zone corners in LD2450 mm space (same as firmware zone.h). */
  function zoneCorners(z, angleDeg) {
    const a = toRad(Number(angleDeg) || 0);
    const x = Number(z.x) || 0;
    const y = Number(z.y) || 0;
    const w = Number(z.width) || 0;
    const h = Number(z.height) || 0;
    const p1 = { x, y };
    const p2 = {
      x: x - w * Math.cos(a),
      y: y + w * Math.sin(a),
    };
    const p3 = {
      x: x - w * Math.cos(a) + h * Math.cos(a - Math.PI / 2),
      y: y + w * Math.sin(a) + h * Math.sin(a + Math.PI / 2),
    };
    const p4 = {
      x: x + h * Math.cos(a - Math.PI / 2),
      y: y + h * Math.sin(a + Math.PI / 2),
    };
    return [p1, p2, p3, p4];
  }

  function pointInPoly(pt, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x;
      const yi = poly[i].y;
      const xj = poly[j].x;
      const yj = poly[j].y;
      const intersect =
        yi > pt.y !== yj > pt.y &&
        pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function num(hass, entityId, fallback = 0) {
    const st = hass?.states?.[entityId];
    if (!st) return fallback;
    const v = parseFloat(st.state);
    return Number.isFinite(v) ? v : fallback;
  }

  function isOn(hass, entityId) {
    return hass?.states?.[entityId]?.state === "on";
  }

  class Ld2450ZoneEditorCard extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
      this._config = null;
      this._hass = null;
      this._tab = 0;
      this._selected = null; // {kind:'zone'|'zout', index:0..}
      this._drag = null;
      this._raf = null;
      this._dirty = new Set();
      this._local = {}; // optimistic overrides while dragging: entity_id -> value
    }

    static getStubConfig() {
      return { ...DEFAULTS };
    }

    setConfig(config) {
      this._config = {
        ...DEFAULTS,
        ...config,
        grid: { ...DEFAULTS.grid, ...(config.grid || {}) },
        devices: config.devices?.length ? config.devices : DEFAULTS.devices,
      };
      this._tab = 0;
      this._renderShell();
    }

    set hass(hass) {
      this._hass = hass;
      if (!this._drag) this._scheduleDraw();
      this._updateChrome();
    }

    getCardSize() {
      return 12;
    }

    _device() {
      return this._config.devices[this._tab] || this._config.devices[0];
    }

    _eid(suffix) {
      return `${suffix.split(".")[0]}.${this._device().prefix}_${suffix.split(".").slice(1).join(".") || suffix}`;
    }

    // Build entity id from logical name: zone1_x -> number.{prefix}_zone1_x
    _ent(kind, name) {
      return `${kind}.${this._device().prefix}_${name}`;
    }

    _val(kind, name) {
      const id = this._ent(kind, name);
      if (this._local.hasOwnProperty(id)) return this._local[id];
      return num(this._hass, id, 0);
    }

    _setLocal(kind, name, value) {
      const id = this._ent(kind, name);
      this._local[id] = value;
      this._dirty.add(id);
    }

    async _flushDirty() {
      if (!this._hass || !this._dirty.size) return;
      const ops = [...this._dirty].map((entity_id) => {
        const value = this._local[entity_id];
        return this._hass.callService("number", "set_value", {
          entity_id,
          value,
        });
      });
      this._dirty.clear();
      try {
        await Promise.all(ops);
      } catch (err) {
        console.error("ld2450-zone-editor flush failed", err);
      }
      // keep local until hass state catches up
      setTimeout(() => {
        for (const id of Object.keys(this._local)) {
          if (!this._dirty.has(id)) {
            const live = num(this._hass, id, NaN);
            if (Number.isFinite(live) && Math.abs(live - this._local[id]) < 0.51) {
              delete this._local[id];
            }
          }
        }
        this._scheduleDraw();
      }, 800);
    }

    _renderShell() {
      const cfg = this._config;
      this.shadowRoot.innerHTML = `
        <style>
          :host { display: block; }
          .card {
            background: var(--ha-card-background, var(--card-background-color, #1c1c1c));
            border-radius: var(--ha-card-border-radius, 12px);
            border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, transparent);
            overflow: hidden;
            color: var(--primary-text-color, #eee);
            font-family: var(--ha-font-family-body, Roboto, system-ui, sans-serif);
          }
          .header {
            display: flex; flex-wrap: wrap; gap: 8px; align-items: center;
            justify-content: space-between; padding: 12px 14px 8px;
          }
          .title { font-size: 1.05rem; font-weight: 600; }
          .tabs { display: flex; gap: 6px; }
          .tabs button, .toolbar button, .toolbar label.btn {
            appearance: none; border: 1px solid var(--divider-color, #444);
            background: var(--secondary-background-color, #2a2a2a);
            color: inherit; border-radius: 8px; padding: 6px 10px; cursor: pointer;
            font: inherit; font-size: 0.85rem;
          }
          .tabs button.active {
            background: var(--primary-color, #03a9f4); color: #fff; border-color: transparent;
          }
          .toolbar {
            display: flex; flex-wrap: wrap; gap: 10px; align-items: center;
            padding: 0 14px 10px; font-size: 0.85rem;
          }
          .toolbar .grow { flex: 1; min-width: 140px; }
          .toolbar input[type="range"] { width: 100%; }
          .map-wrap {
            position: relative; margin: 0 10px 10px;
            border-radius: 10px; overflow: hidden;
            background: #0b1220;
            touch-action: none;
          }
          canvas { display: block; width: 100%; height: auto; cursor: crosshair; }
          .legend {
            display: flex; flex-wrap: wrap; gap: 8px; padding: 0 14px 12px;
            font-size: 0.75rem; opacity: 0.9;
          }
          .swatch {
            display: inline-flex; align-items: center; gap: 4px;
            padding: 2px 6px; border-radius: 999px;
            background: color-mix(in srgb, var(--c) 20%, transparent);
            border: 1px solid color-mix(in srgb, var(--c) 55%, transparent);
            cursor: pointer;
          }
          .swatch.active { outline: 2px solid var(--c); }
          .swatch i {
            width: 8px; height: 8px; border-radius: 2px; background: var(--c);
          }
          .hint { padding: 0 14px 12px; font-size: 0.75rem; opacity: 0.65; }
          .missing { color: var(--error-color, #ef4444); padding: 12px 14px; }
        </style>
        <div class="card">
          <div class="header">
            <div class="title"></div>
            <div class="tabs"></div>
          </div>
          <div class="toolbar">
            <label>Angle <span class="angle-val">0</span>°</label>
            <div class="grow"><input type="range" class="angle" min="0" max="90" step="1" value="0" /></div>
            <button type="button" class="lock" title="Lock editing">🔓 Edit</button>
            <button type="button" class="init-zone" title="Create a 2×2 m zone at the selected chip">Init 2×2m</button>
            <button type="button" class="clear-sel" title="Deselect">Deselect</button>
          </div>
          <div class="map-wrap"><canvas></canvas></div>
          <div class="legend"></div>
          <div class="hint">Drag a zone to move. Drag corner handles to resize. Changes write to number.* via number.set_value on release. Optional floorplan: set <code>floorplan</code> to a /local/… image URL.</div>
          <div class="missing" hidden></div>
        </div>
      `;

      this._els = {
        title: this.shadowRoot.querySelector(".title"),
        tabs: this.shadowRoot.querySelector(".tabs"),
        legend: this.shadowRoot.querySelector(".legend"),
        canvas: this.shadowRoot.querySelector("canvas"),
        angle: this.shadowRoot.querySelector(".angle"),
        angleVal: this.shadowRoot.querySelector(".angle-val"),
        lock: this.shadowRoot.querySelector(".lock"),
        initZone: this.shadowRoot.querySelector(".init-zone"),
        clear: this.shadowRoot.querySelector(".clear-sel"),
        missing: this.shadowRoot.querySelector(".missing"),
        wrap: this.shadowRoot.querySelector(".map-wrap"),
      };
      this._locked = false;
      this._floorImg = null;

      this._els.title.textContent = cfg.title || DEFAULTS.title;
      this._els.tabs.innerHTML = cfg.devices
        .map(
          (d, i) =>
            `<button type="button" data-tab="${i}" class="${i === this._tab ? "active" : ""}">${d.label || d.prefix}</button>`
        )
        .join("");

      this._els.tabs.onclick = (ev) => {
        const btn = ev.target.closest("button[data-tab]");
        if (!btn) return;
        this._tab = Number(btn.dataset.tab);
        this._selected = null;
        this._local = {};
        this._dirty.clear();
        [...this._els.tabs.querySelectorAll("button")].forEach((b, i) =>
          b.classList.toggle("active", i === this._tab)
        );
        this._loadFloorplan();
        this._updateChrome();
        this._scheduleDraw();
      };

      this._els.angle.oninput = () => {
        if (this._locked) return;
        const v = Number(this._els.angle.value);
        this._els.angleVal.textContent = String(v);
        this._setLocal("number", "angle", v);
        this._scheduleDraw();
      };
      this._els.angle.onchange = () => this._flushDirty();

      this._els.lock.onclick = () => {
        this._locked = !this._locked;
        this._els.lock.textContent = this._locked ? "🔒 Locked" : "🔓 Edit";
      };
      this._els.initZone.onclick = async () => {
        if (this._locked) return;
        if (!this._selected) {
          this._selected = { kind: "zone", index: 1 };
        }
        const base =
          this._selected.kind === "zone"
            ? `zone${this._selected.index}`
            : `zout${this._selected.index}`;
        // Default: 2m × 2m box with anchor at (1000, 1000) → covers roughly x -1000..1000, y 1000..3000 at 0°.
        this._setLocal("number", `${base}_x`, 1000);
        this._setLocal("number", `${base}_y`, 1000);
        this._setLocal("number", `${base}_width`, 2000);
        this._setLocal("number", `${base}_height`, 2000);
        this._updateChrome();
        this._scheduleDraw();
        await this._flushDirty();
      };
      this._els.clear.onclick = () => {
        this._selected = null;
        this._scheduleDraw();
        this._updateChrome();
      };

      const c = this._els.canvas;
      c.addEventListener("pointerdown", (e) => this._onPointerDown(e));
      c.addEventListener("pointermove", (e) => this._onPointerMove(e));
      c.addEventListener("pointerup", (e) => this._onPointerUp(e));
      c.addEventListener("pointercancel", (e) => this._onPointerUp(e));

      this._loadFloorplan();
      this._buildLegend();
      this._scheduleDraw();
    }

    _loadFloorplan() {
      const url =
        this._device().floorplan ||
        this._config.floorplan ||
        null;
      this._floorImg = null;
      if (!url) return;
      const img = new Image();
      img.onload = () => {
        this._floorImg = img;
        this._scheduleDraw();
      };
      img.src = url;
    }

    _buildLegend() {
      const parts = [];
      for (let i = 1; i <= 6; i++) {
        const c = ZONE_COLORS[(i - 1) % ZONE_COLORS.length];
        parts.push(
          `<span class="swatch" data-kind="zone" data-index="${i}" style="--c:${c}"><i></i>Zone${i}</span>`
        );
      }
      for (let i = 1; i <= 3; i++) {
        parts.push(
          `<span class="swatch" data-kind="zout" data-index="${i}" style="--c:${ZOUT_COLOR}"><i></i>Zout${i}</span>`
        );
      }
      this._els.legend.innerHTML = parts.join("");
      this._els.legend.onclick = (ev) => {
        const el = ev.target.closest(".swatch");
        if (!el) return;
        this._selected = {
          kind: el.dataset.kind,
          index: Number(el.dataset.index),
        };
        this._updateChrome();
        this._scheduleDraw();
      };
    }

    _updateChrome() {
      if (!this._els || !this._hass) return;
      const angle = this._val("number", "angle");
      this._els.angle.value = String(angle);
      this._els.angleVal.textContent = String(angle);

      [...this._els.legend.querySelectorAll(".swatch")].forEach((el) => {
        const active =
          this._selected &&
          el.dataset.kind === this._selected.kind &&
          Number(el.dataset.index) === this._selected.index;
        el.classList.toggle("active", !!active);
      });

      const prefix = this._device().prefix;
      const probe = this._hass.states[`sensor.${prefix}_target1_x`];
      this._els.missing.hidden = !!probe;
      this._els.missing.textContent = probe
        ? ""
        : `Entities for prefix "${prefix}" not found in this Home Assistant.`;
    }

    _scheduleDraw() {
      if (this._raf) cancelAnimationFrame(this._raf);
      this._raf = requestAnimationFrame(() => this._draw());
    }

    _metrics() {
      const canvas = this._els.canvas;
      const wrap = this._els.wrap;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(320, wrap.clientWidth || this.clientWidth || 640);
      const cssH = Math.round(cssW * 0.72);
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
        canvas.style.width = `${cssW}px`;
        canvas.style.height = `${cssH}px`;
      }
      const g = this._config.grid;
      const pad = 28 * dpr;
      const plotW = canvas.width - pad * 2;
      const plotH = canvas.height - pad * 2;
      // Map: +X right, +Y up (away from sensor). Sensor at bottom-center of Y=0.
      const xScale = plotW / (g.x_max - g.x_min);
      const yScale = plotH / (g.y_max - g.y_min);
      return { canvas, dpr, pad, g, xScale, yScale, plotW, plotH };
    }

    _mmToPx(mm, m) {
      const x = m.pad + (mm.x - m.g.x_min) * m.xScale;
      const y = m.pad + (m.g.y_max - mm.y) * m.yScale;
      return { x, y };
    }

    _pxToMm(px, m) {
      const x = m.g.x_min + (px.x - m.pad) / m.xScale;
      const y = m.g.y_max - (px.y - m.pad) / m.yScale;
      return { x, y };
    }

    _readZone(kind, index) {
      const base = kind === "zone" ? `zone${index}` : `zout${index}`;
      return {
        kind,
        index,
        x: this._val("number", `${base}_x`),
        y: this._val("number", `${base}_y`),
        width: this._val("number", `${base}_width`),
        height: this._val("number", `${base}_height`),
        presence:
          kind === "zone"
            ? isOn(this._hass, this._ent("binary_sensor", `${base}_presence`))
            : isOn(this._hass, this._ent("binary_sensor", `${base}_presence`)),
      };
    }

    _allZones() {
      const list = [];
      for (let i = 1; i <= 6; i++) list.push(this._readZone("zone", i));
      for (let i = 1; i <= 3; i++) list.push(this._readZone("zout", i));
      return list;
    }

    _draw() {
      if (!this._els?.canvas) return;
      const m = this._metrics();
      const ctx = m.canvas.getContext("2d");
      const W = m.canvas.width;
      const H = m.canvas.height;
      ctx.clearRect(0, 0, W, H);

      // background
      ctx.fillStyle = "#0b1220";
      ctx.fillRect(0, 0, W, H);

      if (this._floorImg) {
        ctx.save();
        ctx.globalAlpha = this._config.floorplan_opacity ?? 0.35;
        ctx.drawImage(this._floorImg, m.pad, m.pad, m.plotW, m.plotH);
        ctx.restore();
      }

      // grid
      ctx.strokeStyle = "rgba(148,163,184,0.18)";
      ctx.lineWidth = 1;
      const step = 1000;
      for (let x = Math.ceil(m.g.x_min / step) * step; x <= m.g.x_max; x += step) {
        const a = this._mmToPx({ x, y: m.g.y_min }, m);
        const b = this._mmToPx({ x, y: m.g.y_max }, m);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      for (let y = Math.ceil(m.g.y_min / step) * step; y <= m.g.y_max; y += step) {
        const a = this._mmToPx({ x: m.g.x_min, y }, m);
        const b = this._mmToPx({ x: m.g.x_max, y }, m);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // FOV cone
      const fov = Number(this._config.fov_deg) || 120;
      const range = Number(this._config.fov_range) || 6000;
      const half = fov / 2;
      const origin = this._mmToPx({ x: 0, y: 0 }, m);
      const left = this._mmToPx(
        { x: range * Math.sin(toRad(-half)), y: range * Math.cos(toRad(-half)) },
        m
      );
      const right = this._mmToPx(
        { x: range * Math.sin(toRad(half)), y: range * Math.cos(toRad(half)) },
        m
      );
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(left.x, left.y);
      // arc approximation
      for (let ang = -half; ang <= half; ang += 3) {
        const p = this._mmToPx(
          { x: range * Math.sin(toRad(ang)), y: range * Math.cos(toRad(ang)) },
          m
        );
        ctx.lineTo(p.x, p.y);
      }
      ctx.lineTo(right.x, right.y);
      ctx.closePath();
      ctx.fillStyle = "rgba(56,189,248,0.08)";
      ctx.fill();
      ctx.strokeStyle = "rgba(56,189,248,0.35)";
      ctx.stroke();

      // sensor
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, 6 * m.dpr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(226,232,240,0.8)";
      ctx.font = `${11 * m.dpr}px sans-serif`;
      ctx.fillText("sensor", origin.x + 8 * m.dpr, origin.y - 8 * m.dpr);

      const angle = this._val("number", "angle");
      const zones = this._allZones();

      for (const z of zones) {
        if (!z.width && !z.height && !z.x && !z.y) continue;
        const corners = zoneCorners(z, angle).map((p) => this._mmToPx(p, m));
        const color =
          z.kind === "zout"
            ? ZOUT_COLOR
            : ZONE_COLORS[(z.index - 1) % ZONE_COLORS.length];
        const selected =
          this._selected &&
          this._selected.kind === z.kind &&
          this._selected.index === z.index;

        ctx.beginPath();
        corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.closePath();
        ctx.fillStyle = z.presence
          ? color + "66"
          : color + "22";
        ctx.strokeStyle = selected ? "#fff" : color;
        ctx.lineWidth = (selected ? 2.5 : 1.5) * m.dpr;
        ctx.fill();
        ctx.stroke();

        const label = this._mmToPx({ x: z.x, y: z.y }, m);
        ctx.fillStyle = "#e2e8f0";
        ctx.font = `${10 * m.dpr}px sans-serif`;
        ctx.fillText(
          `${z.kind === "zout" ? "Zout" : "Z"}${z.index}`,
          label.x + 4 * m.dpr,
          label.y - 4 * m.dpr
        );

        if (selected && !this._locked) {
          // resize handles at p1 (anchor) and p3 (opposite)
          const handles = [corners[0], corners[2]];
          for (const h of handles) {
            ctx.fillStyle = "#fff";
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.5 * m.dpr;
            ctx.beginPath();
            ctx.rect(
              h.x - HANDLE * m.dpr,
              h.y - HANDLE * m.dpr,
              HANDLE * 2 * m.dpr,
              HANDLE * 2 * m.dpr
            );
            ctx.fill();
            ctx.stroke();
          }
        }
      }

      // live targets
      for (let t = 1; t <= 3; t++) {
        const tx = this._val("sensor", `target${t}_x`);
        const ty = this._val("sensor", `target${t}_y`);
        // treat 0,0 as idle empty for this firmware when no presence count
        const counts = this._val("sensor", "all_target_counts");
        if (counts <= 0 && tx === 0 && ty === 0) continue;
        if (!Number.isFinite(tx) || !Number.isFinite(ty)) continue;
        // skip obviously empty
        if (tx === 0 && ty === 0 && counts === 0) continue;
        const p = this._mmToPx({ x: tx, y: ty }, m);
        ctx.beginPath();
        ctx.fillStyle = "#f97316";
        ctx.arc(p.x, p.y, 6 * m.dpr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = `bold ${10 * m.dpr}px sans-serif`;
        ctx.fillText(`T${t}`, p.x + 8 * m.dpr, p.y + 3 * m.dpr);
      }

      // axes labels
      ctx.fillStyle = "rgba(148,163,184,0.8)";
      ctx.font = `${10 * m.dpr}px sans-serif`;
      const zero = this._mmToPx({ x: 0, y: 0 }, m);
      ctx.fillText("0", zero.x - 10 * m.dpr, zero.y + 14 * m.dpr);
      const far = this._mmToPx({ x: 0, y: m.g.y_max }, m);
      ctx.fillText(`${m.g.y_max} mm`, far.x + 6 * m.dpr, far.y + 12 * m.dpr);
    }

    _eventPos(ev) {
      const rect = this._els.canvas.getBoundingClientRect();
      const m = this._metrics();
      const x = ((ev.clientX - rect.left) / rect.width) * m.canvas.width;
      const y = ((ev.clientY - rect.top) / rect.height) * m.canvas.height;
      return { x, y };
    }

    _hitTest(mm) {
      const angle = this._val("number", "angle");
      // top-most first: zout then high zone numbers
      const zones = this._allZones().slice().reverse();
      for (const z of zones) {
        if (!z.width && !z.height) continue;
        const poly = zoneCorners(z, angle);
        if (pointInPoly(mm, poly)) return z;
      }
      return null;
    }

    _hitHandle(px, m) {
      if (!this._selected || this._locked) return null;
      const z = this._readZone(this._selected.kind, this._selected.index);
      const angle = this._val("number", "angle");
      const corners = zoneCorners(z, angle).map((p) => this._mmToPx(p, m));
      const hs = HANDLE * m.dpr * 1.4;
      if (
        Math.abs(px.x - corners[0].x) <= hs &&
        Math.abs(px.y - corners[0].y) <= hs
      ) {
        return "p1";
      }
      if (
        Math.abs(px.x - corners[2].x) <= hs &&
        Math.abs(px.y - corners[2].y) <= hs
      ) {
        return "p3";
      }
      return null;
    }

    _onPointerDown(ev) {
      if (!this._hass || this._locked) return;
      const m = this._metrics();
      const px = this._eventPos(ev);
      const mm = this._pxToMm(px, m);
      this._els.canvas.setPointerCapture(ev.pointerId);

      const handle = this._hitHandle(px, m);
      if (handle) {
        const z = this._readZone(this._selected.kind, this._selected.index);
        this._drag = {
          mode: "resize",
          handle,
          kind: z.kind,
          index: z.index,
          startMm: mm,
          orig: { ...z },
        };
        return;
      }

      const hit = this._hitTest(mm);
      if (hit) {
        this._selected = { kind: hit.kind, index: hit.index };
        this._drag = {
          mode: "move",
          kind: hit.kind,
          index: hit.index,
          startMm: mm,
          orig: { x: hit.x, y: hit.y, width: hit.width, height: hit.height },
        };
        this._updateChrome();
        this._scheduleDraw();
        return;
      }

      // empty click deselects
      this._selected = null;
      this._updateChrome();
      this._scheduleDraw();
    }

    _onPointerMove(ev) {
      if (!this._drag) return;
      const m = this._metrics();
      const mm = this._pxToMm(this._eventPos(ev), m);
      const dx = mm.x - this._drag.startMm.x;
      const dy = mm.y - this._drag.startMm.y;
      const base =
        this._drag.kind === "zone"
          ? `zone${this._drag.index}`
          : `zout${this._drag.index}`;

      if (this._drag.mode === "move") {
        this._setLocal("number", `${base}_x`, Math.round(this._drag.orig.x + dx));
        this._setLocal("number", `${base}_y`, Math.round(this._drag.orig.y + dy));
      } else if (this._drag.mode === "resize") {
        // Resize in axis-aligned local space using angle=0 approximation of
        // opposite corner; works exactly at 0° and reasonably with small angles.
        const o = this._drag.orig;
        if (this._drag.handle === "p3") {
          // p3 ~ (x - width, y + height) at 0°
          const newWidth = Math.max(0, Math.round(o.width - dx));
          const newHeight = Math.max(0, Math.round(o.height + dy));
          this._setLocal("number", `${base}_width`, newWidth);
          this._setLocal("number", `${base}_height`, newHeight);
        } else if (this._drag.handle === "p1") {
          // move anchor and compensate size so opposite corner stays put (0°)
          const newX = Math.round(o.x + dx);
          const newY = Math.round(o.y + dy);
          const newWidth = Math.max(0, Math.round(o.width + dx));
          const newHeight = Math.max(0, Math.round(o.height - dy));
          this._setLocal("number", `${base}_x`, newX);
          this._setLocal("number", `${base}_y`, newY);
          this._setLocal("number", `${base}_width`, newWidth);
          this._setLocal("number", `${base}_height`, newHeight);
        }
      }
      this._scheduleDraw();
    }

    async _onPointerUp(ev) {
      if (!this._drag) return;
      this._drag = null;
      try {
        this._els.canvas.releasePointerCapture(ev.pointerId);
      } catch (_) {}
      await this._flushDirty();
      this._scheduleDraw();
    }
  }

  if (!customElements.get(CARD_TYPE)) {
    customElements.define(CARD_TYPE, Ld2450ZoneEditorCard);
  }

  window.customCards = window.customCards || [];
  window.customCards.push({
    type: CARD_TYPE,
    name: "LD2450 Zone Editor",
    description:
      "Interactive mm zone map for Room (hpsz_room) and Webinds (webinds_room) ESPHome LD2450 devices.",
    preview: true,
  });
})();
