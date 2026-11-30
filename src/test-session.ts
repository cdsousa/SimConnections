import { EventEmitter } from 'node:events';
import {
  type PanelManifest,
  type PanelWidget,
} from './panel.js';
import type { SimStatus, WidgetValues } from './simconnect.js';

function defaultWidgetValue(widget: PanelWidget): boolean | number {
  if (widget.type === 'lvar-enum') {
    const off = widget.states.find((s) => /^off$/i.test(s.label.trim()));
    if (off) return off.value;
    return widget.states[widget.states.length - 1]!.value;
  }
  return false;
}

/** In-memory widget state for UI testing without SimConnect. */
export class PanelTestSession extends EventEmitter {
  private readonly widgetsById = new Map<string, PanelWidget>();
  private lastValues: WidgetValues = {};

  constructor(manifest: PanelManifest) {
    super();
    for (const widget of manifest.widgets) {
      this.widgetsById.set(widget.id, widget);
    }
  }

  start(): void {
    for (const widget of this.widgetsById.values()) {
      this.lastValues[widget.id] = defaultWidgetValue(widget);
    }
    const status: SimStatus = { connected: true, testMode: true };
    this.emit('status', status);
    this.emit('values', { ...this.lastValues });
  }

  stop(): void {
    this.removeAllListeners();
  }

  getValues(): WidgetValues {
    return { ...this.lastValues };
  }

  setWidget(widgetId: string, value: boolean | number): void {
    const widget = this.widgetsById.get(widgetId);
    if (!widget) return;

    if (widget.type === 'lvar-enum') {
      if (typeof value !== 'number' || !Number.isFinite(value)) return;
      const ok = widget.states.some((s) => Math.abs(s.value - value) < 0.001);
      if (!ok) return;
      this.lastValues[widgetId] = value;
    } else if (widget.type === 'lvar-bool' || widget.type === 'bool') {
      if (typeof value !== 'boolean') return;
      this.lastValues[widgetId] = value;
    }

    this.emit('values', { ...this.lastValues });
  }
}