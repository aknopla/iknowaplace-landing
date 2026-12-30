// The two preview servers the browser tests run against, both tools/serve.py.
// The site is tested under /iknowaplace-landing/, as on the preview address,
// where a link that only works at the root of a domain fails. One more serves
// it at /, as the domain will, for what depends on the site's root.
'use strict';

const PORT = 8377;
const ROOT_PORT = 8378;

module.exports = {
  PORT,
  ROOT_PORT,
  BASE: `http://127.0.0.1:${PORT}/iknowaplace-landing/`,
  AT_ROOT: `http://127.0.0.1:${ROOT_PORT}/`,
};
