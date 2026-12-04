// Vercel serverless entry point — hands every /api/* request to the
// Access360 Express app (server/index.js exports the app without listening
// when it is required as a module).
const app = require('../server/index.js');

module.exports = (req, res) => {
  let u = req.url || '/';
  // Normalise whatever path shape Vercel delivers into the /api/* shape the
  // Express routes are defined with.
  u = u.replace(/^\/api\/index(\.js)?(?=\/|\?|$)/, '/api');
  if (!u.startsWith('/api')) u = '/api' + (u.startsWith('/') ? u : '/' + u);
  req.url = u;
  return app(req, res);
};
