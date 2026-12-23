# Connect Headaway to Supabase

1. Create a project at https://supabase.com.
2. Open the SQL editor and run `backend/supabase/schema.sql`.
3. Copy `backend/.env.example` to `backend/.env`. Do not put real keys in `.env.example`.
4. Paste these values from Project Settings → API into `backend/.env`:
   - `SUPABASE_URL` as `https://YOUR_PROJECT.supabase.co`
   - `SUPABASE_ANON_KEY` with the anon or publishable key
   - `SUPABASE_SERVICE_ROLE_KEY` with the service role or secret key
5. Start the TypeScript API from `backend`: `npm run dev`
6. Start the site from `headway`: `npm run dev`
7. Register a student account, then make an admin with:

```sql
update public.profiles
set role = 'admin'
where email = 'admin@example.com';
```

The student file uses JSON fields, so extra columns can be added later without rebuilding the database.
