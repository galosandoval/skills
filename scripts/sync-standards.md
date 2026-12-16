# Sync coding standards

Run from the skills checkout with Git and Node.js 20 or later. The target must
be an existing project directory. Preview the first sync with an explicit list.

```sh
scripts/sync-standards.sh /path/to/project --only typescript-style,react-preferences,doc-comments,third-party-encapsulation,prisma-migrations --check
```

Remove `--check` to write. Use `--help` to list names or `--all` for every
current standard. Selecting third-party encapsulation also includes TypeScript
because the wrapper guidance links to its colocation rules.

Commit the generated Markdown and `docs/standards/.standards-sync.json` together
in the consuming project. The manifest records the last Git commit affecting
the selected sources and SHA-256 hashes of the generated files. A `dirty`
value of `true` means the revision alone cannot reproduce the local sources.
For reproducible updates, commit source changes first and sync again.

Later runs reuse the saved selection. To expand it, pass the full expanded
list. The script never removes standards automatically.

```sh
scripts/sync-standards.sh /path/to/project --check
scripts/sync-standards.sh /path/to/project
```

Check mode writes nothing. Exit 0 means current or successfully synced,
1 means updates are available, and 2 means a conflict or error.

The script checks for conflicts before writing. If a file conflicts, compare
it with the [source references](../skills/personal/coding-standards/references/).
Preserve project rules in a separate file such as `project-overrides.md`
and move the conflicting copy aside before syncing. Missing managed copies
are recreated. Project instructions and unrelated files stay untouched.

Run the isolated tests with `node --test scripts/sync-standards.test.mjs`.
