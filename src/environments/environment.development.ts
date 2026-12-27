import { Environment } from './environment.model';

/** Local backend. /api is proxied to the gateway, see proxy.conf.mjs. */
export const environment: Environment = {
  gatewayUrl: '',
  backendUtcOffset: '+01:00',
  keycloak: { url: 'http://localhost:8180', realm: 'flashtix', clientId: 'flashtix-frontend' },
  demo: false,
};
