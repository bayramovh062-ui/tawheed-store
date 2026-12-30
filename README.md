# Tawheed Store

A full-stack e-commerce web application with a REST API, email-verified authentication (OTP), role-based access control and an automated test suite.

- **Frontend:** React 19 + TypeScript, Redux Toolkit, Material UI / Ant Design, built with Vite
- **Backend:** Node.js, Express 5, Prisma ORM, PostgreSQL
- **Auth:** JWT, bcrypt, email OTP verification via Nodemailer
- **Quality:** Jest + Supertest test suite, Zod request validation, per-route rate limiting

---

## Table of contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Project structure](#project-structure)
4. [Getting started](#getting-started)
5. [Environment variables](#environment-variables)
6. [Authentication flow](#authentication-flow)
7. [Security measures](#security-measures)
8. [API reference](#api-reference)
9. [Testing](#testing)
10. [Roadmap and known limitations](#roadmap-and-known-limitations)

---

## Features

**Backend API**

- User registration with email OTP verification, login, and OTP resend
- JWT-based authentication and role-based authorization (`USER`, `ADMIN`)
- Categories and products: public read access, admin-only create, update and delete
- Shopping cart, checkout and order history per user
- Order management and status updates for admins
- Favorites
- Request validation (Zod), centralized error handling, per-route rate limiting

**Frontend**

- Product browsing with categories
- Registration, login and OTP verification pages
- OTP resend with a 60-second cooldown and a visible countdown
- Inline, user-visible error and success messages for all auth actions
- Favorites state management (UI in progress)

---

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Redux Toolkit, React Router, Axios, Formik, Yup, MUI, Ant Design |
| Backend | Node.js, Express 5, Prisma, PostgreSQL, Zod, JSON Web Tokens, bcryptjs, Nodemailer, express-rate-limit |
| Testing | Jest, Supertest |

---

## Project structure

```
tawheed-store/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma          # Data model
│   │   └── migrations/            # SQL migrations
│   ├── src/
│   │   ├── app.js                 # Express app (no listen, importable by tests)
│   │   ├── server.js              # HTTP server entry point
│   │   ├── config/                # Prisma client
│   │   ├── controllers/           # Request handlers
│   │   ├── middlewares/           # Auth, admin, validation, errors, rate limiters
│   │   ├── routes/                # Route definitions
│   │   ├── schemas/               # Zod validation schemas
│   │   └── utils/                 # AppError, asyncHandler, createLimiter, sendEmail
│   └── tests/                     # Jest + Supertest tests and helpers
├── frontend/
│   ├── .env.example               # Frontend environment variables template
│   └── src/
│       ├── api/                   # Central Axios client
│       ├── components/            # Pages and UI components
│       ├── redux/                 # Store and slices
│       ├── schemas/               # Form validation (Yup)
│       └── config/                # Routing
└── postman/                       # Postman workspace files
```

---

## Getting started

### Prerequisites

- Node.js 20.19 or newer
- PostgreSQL (a local instance or a hosted database)
- A Gmail account with an [App Password](https://support.google.com/accounts/answer/185833) for sending OTP emails

### 1. Clone the repository

```bash
git clone <repository-url>
cd tawheed-store
```

### 2. Set up the backend

```bash
cd backend
npm install
```

Create a `.env` file in `backend/` (see [Environment variables](#environment-variables)), then apply the database migrations:

```bash
npx prisma migrate dev
```

This creates the tables and generates the Prisma Client. Start the API:

```bash
npm run dev
```

The API runs on `http://localhost:5000` by default.

### 3. Set up the frontend

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

The app runs on `http://localhost:5173` (Vite default).

> **Note:** the frontend reads the API base URL from `VITE_API_URL` (default `http://localhost:5000/api`). If the backend runs elsewhere, change it in `frontend/.env` and restart the dev server.

### Useful scripts

| Location | Command | Description |
| --- | --- | --- |
| `backend` | `npm run dev` | Start the API with auto-reload (nodemon) |
| `backend` | `npm start` | Start the API |
| `backend` | `npm test` | Run the test suite |
| `backend` | `npx prisma migrate dev` | Create and apply migrations (development only) |
| `backend` | `npx prisma migrate deploy` | Apply existing migrations (production) |
| `frontend` | `npm run dev` | Start the Vite dev server |
| `frontend` | `npm run build` | Type-check and build for production |
| `frontend` | `npm run lint` | Run ESLint |

---

## Environment variables

Create `backend/.env`. Do not commit this file; it is listed in `.gitignore`.

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string, e.g. `postgresql://USER:PASSWORD@localhost:5432/tawheed-store?schema=public` |
| `JWT_SECRET` | Yes | Secret used to sign JWTs. The server refuses to start without it. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `EMAIL_USER` | Yes | Gmail address used to send OTP emails |
| `EMAIL_PASS` | Yes | Gmail App Password for that account (not your regular password) |
| `ADMIN_PHONE` | For card payments | Admin phone number in international format without `+` (e.g. `994501234567`). Used to build the WhatsApp payment link at checkout when the payment method is `CARD` |
| `CLIENT_URL` | No | The frontend origin that is allowed to call the API (CORS). Defaults to `http://localhost:5173`. Set it to your deployed frontend URL in production |
| `PORT` | No | API port, defaults to `5000` |

### Frontend

Copy `frontend/.env.example` to `frontend/.env`.

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_URL` | No | API base URL, including `/api`. Defaults to `http://localhost:5000/api` |

---

## Authentication flow

1. **Register**: `POST /api/auth/register` creates an unverified account and emails a 6-digit OTP.
2. **Verify**: `POST /api/auth/verify-otp` with the code verifies the account and returns a JWT plus the user data.
3. **Resend**: `POST /api/auth/resend-otp` issues a fresh OTP (resets the attempt counter).
4. **Login**: `POST /api/auth/login` returns a JWT and user data for verified accounts only.
5. **Authorized requests** send the token as `Authorization: Bearer <token>`.

Registering again with an email that belongs to an **unverified** account does not overwrite the existing data; it only issues a new OTP.

---

## Security measures

- **Passwords** are hashed with bcrypt.
- **OTP codes** are generated with `crypto.randomInt` (cryptographically secure), stored only as bcrypt hashes, expire after 5 minutes, and are invalidated after 5 wrong attempts per code.
- **Rate limiting** is applied per route, so one endpoint cannot exhaust another's quota:

  | Route | Limit |
  | --- | --- |
  | `POST /api/auth/login` | 10 requests / 15 min / IP |
  | `POST /api/auth/register` | 15 requests / 15 min / IP |
  | `POST /api/auth/verify-otp` | 15 requests / 15 min / IP |
  | `POST /api/auth/resend-otp` | 15 requests / 15 min / IP |

- **HTTP hardening:** `helmet` sets security headers and hides `X-Powered-By`, CORS only allows the configured frontend origin, and JSON request bodies are limited to 300 KB.
- **Validation:** every request body, query and params object goes through Zod schemas.
- **Authorization:** protected routes verify the JWT; admin routes additionally check the user's role.
- **Secrets** live in environment variables and are excluded from version control.

---

## API reference

Base URL: `http://localhost:5000/api`. Errors return a JSON body with a `message` field. Request bodies for the routes below are validated by the Zod schemas in `backend/src/schemas`.

### Auth

| Method | Path | Access | Body | Success response |
| --- | --- | --- | --- | --- |
| POST | `/auth/register` | Public | `name`, `last_name`, `email`, `password` (min 8), `location?` | `201` `{ message, email }` |
| POST | `/auth/verify-otp` | Public | `email`, `otpCode` (6 characters) | `200` `{ message, token, data }` |
| POST | `/auth/resend-otp` | Public | `email` | `200` `{ message }` |
| POST | `/auth/login` | Public | `email`, `password` (min 8) | `200` `{ message, token, data }` |
| GET | `/auth/profile` | Authenticated | none | `200` `{ message, user }` |

`data` is the user object: `{ id, email, name, last_name, role, location }`.

### Categories

| Method | Path | Access |
| --- | --- | --- |
| GET | `/categories` | Public |
| POST | `/categories` | Admin |
| PUT | `/categories/:id` | Admin |
| DELETE | `/categories/:id` | Admin |

### Products

| Method | Path | Access |
| --- | --- | --- |
| GET | `/products` | Public (supports query filters) |
| GET | `/products/:id` | Public |
| POST | `/products` | Admin |
| PUT | `/products/:id` | Admin |
| DELETE | `/products/:id` | Admin |

### Cart

| Method | Path | Access |
| --- | --- | --- |
| POST | `/cart` | Authenticated |
| GET | `/cart` | Authenticated |
| PUT | `/cart/:id` | Authenticated |
| DELETE | `/cart/:id` | Authenticated |

### Orders

| Method | Path | Access |
| --- | --- | --- |
| PUT | `/order` | Authenticated (checkout) |
| GET | `/order/my-orders` | Authenticated |
| GET | `/order` | Admin |
| PUT | `/order/:id` | Admin (update status) |

### Favorites

| Method | Path | Access |
| --- | --- | --- |
| GET | `/favorites/:id` | Authenticated |

---

## Testing

The backend has an automated test suite built with Jest and Supertest. Tests run against the real Express app but **do not need a database or an email account**: Prisma is replaced with an in-memory fake, the email sender is mocked (so the OTP can be read in tests), and rate limiters are disabled for the test run.

```bash
cd backend
npm test
```

Covered scenarios:

- **Register:** new user, already verified email, re-registration of an unverified account (data is not overwritten)
- **Verify OTP:** correct code, wrong code, expired code, lockout after too many wrong attempts, unknown user, already verified user
- **Resend OTP:** new code and counter reset, unknown user, already verified user
- **Login:** success (valid JWT, no password in the response), wrong password, unknown email, unverified account

Each test starts from a clean state, so tests are independent of each other.

---

## Roadmap and known limitations

- Password reset ("forgot password") flow
- Per-account login lockout and a uniform login error message to reduce account enumeration
- Refresh tokens; the user object is currently re-fetched only at login or OTP verification, so after a page reload the token persists but the user data and the OTP page's email do not
- Favorites page UI
- CI pipeline that runs the test suite on every push

---

## License

ISC
