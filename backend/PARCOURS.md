# Student procedure (Mon parcours)

The student procedure is a list of steps stored in Postgres. The API creates the tables on startup and seeds the verification steps only when no steps exist yet. The study roadmap is seeded with the Germany journey: Anabin file, legalisation and translation, language and enrolment, choose your university, financing and insurance, online visa application, TLScontact appointment, consular service portal, then visa deposit and follow-up. Later admin edits are kept.

Old form answers stay in `profiles.extra` and `student_dossiers`. The student screens no longer open those forms.

## Add or edit a step

1. Sign in as an admin and open **Student steps**.
2. Click **Add step**, or open an existing step.
3. Fill the title in English, French, and Arabic. Add a description and an optional help link starting with `https://`.
4. Add fields: text, long text, select, radio, checkbox, date, file upload, or Anabin institution.
5. For a file field, the instructions shown to the student are the file instructions. A field can appear only when another field has a given value, written as `fieldKey=value`.
6. Turn on **Requires admin verification** when a submission should wait even if no rule says so.
7. Publish the step so students can see it. Use **Move up** and **Move down** to change the order.
8. Save.

The contact email used on blocked steps is edited on the same page.

## Automatic rules

Rules are checked in order after the student submits. The first matching rule decides the result.

- **Answer equals** compares the saved answer, for example `funding` = `blocked_account`.
- **Institution status** reads the Anabin status stored in the database: `H+`, `H-`, `H+/-`, or an empty value when no status is stored.
- **Continue** completes the step and opens the next one.
- **Send to verification** puts the submission in the verification queue.
- **Block** stops the student and shows the rule message. A rule can also show a link and the contact email.

If no rule matches, the step goes to verification when that option is on, otherwise it completes.

The first three steps use these rules:

- University: `H+` continues. `H-` is blocked. `H+/-` or a missing status is blocked, with the ZAB career counseling link.
- Passport: no rule. Checking the box completes the step.
- Financing: blocked account continues. Sponsorship waits for verification.

Students cannot open or submit a locked step. The API refuses that even if the page is bypassed.

## Verification

1. Open **Verification**.
2. Open a waiting submission. Answers and files can be viewed or downloaded.
3. **Verify** completes the step and opens the next one.
4. **Request changes** needs a comment. The student sees the comment, edits the step, and submits again. The submission returns to the queue.

## Student progress

**Students** lists each student's current step, status, and last update. Open a student to see every step, answers, files, comments, and history.

**Unlock** reopens a step so the student can edit it. **Complete** marks the step done and opens the next one. Both need a note, and both are saved in the history.

## Anabin data

The institution picker reads `anabin_catalog`. It does not call Anabin while a student is filling the step. Each institution already has its H status and Anabin id. The stored page link is `https://anabin.kmk.org/db/institutionen/{id}`. Refresh the catalogue from **Anabin sync**. The page shows the last sync date.
