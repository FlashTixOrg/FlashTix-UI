import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Message } from '../ui/bits';

@Component({
  selector: 'app-not-found-page',
  imports: [Message, RouterLink],
  template: `
    <div class="page">
      <h1 tabindex="-1">Page not found</h1>
      <app-message
        heading="Nothing at this address"
        body="Check the link, or start from the list of events."
      >
        <a class="btn" routerLink="/">Browse events</a>
      </app-message>
    </div>
  `,
})
export class NotFoundPage {}
