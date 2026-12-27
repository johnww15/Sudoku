# Release checklist

Before tagging a release:

- [ ] CI on `main` is green, including the end-to-end tests and budgets.
- [ ] The _Check deploy_ workflow passed for the release commit.
- [ ] Version in every `package.json` matches the tag (it shows on the About screen).
- [ ] On a real phone: install it, play a game, lock and unlock, then play in airplane mode.
- [ ] Screen reader pass (VoiceOver or TalkBack): hear cells, conflicts, notes, hints and the win.
- [ ] On a test account: export the data, change the password, delete the account.
- [ ] The API connects with the restricted database role (`docs/app-database-role.sql`).
- [ ] `npm audit --audit-level=high` is clean.
- [ ] The latest scheduled puzzle top-up succeeded.

Then tag the release commit on `main`:

```bash
git tag -a v1.0.0 -m "Version 1.0.0"
git push origin v1.0.0
```
