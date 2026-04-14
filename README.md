# Shadcn Admin

Production-ready admin dashboard powered by Next.js, Shadcn/UI and Better-Auth. Includes authentication flows, interactive charts, data tables, and a distinctive gradient-accented design system.

<img width="1440" height="812" alt="Image" src="https://github.com/user-attachments/assets/63c9b66e-9b66-4a98-96b0-76a65d44e781" />

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/Its-Nyein/shadcn-admin.git
cd shadcn-admin
```

### 2. Install dependencies

```bash
pnpm install
```

### 3. Set up environment variables

```bash
cp .env.example .env
```

Then update `.env` with your values.

For R2-backed uploads, also configure:

```bash
R2_ACCOUNT_ID=your-cloudflare-account-id
R2_ACCESS_KEY_ID=your-r2-access-key-id
R2_SECRET_ACCESS_KEY=your-r2-secret-access-key
R2_BUCKET=your-r2-bucket-name
R2_PUBLIC_BASE_URL=https://your-bucket.your-subdomain.r2.dev
```

`R2_PUBLIC_BASE_URL` should point to the official public `r2.dev` URL for the bucket until you attach a custom domain.

### 4. Set up database

```bash
pnpm db:generate
pnpm db:migrate
```

### 5. Seed the database

```bash
pnpm db:seed
```

### 6. Run the development server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Test Credentials

After seeding the database, you can sign in with:

- **Email:** admin@example.com
- **Password:** Admin123!@#

## Database Commands

| Command                   | Description             |
| ------------------------- | ----------------------- |
| `pnpm db:push`            | Push schema to database |
| `pnpm db:studio`          | Open Drizzle Studio     |
| `pnpm db:generate`        | Generate migrations     |
| `pnpm db:migrate`         | Run migrations          |
| `pnpm db:seed`            | Seed test user          |
| `pnpm db:seed -- --force` | Recreate test user      |
