import { Component, Input } from '@angular/core';

/** A circular progress indicator with the percentage in the middle. */
@Component({
  selector: 'app-progress-ring',
  standalone: true,
  template: `
    <div class="ring" [style.width.px]="size" [style.height.px]="size">
      <svg viewBox="0 0 44 44" role="img" [attr.aria-label]="percentRounded + '% paid'">
        <circle class="ring-track" cx="22" cy="22" r="18" />
        <circle
          class="ring-bar"
          cx="22"
          cy="22"
          r="18"
          [attr.stroke-dasharray]="dash"
          transform="rotate(-90 22 22)"
        />
      </svg>
      <span class="ring-label">{{ percentRounded }}%</span>
    </div>
  `,
})
export class ProgressRingComponent {
  @Input() percent = 0;
  @Input() size = 64;

  private readonly circumference = 2 * Math.PI * 18;

  protected get percentRounded(): number {
    return Math.round(Math.max(0, Math.min(100, Number(this.percent) || 0)));
  }

  protected get dash(): string {
    const filled = (this.percentRounded / 100) * this.circumference;
    return `${filled} ${this.circumference}`;
  }
}
