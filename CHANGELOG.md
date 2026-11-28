# Changelog

## v1.0.2

- 11637 messages, 1124 mutated variants, 641 whole threads.
- 374 distinct structural features (see manifest/coverage.json).
- Restored the three `message/global-delivery-status` reports after a manual review.

## v1.0.1

- 11634 messages, 1124 mutated variants, 641 whole threads.
- 373 distinct structural features (see manifest/coverage.json).
- Every message was reviewed a second time by a larger local model. Messages it flagged as
  still too close to their source were rewritten from scratch, or removed when a rewrite
  did not pass every check.
- Calendar invitations: UID and related identifier fields are now fully regenerated.
- AMP and watch HTML parts (`text/x-amp-html`, `text/watch-html`) now go through the same
  content checks as `text/html`.
- Attachment file names keep their real extensions, including long ones such as `.pkpass`
  and `.webarchive`.
- Message IDs are stable: a message keeps its `sc-NNNNNN` ID across versions, and removed
  IDs are not reused.
- The three `message/global-delivery-status` reports were removed after the second review,
  so that content type is not in this version.

## v1.0.0

- 11677 messages, 1126 mutated variants, 641 whole threads.
- 374 distinct structural features (see manifest/coverage.json).
