# Universities and programmes

Universities, programmes, tests, custom fields and student choices are stored in Postgres through Prisma. The tables are defined in `prisma/schema.prisma` and created automatically when the API starts. `DATABASE_URL` must be set, or the catalogue endpoints answer `503 CATALOG_UNAVAILABLE`.

- Students browse and select programmes at `/student/universities`.
- Admins manage the catalogue at `/admin/universities`.

## Add a custom field

No code change or deploy is needed.

1. Sign in as an admin and open **Universities → Manage fields**.
2. Choose whether the field belongs to programmes, universities or tests, then click **Add field**.
3. Enter a label and pick a type. For choice fields, enter one option per line.
4. Optionally set the degree level, the section, whether it is required, whether students see it, and translations.
5. Save. The field appears immediately in the add and edit forms. Students see it once a value is filled in.

The key is generated from the label. The key and type cannot be changed afterwards.

- **Archive** hides a field everywhere and keeps its values. **Restore** brings them back.
- **Delete** permanently removes the field and all its values.
- Making a field required affects existing entries the next time they are edited.
- Sections are ordered by their first field. Use the arrows to reorder fields inside a section.

The student cards and the language-level filter read the `city`, `teaching_language` and `required_language_level` fields. If one of them is archived or hidden, that part of the card disappears.

## Run the one-time import

The workbook and logos live in `backend/seed/`. From `backend`:

```bash
npm run seed:universities
```

Expected result: 40 universities, 651 programmes (321 Bachelor, 330 Master) and 10 tests.

If the catalogue already contains data, the script stops without changing anything. To import again on purpose:

```bash
npx tsx scripts/seed-universities.ts --force
```

`--force` matches universities by name, programmes by university + name + level, and tests by code. It overwrites their imported values and logos, recreates anything that is missing, and keeps rows and custom fields added by an admin. Existing field settings, publication status and order are left alone. Everything runs in one transaction.

Use `--file <path.xlsx>` and `--logos <path.zip>` to read other files.

## API

| Route | Access |
| --- | --- |
| `GET /api/catalog`, `/api/catalog/programs/:id`, `/api/catalog/logos/:id` | Public, published data only |
| `GET`, `POST /student/choices`, `DELETE /student/choices/:id` | Signed-in student, own choices only |
| `/admin/catalog/...` | Admin only |

The code is in `src/catalog/`. Run `npm test` to check it.
