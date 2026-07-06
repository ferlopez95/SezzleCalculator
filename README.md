# Sezzle Calculator

A full-stack calculator application with a React TypeScript frontend and a Go backend microservice. The frontend validates user input, calls the REST API, and displays results for basic and advanced arithmetic operations.

## Features

- Addition, subtraction, multiplication, division, exponentiation, square root, and percentage calculations
- React TypeScript frontend with responsive layout and inline error states
- Go REST API using the standard library
- JSON responses for successful results and validation errors
- Unit tests for calculator logic and frontend behavior

## Project Structure

```text
backend/
  main.go
  calculator/
    calculator.go
    calculator_test.go
  go.mod
frontend/
  src/
    App.tsx
    api/calculatorApi.ts
    components/Calculator.tsx
    App.test.tsx
  package.json
Dockerfile
.dockerignore
README.md
```

## Prerequisites

- Go 1.22 or newer
- Node.js 20 or newer
- npm 10 or newer
- Docker Desktop, if running the app through Docker

During planning, Node and npm were available in this environment, but `go` was not found on PATH.

## Docker Setup

The project includes a root-level `Dockerfile` that builds and runs the frontend and backend together in one container.

The Docker image uses a multi-stage build:

1. A Node.js stage installs frontend dependencies with `npm ci` and creates the production React build with `npm run build`.
2. A Go stage compiles the backend server.
3. A lightweight Alpine runtime stage copies the Go binary and the compiled frontend files into one final image.

Build the image from the project root:

```bash
docker build -t sezzle-calculator .
```

Run the container:

```bash
docker run --rm -p 8080:8080 sezzle-calculator
```

Open the app at:

```text
http://localhost:8080
```

In Docker, the Go server handles both responsibilities:

- It serves the REST API under `/api/...`.
- It serves the compiled React frontend from the static build directory.

The backend reads the static frontend path from the `STATIC_DIR` environment variable. The Dockerfile sets it to:

```bash
STATIC_DIR=/app/frontend/dist
```

You usually do not need to change this value when using the provided Dockerfile. If you run the compiled Go server outside Docker and want it to serve a custom frontend build location, set `STATIC_DIR` before starting the server.

Example:

```bash
STATIC_DIR=/absolute/path/to/frontend/dist ./calculator-server
```

The Dockerfile also sets `VITE_API_BASE_URL` to an empty value during the frontend build. This makes the production frontend call the API through the same origin, for example `/api/add`, which is what allows one container on `http://localhost:8080` to serve both the UI and API.

If you deploy the frontend separately from the backend, build the frontend with the public backend URL:

```bash
docker build --build-arg VITE_API_BASE_URL=http://localhost:8080 -t sezzle-calculator .
```

Docker Desktop must be running before building or running the image. If Docker is not running, `docker build` may fail with an error about being unable to connect to the Docker API or Docker Desktop Linux engine.

## Backend Setup

```bash
cd backend
go run .
```

The API listens on `http://localhost:8080`. When `frontend/dist` exists, the backend can also serve the compiled frontend from the same server. By default outside Docker, it looks for static files at `../frontend/dist`; set `STATIC_DIR` to override that location.

Run backend tests:

```bash
cd backend
go test ./...
```

## Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server runs on `http://localhost:5173`.

By default, the frontend calls `http://localhost:8080`. To use a different API URL:

```bash
VITE_API_BASE_URL=http://localhost:9090 npm run dev
```

For a same-origin production build, set `VITE_API_BASE_URL` to an empty string so API calls use relative `/api/...` URLs. The provided Dockerfile does this automatically.

Run frontend tests:

```bash
cd frontend
npm test
```

## API Usage

All calculator endpoints accept `POST` requests with JSON bodies and return JSON.

Successful response:

```json
{
  "result": 42
}
```

Error response:

```json
{
  "error": "division by zero is not allowed"
}
```

Examples:

```bash
curl -X POST http://localhost:8080/api/add \
  -H "Content-Type: application/json" \
  -d "{\"a\": 10, \"b\": 5}"

curl -X POST http://localhost:8080/api/divide \
  -H "Content-Type: application/json" \
  -d "{\"a\": 10, \"b\": 0}"

curl -X POST http://localhost:8080/api/exponentiate \
  -H "Content-Type: application/json" \
  -d "{\"base\": 2, \"exponent\": 3}"

curl -X POST http://localhost:8080/api/sqrt \
  -H "Content-Type: application/json" \
  -d "{\"value\": 81}"

curl -X POST http://localhost:8080/api/percentage \
  -H "Content-Type: application/json" \
  -d "{\"value\": 250, \"percent\": 12}"
```

## Endpoints

| Operation | Endpoint | Request body |
| --- | --- | --- |
| Addition | `POST /api/add` | `{ "a": number, "b": number }` |
| Subtraction | `POST /api/subtract` | `{ "a": number, "b": number }` |
| Multiplication | `POST /api/multiply` | `{ "a": number, "b": number }` |
| Division | `POST /api/divide` | `{ "a": number, "b": number }` |
| Exponentiation | `POST /api/exponentiate` | `{ "base": number, "exponent": number }` |
| Square root | `POST /api/sqrt` | `{ "value": number }` |
| Percentage | `POST /api/percentage` | `{ "value": number, "percent": number }` |

## Design Rationale

The backend separates pure arithmetic functions from HTTP handlers so core behavior can be tested without starting a server. The API rejects malformed JSON, missing fields, unknown fields, non-finite values, division by zero, and square roots of negative numbers.

The frontend keeps API communication inside `calculatorApi.ts`, which makes UI behavior easy to test with a mocked API layer. The calculator component presents a Windows-style keypad and updates the display as buttons are clicked, but completed operations still go through the backend API instead of being calculated only in the frontend.

The percentage key follows calculator-style tax behavior for active binary operations. For example, entering `50 + 9 %` calls the percentage API with `value: 50` and `percent: 9`, displays `50 + 4.5`, and then `=` calls the addition API to return `54.5`.

Long backend error messages are displayed in the calculator screen with a smaller wrapping error style so messages such as `division by zero is not allowed` remain visible.
