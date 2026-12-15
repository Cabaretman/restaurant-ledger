# Restaurant ledger

A small web app for keeping track of a restaurant's sales and expenses. You log what sold, at what price and what it cost you, add your other expenses, and it tells you your revenue, profit and best sellers for whatever stretch of time you pick. One thing I was strict about: if a sale is missing its cost, it won't show you a total profit rather than quietly pretending the cost was zero.

There's no backend, so everything is saved in your browser. That means clearing your browser data wipes it, so do export a backup now and then. To run it, serve the dist folder with `python -m http.server 8010 --directory dist` and open localhost:8010. The tests run with `node --test tests/model.test.js`.
