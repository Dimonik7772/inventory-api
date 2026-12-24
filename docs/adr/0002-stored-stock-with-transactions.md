# Stock is stored on the Product and changed in a transaction

A Product stores its Stock, and Stock Movements are kept in their own collection. Recording a Movement changes the Stock and inserts the Movement in one MongoDB transaction; a Write-off changes the Stock only if enough is there, so parallel requests cannot make it negative.

We rejected computing Stock from the Movements, because two parallel Write-offs could both pass without extra locking, and embedding Movements in the Product document, because the history would grow the document towards the 16 MB limit. The cost is that the database must be a replica set: MongoDB Atlas is one, but a plain local `mongod` is not.
