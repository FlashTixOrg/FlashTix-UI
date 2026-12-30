# FlashTix UI

Angular front end of FlashTix, a flash-sale ticketing platform. The endpoints it uses are listed in
[docs/api-map.md](docs/api-map.md). The visual language is on the `/style-guide` page and in
`src/styles/design-tokens.css`.

Requires Node 22.22.3 or later in 22, 24.15 or later in 24, or 26.

| Command | Use |
| --- | --- |
| `npm start` | Against the real backend: gateway on 8080, Keycloak on 8180. Set `GATEWAY_URL` for another gateway. |
| `npm run start:demo` | Without any backend: a MOCK server with made-up events. A banner says so on every page. |
| `node tools/backend.mjs start` | Starts the real backend from `../FlashTix/Backend`: containers, then the nine services with small memory limits. `--build` recompiles, `stop` ends the services. Logs are in `.backend/`. |
| `node tools/seed-events.mjs` | Publishes the sample events through the real API. Safe to run again. |
| `npm run lint`, `npm test`, `npm run build` | Checks |

The real backend needs Docker, Maven, a JDK 17 or later in `JAVA_HOME`, and port 5432 free. With the
Keycloak container running, run `node tools/keycloak/install.mjs` once. It creates the `flashtix` realm if
it is missing, installs the FlashTix login theme and opens sign-up. Run it again if the container is
recreated, because the theme lives inside it.

| Account | How it is created | Test user |
| --- | --- | --- |
| Customer (`CLIENT`) | Sign-up page, open to everyone | `client1` |
| Organizer (`ORGANIZER`) | Role given in Keycloak, then approved by an administrator in the catalogue | `organizer1` |
| Administrator (`ADMIN`) | Role given in Keycloak | `admin1` |

Each test user has its name as password, for local use only.

## Administrator space

Sign in as `admin1` and open **Administration** in the header, or `/admin`. The pages load on demand and are
protected by `adminGuard`. Every service checks the role again.

| Page | Use |
| --- | --- |
| `/admin` | Dashboard: work to do, active events, seats taken and their value, fill rate |
| `/admin/organizers` | Approve or refuse organizer accounts, withdraw an approval |
| `/admin/validation` | Publish or refuse submitted events |
| `/admin/events` | Every submitted event: suspend, resume, cancel with refunds |

These pages only use endpoints the backend already has. It has no list of suspended or cancelled events, so
the app reads the event numbers one by one. It has no global statistics either, so seats taken, their value
and the fill rate come from the stock of each event. Expired orders are shown as not available.

The login theme is in `tools/keycloak/theme`. It copies the app's tokens, so it follows them.

`backendUtcOffset` in `src/environments/` must match the clock of the Java services, or sales countdowns
are wrong. Java on Windows in Morocco uses `+01:00`; a container usually uses `+00:00`.

Photos come from Wikimedia Commons, see `/photo-credits`. They are chosen in `src/app/core/artwork.ts`.

For sign-in, the Keycloak client `flashtix-frontend` must be public, allow the standard flow, and list
`http://localhost:4200/*` as redirect and post-logout URI and `http://localhost:4200` as web origin.

Hosts are set in `src/environments/`. In production, a reverse proxy must forward `/api` to the gateway and
`/auth` to Keycloak, because the gateway sends no CORS headers.

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.1.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
