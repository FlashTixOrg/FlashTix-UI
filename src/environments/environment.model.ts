export interface Environment {
  /**
   * Base URL of the API gateway. Empty means same origin: the dev server or a reverse proxy
   * forwards /api. An absolute URL only works once the gateway sends CORS headers.
   */
  gatewayUrl: string;
  /**
   * UTC offset of the machine that runs the backend, such as '+00:00'. Dates come without a zone, and
   * browsers may disagree with the server about local time, so the sales countdown needs it.
   */
  backendUtcOffset: string;
  keycloak: { url: string; realm: string; clientId: string };
  /** True when the app runs against tools/demo-backend.mjs. Shows a permanent MOCK banner. */
  demo: boolean;
}
