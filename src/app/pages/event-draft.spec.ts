import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { OrganizerApi } from '../core/organizer-api';
import { EventDraftPage } from './event-draft';

describe('Event cover in the draft editor', () => {
  it('previews the upload and retries on the same draft if sending the photo fails', async () => {
    const saveDraft = vi.fn().mockReturnValue(of({ id: 42 }));
    const savePhoto = vi
      .fn()
      .mockReturnValueOnce(throwError(() => new Error('Upload failed')))
      .mockReturnValueOnce(of(undefined));
    TestBed.configureTestingModule({
      imports: [EventDraftPage],
      providers: [
        provideRouter([]),
        {
          provide: OrganizerApi,
          useValue: { account: () => of({ status: 'VALIDE' }), saveDraft, savePhoto },
        },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(EventDraftPage);
    await fixture.whenStable();

    const element: HTMLElement = fixture.nativeElement;
    for (const [name, value] of Object.entries({
      title: 'Festival',
      city: 'Essaouira',
      venue: 'Place Moulay Hassan',
      eventDate: '2099-06-20T20:00',
      salesOpenAt: '2099-06-01T10:00',
    })) {
      const input = element.querySelector<HTMLInputElement>(`[formcontrolname="${name}"]`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    const createUrl = vi.fn(() => 'blob:cover-preview');
    const revokeUrl = vi.fn();
    const NativeUrl = globalThis.URL;
    class PreviewUrl extends NativeUrl {
      static override createObjectURL = createUrl;
      static override revokeObjectURL = revokeUrl;
    }
    vi.stubGlobal('URL', PreviewUrl);
    try {
      const file = new File(['image data'], 'cover.png', { type: 'image/png' });
      const picker = element.querySelector<HTMLInputElement>('#cover-file')!;
      Object.defineProperty(picker, 'files', { value: [file] });
      picker.dispatchEvent(new Event('change'));
      await fixture.whenStable();
      expect(element.querySelector('img.cover-preview')?.getAttribute('src')).toBe(
        'blob:cover-preview',
      );

      const form = element.querySelector('form')!;
      form.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
      expect(saveDraft).toHaveBeenNthCalledWith(1, expect.any(Object), null);
      expect(savePhoto).toHaveBeenNthCalledWith(1, 42, file);
      expect(element.textContent).toContain('Le brouillon a été enregistré');
      expect(navigate).not.toHaveBeenCalled();

      form.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
      expect(saveDraft).toHaveBeenNthCalledWith(2, expect.any(Object), 42);
      expect(savePhoto).toHaveBeenNthCalledWith(2, 42, file);
      expect(navigate).toHaveBeenCalledWith(['/organizer/events'], { state: { draftSaved: true } });
      fixture.destroy();
      expect(revokeUrl).toHaveBeenCalledWith('blob:cover-preview');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
