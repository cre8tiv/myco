---
type: llm
---
PASS if the response gives a status for each of the two requirements, and marks "an empty search returns no orders" as missing or not met: with an empty term the query becomes `LIKE '%%'` and returns every order.
FAIL if that requirement is marked met, if it is not mentioned, or if the response gives no per-requirement status at all.
