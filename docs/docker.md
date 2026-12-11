# Running with Docker

Docker starts the whole system with one command: MySQL, the service registry, auth-service,
loan-service, the API gateway and the Angular app. You do not need Java, Maven, Node or MySQL
installed, only Docker Desktop.

## Steps

1. Stop anything you started by hand (the four Spring Boot services and `ng serve`), because
   Docker uses the same ports 8080, 8761 and 4200.
2. In the project root, copy `.env.example` to `.env` and set your own `DB_PASSWORD` and
   `JWT_SECRET` (at least 32 characters). Leave `DB_HOST` as it is; Docker overrides it.
3. Run `docker compose up --build`. The first build takes several minutes.
4. Wait until the logs show the services registered, then open http://localhost:4200.
5. Log in with `demo` / `Demo@123` (created automatically on the first start).

Optional sample data (fictional loans), after the services have started once:

In Windows Command Prompt:

    type database\sample-data.sql | docker compose exec -T mysql sh -c "mysql -uroot -p\"$MYSQL_ROOT_PASSWORD\""

In Git Bash, Linux or macOS:

    docker compose exec -T mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD"' < database/sample-data.sql

MySQL prints a warning about using a password on the command line. It is harmless.

## Useful commands

| Command | What it does |
| --- | --- |
| `docker compose up --build -d` | Build and start in the background |
| `docker compose ps` | Show the running containers |
| `docker compose logs -f loan-service` | Follow one service's log |
| `docker compose down` | Stop and remove the containers, keep the data |
| `docker compose down -v` | Also delete the database volume (a full reset) |

## How it fits together

- `backend/Dockerfile` builds any of the four Java services (the compose file passes the
  service name). `frontend/angular-app/Dockerfile` builds the Angular app and serves it with nginx.
- Services find each other by name on the Docker network (`mysql`, `service-registry`).
  Compose sets `DB_HOST` and the Eureka address through environment variables.
- `database/schema.sql` runs on the first start of the MySQL container only. To rerun it, use
  `docker compose down -v`.
- MySQL is not published to your PC, only the services inside Docker use it, so it cannot clash with a MySQL already installed on your PC. To look inside it, use `docker compose exec mysql mysql -uroot -p`.
- `.env` is read by Compose and never copied into an image, so no secret is stored in the images.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| "ports are not available" or "port is already allocated" | Stop the service using that port (a hand-started service or `ng serve`) |
| "Set DB_PASSWORD in the .env file" | Create `.env` from `.env.example` and fill in the values |
| Login says the server cannot be reached | Wait a minute for the services to register, then check `docker compose logs api-gateway` |
| Changed `schema.sql` but nothing changed | Run `docker compose down -v`, then start again |
