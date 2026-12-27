import { Component, inject } from '@angular/core';
import { BookingStatus, EVENT_CATEGORIES } from '../core/models';
import { Theme } from '../core/theme';
import { BookingStatusBadge, Message, MockTag, Wordmark } from '../ui/bits';
import { Countdown } from '../ui/countdown';
import { SaleBadge } from '../ui/event-card';
import { Fuse } from '../ui/fuse';
import { Icon, IconName, ICONS } from '../ui/icon';
import { Poster } from '../ui/poster';

@Component({
  selector: 'app-style-guide-page',
  imports: [
    BookingStatusBadge,
    Countdown,
    Fuse,
    Icon,
    Message,
    MockTag,
    Poster,
    SaleBadge,
    Wordmark,
  ],
  templateUrl: './style-guide.html',
  styleUrl: './style-guide.scss',
})
export class StyleGuidePage {
  protected readonly theme = inject(Theme);
  private readonly now = Date.now();

  protected readonly palette = [
    { token: '--blue-600', name: 'Majorelle', use: 'Hero, actions in light mode' },
    {
      token: '--lemon-400',
      name: 'Lemon',
      use: 'Anything that is running out, actions in dark mode',
    },
    { token: '--night-950', name: 'Night', use: 'Text, dark background' },
    { token: '--blue-50', name: 'Haze', use: 'Panels' },
    { token: '--coral-600', name: 'Coral', use: 'Errors and expired holds only' },
    { token: '--mint-700', name: 'Mint', use: 'Confirmed bookings only' },
  ];
  protected readonly semantic = [
    '--bg',
    '--bg-sunken',
    '--bg-raised',
    '--text',
    '--text-muted',
    '--line',
    '--line-strong',
    '--action',
    '--on-action',
    '--stage',
    '--flash',
    '--danger',
    '--success',
    '--neutral-bg',
  ];
  protected readonly type = [
    { token: '--text-2xl', text: 'Page title' },
    { token: '--text-xl', text: 'Large figure' },
    { token: '--text-lg', text: 'Section title' },
    { token: '--text-md', text: 'Lead text and card title' },
    { token: '--text-base', text: 'Body text, never smaller for reading' },
    { token: '--text-sm', text: 'Labels and secondary facts' },
  ];
  protected readonly spaces = [
    '--space-1',
    '--space-2',
    '--space-3',
    '--space-4',
    '--space-5',
    '--space-6',
    '--space-7',
    '--space-8',
  ];
  protected readonly icons = Object.keys(ICONS) as IconName[];
  protected readonly statuses: BookingStatus[] = ['PENDING', 'CONFIRMED', 'EXPIRED', 'CANCELLED'];
  protected readonly categories = EVENT_CATEGORIES;
  protected readonly holdSpan = 300_000;
  protected readonly timers = [290_000, 150_000, 45_000].map((left) => this.now + left);
  protected readonly sales = [
    { status: 'VENTES_OUVERTES', flashSale: true, salesOpenAt: '2026-01-01T10:00:00' },
    { status: 'VENTES_OUVERTES', flashSale: false, salesOpenAt: '2026-01-01T10:00:00' },
    {
      status: 'PUBLIE',
      flashSale: false,
      salesOpenAt: new Date(this.now + 7_200_000).toISOString(),
    },
    { status: 'COMPLET', flashSale: false, salesOpenAt: '2026-01-01T10:00:00' },
  ] as const;
}
