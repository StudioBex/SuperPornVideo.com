'use strict';
// Legal pages (original text, shared module src/legal-pages.js). No operator name/CUI/address by owner decision; contact@<domain> is rendered obfuscated.
const legalPages = require('./legal-pages');
module.exports = (site, domain) => {
  const L = legalPages({
    site, domain,
    storage: 'We store an age-confirmation flag (age18, kept for 24 hours) and a cookie-notice flag (cookies-ok) in your browser so we can remember that you confirmed you are an adult and closed the notice.',
    geo: 'To show only content that is available in your country, your browser reads its country code from Cloudflare (/cdn-cgi/trace). We do not store it.',
  });
  return { 'content-removal': L.removal, '18-usc-2257': L.s2257, 'privacy-policy': L.privacy, terms: L.terms };
};
