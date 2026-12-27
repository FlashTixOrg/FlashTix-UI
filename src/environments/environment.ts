import { Environment } from './environment.model';

/** Production. Keycloak is expected behind the same reverse proxy, under /auth. */
export const environment: Environment = {
  gatewayUrl: '',
  backendUtcOffset: '+00:00',
  keycloak: { url: '/auth', realm: 'flashtix', clientId: 'flashtix-frontend' },
  demo: false,
};
