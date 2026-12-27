import { Environment } from './environment.model';

/** tools/demo-backend.mjs stands in for both the gateway and Keycloak. */
export const environment: Environment = {
  gatewayUrl: '',
  backendUtcOffset: '+00:00',
  keycloak: { url: 'http://localhost:8090', realm: 'flashtix', clientId: 'flashtix-frontend' },
  demo: true,
};
