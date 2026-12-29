import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth, localPath } from '../core/auth';
import { Message } from '../ui/bits';

@Component({
  selector: 'app-sign-in-page',
  imports: [Message, RouterLink],
  template: `
    <div class="page sign-in">
      <div class="sign-in-photo">
        <img src="/photos/rabat-concert.webp" alt="" />
      </div>
      <section class="sign-in-card" aria-labelledby="sign-in-title">
        @switch (auth.status()) {
          @case ('unavailable') {
            <h1 id="sign-in-title" tabindex="-1">Sign in</h1>
            <app-message
              heading="Sign-in is not available"
              body="The sign-in server is not answering. You can still browse events."
              [error]="true"
            >
              <button class="btn" type="button" (click)="auth.retry()">Try again</button>
              <a class="btn btn-quiet" routerLink="/">Browse events</a>
            </app-message>
          }
          @case ('signed-in') {
            <h1 id="sign-in-title" tabindex="-1">You are signed in</h1>
            <p class="intro">Signed in as {{ auth.userName() }}.</p>
            <a class="btn" [href]="target()">Continue</a>
          }
          @default {
            <h1 id="sign-in-title" tabindex="-1">Sign in to continue</h1>
            <p class="intro measure">
              Your account keeps your tickets, your place in the queue and your bookings. You sign
              in on a separate secure page, then come straight back.
            </p>
            <div class="row">
              <button
                class="btn"
                type="button"
                [disabled]="auth.status() === 'starting'"
                (click)="auth.login(target())"
              >
                Sign in
              </button>
              <button
                class="btn btn-quiet"
                type="button"
                [disabled]="auth.status() === 'starting'"
                (click)="auth.register(target())"
              >
                Create account
              </button>
            </div>
          }
        }
      </section>
    </div>
  `,
  styleUrl: './sign-in.scss',
})
export class SignInPage {
  protected readonly auth = inject(Auth);
  readonly next = input<string>();
  protected readonly target = computed(() => localPath(this.next()));
}
