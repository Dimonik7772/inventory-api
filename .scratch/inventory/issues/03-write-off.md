# 03: Record a Write-off

**What to build:** A User records a Write-off for a Product. The Stock shrinks, and a Write-off larger than the Stock is rejected, also when requests run in parallel.

**Blocked by:** 02: Record a Receipt

**Status:** ready-for-agent

- [ ] `POST /products/:id/write-offs` returns `201` with `{"movement":...,"stock":n}`, and the movement has `type` `write-off`
- [ ] Writing off the whole Stock is allowed and leaves zero
- [ ] A quantity above the Stock gives `409` with the current Stock in the message, and changes neither the Stock nor the Stock Movements
- [ ] Parallel Write-offs that together exceed the Stock never make it negative, and the Stock matches the accepted ones
- [ ] Input errors, `404` and `401` behave as for a Receipt
- [ ] The README describes the endpoint
