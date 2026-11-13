import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-footer',
  template: `<p class="copyright">Copyright &copy; ParKarAnn Technologies LLC 2026</p>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './footer.css',
})
export class Footer {}