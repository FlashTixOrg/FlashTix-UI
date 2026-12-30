import { Routes } from '@angular/router';
import {
  adminGuard,
  organizerGuard,
  organizerLandingGuard,
  organizerPendingGuard,
  signedInGuard,
} from './core/auth';
import { HomePage } from './pages/home';

export const routes: Routes = [
  { path: '', component: HomePage, title: 'Events', canActivate: [organizerLandingGuard] },
  {
    path: 'events/:id',
    title: 'Event',
    loadComponent: () => import('./pages/event').then((m) => m.EventPageView),
  },
  {
    path: 'checkout/:eventId',
    title: 'Reserve',
    canActivate: [signedInGuard],
    loadComponent: () => import('./pages/checkout').then((m) => m.CheckoutPage),
  },
  {
    path: 'bookings',
    title: 'My bookings',
    canActivate: [signedInGuard],
    loadComponent: () => import('./pages/bookings').then((m) => m.BookingsPage),
  },
  {
    path: 'bookings/:id',
    title: 'Booking',
    canActivate: [signedInGuard],
    loadComponent: () => import('./pages/booking').then((m) => m.BookingPage),
  },
  {
    path: 'organizer/pending',
    title: 'Validation du compte organisateur',
    canActivate: [organizerPendingGuard],
    loadComponent: () => import('./pages/organizer-pending').then((m) => m.OrganizerPendingPage),
  },
  {
    path: 'organizer',
    title: 'Mon compte organisateur',
    canActivate: [organizerGuard],
    loadComponent: () => import('./pages/organizer').then((m) => m.OrganizerPage),
  },
  {
    path: 'organizer/events',
    title: 'Mes événements',
    data: { eventsPage: true },
    canActivate: [organizerGuard],
    loadComponent: () => import('./pages/organizer').then((m) => m.OrganizerPage),
  },
  {
    path: 'organizer/statistics',
    title: 'Statistiques de vente',
    data: { eventsPage: true, statisticsPage: true },
    canActivate: [organizerGuard],
    loadComponent: () => import('./pages/organizer').then((m) => m.OrganizerPage),
  },
  {
    path: 'organizer/events/new',
    title: 'Créer un événement',
    canActivate: [organizerGuard],
    loadComponent: () => import('./pages/event-draft').then((m) => m.EventDraftPage),
  },
  {
    path: 'organizer/events/:id/edit',
    title: 'Modifier le brouillon',
    canActivate: [organizerGuard],
    loadComponent: () => import('./pages/event-draft').then((m) => m.EventDraftPage),
  },
  {
    path: 'admin',
    title: 'Tableau de bord',
    canActivate: [adminGuard],
    loadComponent: () => import('./pages/admin/dashboard').then((m) => m.AdminDashboardPage),
  },
  {
    path: 'admin/organizers',
    title: 'Comptes organisateurs',
    canActivate: [adminGuard],
    loadComponent: () => import('./pages/admin/organizers').then((m) => m.AdminOrganizersPage),
  },
  {
    path: 'admin/validation',
    title: 'Événements à valider',
    canActivate: [adminGuard],
    loadComponent: () => import('./pages/admin/validation').then((m) => m.AdminValidationPage),
  },
  {
    path: 'admin/events',
    title: 'Tous les événements',
    canActivate: [adminGuard],
    loadComponent: () => import('./pages/admin/events').then((m) => m.AdminEventsPage),
  },
  {
    path: 'sign-in',
    title: 'Sign in',
    loadComponent: () => import('./pages/sign-in').then((m) => m.SignInPage),
  },
  {
    path: 'photo-credits',
    title: 'Photo credits',
    loadComponent: () => import('./pages/photo-credits').then((m) => m.PhotoCreditsPage),
  },
  {
    path: 'style-guide',
    title: 'Style guide',
    loadComponent: () => import('./pages/style-guide').then((m) => m.StyleGuidePage),
  },
  {
    path: '**',
    title: 'Page not found',
    loadComponent: () => import('./pages/not-found').then((m) => m.NotFoundPage),
  },
];
