# Frontend (Angular)

This folder holds the Angular source for the app. A full Angular project (`package.json`, `angular.json`, config files) is created by the Angular CLI so that it matches the version installed on your machine; the files in `app-source/` are then copied into it.

## One-time setup

Run these from the `frontend` folder:

```
ng new angular-app --style=css --routing=false --ssr=false --skip-tests --skip-git
```

- `--skip-git` matters: without it the CLI creates a second Git repository inside the project.
- If the CLI asks extra questions (for example about zoneless mode or AI tools), accept the defaults.

Then add the app source:

1. Delete the folder `angular-app/src/app` (it contains the CLI's starter files).
2. Copy **everything inside** `app-source` into `angular-app/src`, replacing existing files. That means:
   - `app-source/main.ts` replaces `angular-app/src/main.ts`
   - `app-source/styles.css` replaces `angular-app/src/styles.css`
   - `app-source/app/` becomes `angular-app/src/app/`
3. Delete the now-unneeded `app-source` folder so the repository has one copy of the code.

## Run

```
cd angular-app
npm install
ng serve
```

Open http://localhost:4200. The app talks only to the API gateway; change the address in `src/app/core/api.config.ts` if the gateway is not on `http://localhost:8080`.

## Structure

```
src/app/
  app.component.ts      page shell, role-based navigation, avatar
  app.config.ts         router and HTTP client (with the auth interceptor)
  app.routes.ts         customer routes (customerGuard) and /admin/** routes (adminGuard)
  core/
    api.config.ts       API base URL (one place to change)
    auth.service.ts     login, register, logout, stored session, role and isAdmin signals
    auth.interceptor.ts adds the JWT, logs out on 401
    auth.guard.ts       authGuard, customerGuard, adminGuard
    loan.service.ts     customer loan API calls
    bank.service.ts     bank catalogue calls
    admin.service.ts    admin summary, all loans, user list
    models.ts           TypeScript interfaces and loan-type display data
    http-error.ts       turns failed requests into readable messages
  shared/               pure-SVG widgets: count-up number, progress ring, donut chart, balance chart
  auth/                 login (with demo-account buttons) and register screens
  loans/                customer dashboard, loan form (add/edit), loan detail with simulator
  admin/                portfolio dashboard, all loans, customers, bank catalogue
```

Hiding menu items by role is only a convenience. The real access check is made by the backend, which answers 403 to a customer calling an admin endpoint.
