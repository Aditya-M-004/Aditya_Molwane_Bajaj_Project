import { Component, Input, signal } from '@angular/core';

import { Installment } from '../core/models';

/** Remaining balance after every installment. Hover to inspect a month. Pure SVG. */
@Component({
  selector: 'app-balance-chart',
  standalone: true,
  template: `
    <div class="chart-box">
      <svg
        class="balance-svg"
        viewBox="0 0 600 220"
        role="img"
        aria-label="Remaining loan balance over time"
        (mousemove)="onMove($event)"
        (mouseleave)="hoverIndex.set(null)"
      >
        <defs>
          <linearGradient id="balanceFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#6366f1" stop-opacity="0.35" />
            <stop offset="100%" stop-color="#6366f1" stop-opacity="0" />
          </linearGradient>
        </defs>
        @for (g of gridLines; track g) {
          <line class="grid-line" x1="0" x2="600" [attr.y1]="g" [attr.y2]="g" />
        }
        <path class="area" [attr.d]="areaPath" fill="url(#balanceFill)" />
        <path class="line-future" [attr.d]="linePath" />
        <path class="line-paid" [attr.d]="paidPath" />
        @if (hoverPoint(); as p) {
          <line class="hover-line" [attr.x1]="p.x" [attr.x2]="p.x" y1="0" y2="220" />
          <circle class="hover-dot" [attr.cx]="p.x" [attr.cy]="p.y" r="5" />
        }
      </svg>
      @if (hoverPoint(); as p) {
        <div class="chart-tip" [style.left.%]="(p.x / 600) * 100">
          <strong>Installment {{ p.row.installmentNo }}</strong>
          <span>{{ p.row.dueDate }}</span>
          <span>Balance: {{ money(p.row.balanceAfter) }}</span>
          <span>{{ p.row.status === 'PAID' ? 'Paid' : 'Pending' }}</span>
        </div>
      }
      <div class="chart-axis"><span>Start</span><span>End</span></div>
    </div>
  `,
})
export class BalanceChartComponent {
  protected readonly gridLines = [20, 70, 120, 170];
  protected readonly hoverIndex = signal<number | null>(null);

  protected linePath = '';
  protected areaPath = '';
  protected paidPath = '';
  private points: { x: number; y: number; row: Installment }[] = [];

  @Input() set installments(rows: Installment[] | null | undefined) {
    this.build(rows ?? []);
  }

  protected hoverPoint(): { x: number; y: number; row: Installment } | null {
    const i = this.hoverIndex();
    return i === null ? null : (this.points[i] ?? null);
  }

  protected money(n: number): string {
    return '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(n);
  }

  protected onMove(event: MouseEvent): void {
    if (this.points.length === 0) {
      return;
    }
    const target = event.currentTarget as SVGElement;
    const box = target.getBoundingClientRect();
    const ratio = box.width > 0 ? (event.clientX - box.left) / box.width : 0;
    const index = Math.round(Math.max(0, Math.min(1, ratio)) * (this.points.length - 1));
    this.hoverIndex.set(index);
  }

  private build(rows: Installment[]): void {
    this.hoverIndex.set(null);
    if (rows.length === 0) {
      this.points = [];
      this.linePath = this.areaPath = this.paidPath = '';
      return;
    }
    const first = rows[0].balanceAfter + rows[0].principalComponent; // balance before installment 1
    const max = first > 0 ? first : 1;
    const top = 20;
    const bottom = 200;
    const toY = (balance: number) => bottom - (balance / max) * (bottom - top);

    // Point 0 is the starting balance, so the line begins at the full loan amount.
    const start: Installment = { ...rows[0], installmentNo: 0, balanceAfter: first, status: 'PAID' };
    const all = [start, ...rows];
    const stepX = all.length > 1 ? 600 / (all.length - 1) : 600;
    this.points = all.map((row, i) => ({ x: i * stepX, y: toY(row.balanceAfter), row }));

    const coords = this.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`);
    this.linePath = 'M' + coords.join(' L');
    this.areaPath = `${this.linePath} L600,${bottom} L0,${bottom} Z`;

    const paidCount = rows.filter((r) => r.status === 'PAID').length;
    this.paidPath = 'M' + coords.slice(0, paidCount + 1).join(' L');
  }
}
