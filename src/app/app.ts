import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { AuthService } from '../services/auth-service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './app.css',
})
export class App {
  protected readonly title = signal('voice-text-app');

  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  constructor() {
    afterNextRender(() => {
      void this.restoreSession();
    });
  }

  private async restoreSession(): Promise<void> {
    if (this.auth.loginInProgress()) return;

    const restored = await this.auth.refresh();
    if (!restored || this.auth.loginInProgress()) return;

    const tree = this.router.parseUrl(this.router.url);
    const path =
      tree.root.children['primary']?.segments.map(segment => segment.path).join('/') ?? '';

    if (path !== '' && path !== 'login') return;

    const returnUrl = tree.queryParams['returnUrl'];
    const target =
      typeof returnUrl === 'string' &&
      returnUrl.startsWith('/') &&
      !returnUrl.startsWith('//')
        ? returnUrl
        : '/profile';

    await this.router.navigateByUrl(target);
  }
}