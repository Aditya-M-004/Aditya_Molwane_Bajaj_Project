import { Component, Input, OnDestroy, signal } from '@angular/core';

/** Shows a number that counts up to its value (skipped when the user prefers reduced motion). */
@Component({
  selector: 'app-count-up',
  standalone: true,
  template: `{{ format(current()) }}`,
})
export class CountUpComponent implements OnDestroy {
  @Input() kind: 'currency' | 'number' = 'number';
  @Input() decimals = 0;

  @Input() set value(v: number | null | undefined) {
    this.animateTo(Number(v) || 0);
  }

  protected readonly current = signal(0);
  private frame = 0;

  protected format(n: number): string {
    const text = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: this.decimals,
      maximumFractionDigits: this.decimals,
    }).format(n);
    return this.kind === 'currency' ? `₹${text}` : text;
  }

  private animateTo(target: number): void {
    cancelAnimationFrame(this.frame);
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = this.current();
    if (reduce || from === target) {
      this.current.set(target);
      return;
    }
    const duration = 900;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      this.current.set(from + (target - from) * eased);
      if (t < 1) {
        this.frame = requestAnimationFrame(step);
      }
    };
    this.frame = requestAnimationFrame(step);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
  }
}
