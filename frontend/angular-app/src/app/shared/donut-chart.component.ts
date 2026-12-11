import { Component, Input, AfterViewInit, signal } from '@angular/core';

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

interface Arc {
  slice: DonutSlice;
  length: number;
  offset: number;
  percent: number;
}

/** A donut chart with a hover-able legend. Pure SVG, no chart library. */
@Component({
  selector: 'app-donut-chart',
  standalone: true,
  template: `
    <div class="donut-wrap">
      <div class="donut" [style.width.px]="size" [style.height.px]="size">
        <svg viewBox="0 0 100 100" role="img" [attr.aria-label]="title">
          <circle class="donut-track" cx="50" cy="50" r="38" />
          @for (arc of arcs(); track arc.slice.label; let i = $index) {
            <circle
              class="donut-arc"
              [class.dim]="hover() !== null && hover() !== i"
              cx="50"
              cy="50"
              r="38"
              [attr.stroke]="arc.slice.color"
              [attr.stroke-dasharray]="ready() ? arc.length + ' ' + (circumference - arc.length) : '0 ' + circumference"
              [attr.stroke-dashoffset]="-arc.offset"
              transform="rotate(-90 50 50)"
              (mouseenter)="hover.set(i)"
              (mouseleave)="hover.set(null)"
            />
          }
        </svg>
        <div class="donut-center">
          @if (hoverArc(); as h) {
            <strong>{{ h.percent }}%</strong>
            <span>{{ h.slice.label }}</span>
          } @else {
            <strong>{{ centerValue }}</strong>
            <span>{{ centerLabel }}</span>
          }
        </div>
      </div>
      <ul class="legend">
        @for (arc of arcs(); track arc.slice.label; let i = $index) {
          <li (mouseenter)="hover.set(i)" (mouseleave)="hover.set(null)" [class.active]="hover() === i">
            <span class="dot" [style.background]="arc.slice.color"></span>
            <span class="legend-label">{{ arc.slice.label }}</span>
            <span class="legend-value">{{ formatValue(arc.slice.value) }}</span>
          </li>
        }
      </ul>
    </div>
  `,
})
export class DonutChartComponent implements AfterViewInit {
  @Input() title = 'Chart';
  @Input() centerValue = '';
  @Input() centerLabel = '';
  @Input() size = 180;
  @Input() currency = true;

  protected readonly circumference = 2 * Math.PI * 38;
  protected readonly arcs = signal<Arc[]>([]);
  protected readonly hover = signal<number | null>(null);
  protected readonly ready = signal(false);

  @Input() set slices(value: DonutSlice[] | null | undefined) {
    const list = (value ?? []).filter((s) => s.value > 0);
    const total = list.reduce((sum, s) => sum + s.value, 0);
    let offset = 0;
    this.arcs.set(
      list.map((slice) => {
        const fraction = total > 0 ? slice.value / total : 0;
        const length = fraction * this.circumference;
        const arc: Arc = { slice, length, offset, percent: Math.round(fraction * 100) };
        offset += length;
        return arc;
      }),
    );
  }

  ngAfterViewInit(): void {
    // Start empty, then grow to the real size so the arcs animate in.
    setTimeout(() => this.ready.set(true), 30);
  }

  protected hoverArc(): Arc | null {
    const i = this.hover();
    return i === null ? null : (this.arcs()[i] ?? null);
  }

  protected formatValue(v: number): string {
    const text = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(v);
    return this.currency ? `₹${text}` : text;
  }
}
