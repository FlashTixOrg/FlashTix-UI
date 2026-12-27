import { Component, inject } from '@angular/core';
import { ArtworkService } from '../core/artwork';
import { MockTag } from '../ui/bits';

@Component({
  selector: 'app-photo-credits',
  imports: [MockTag],
  template: `
    <div class="page">
      <h1 tabindex="-1">Photo credits</h1>
      <p class="measure">
        These photos show real places and traditions, not the events on sale. All come from
        Wikimedia Commons and were cropped and resized.
        <app-mock why="The backend has no event image. The app picks one by city and category." />
      </p>
      <ul>
        @for (p of photos; track p.src) {
          <li>
            <img [src]="p.src" alt="" width="960" height="720" loading="lazy" />
            <div>
              <h2>{{ p.shows }}</h2>
              <p class="small">
                <a [href]="p.source" target="_blank" rel="noopener">Original by {{ p.author }}</a>
              </p>
              <p class="small">
                Licence:
                <a [href]="p.licenceUrl" target="_blank" rel="noopener">{{ p.licence }}</a>
              </p>
            </div>
          </li>
        }
      </ul>
    </div>
  `,
  styles: `
    ul {
      display: grid;
      gap: var(--space-5);
      margin-top: var(--space-6);
      padding: 0;
      list-style: none;
    }
    @media (min-width: 56rem) {
      ul {
        grid-template-columns: 1fr 1fr;
      }
    }
    li {
      display: grid;
      grid-template-columns: 8rem minmax(0, 1fr);
      gap: var(--space-4);
      align-items: center;
    }
    li > div {
      display: grid;
      gap: var(--space-1);
    }
    img {
      width: 100%;
      height: auto;
      border-radius: var(--radius-control);
    }
    h2 {
      font-size: var(--text-md);
    }
  `,
})
export class PhotoCreditsPage {
  protected readonly photos = inject(ArtworkService).all();
}
