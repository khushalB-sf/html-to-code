# Commit, push and pull request

Only when the developer asks or accepts the offer.

## Commit to the current branch

The build saves its own copies on `loop-review`, so the developer's branch may hold nothing. At the end, offer: "Commit this work to your current branch? Nothing is pushed." If they accept, name the branch, list what will be committed, leave out changes that were there before the build, check that no secrets or real `.env` files are included, and make one commit. Never bypass hooks.

## Push and pull request

1. **Learn the project's way first:** `CLAUDE.md`, contributing guide, PR template, commit hooks, recent branch names and commit messages. Follow them, and any team standards available in the session.
2. **Ask once** for what you cannot find: target branch and ticket ID.
3. **Branch:** create a feature branch. Never push to the default or a protected branch, never force push, and never bypass hooks.
4. **Commit** only this work. Check that no secrets or real `.env` files are included.
5. **Push and open a pull request.** State how each feature was verified: QA passed, or manually validated with no automated tests. List checks not run.

If there is no remote or no permission, give the developer the commands instead.
