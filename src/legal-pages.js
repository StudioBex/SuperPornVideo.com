'use strict';
// Shared legal texts for the cam-affiliate sites. Original wording. No operator name, CUI or address (owner decision).
// Email is rendered as HTML entities + a tiny script that turns it into a mailto link (anti-scraper, still readable).
const ent = (s) => [...s].map((c) => '&#' + c.charCodeAt(0) + ';').join('');
function mailHtml(user, domain) {
  return `<span class="em" data-u="${user}" data-d="${domain}">${ent(user + '@' + domain)}</span>`;
}
const MAIL_JS = '<script>document.querySelectorAll(".em").forEach(function(e){var a=e.getAttribute("data-u")+"@"+e.getAttribute("data-d");e.innerHTML=\'<a href="mailto:\'+a+\'">\'+a+"</a>"})</script>';
const LJ2257 = 'https://www.livejasmin.com/en/terms-and-conditions#record-keeping-requirements-compliance-statement';
const UPDATED = '6 December 2026';

module.exports = function legalPages({ site, domain, storage, geo }) {
  const M = mailHtml('contact', domain);
  const done = (title, desc, parts) => ({ title, desc, body: parts.map((p) => (p.startsWith('<') ? p : `<p>${p}</p>`)).concat(MAIL_JS) });
  return {
    terms: done('Terms & Conditions', `Terms of use for ${site}: adults only, an independent directory with affiliate links, no accounts and no billing on this site.`, [
      `<p><em>Last updated: ${UPDATED}</em></p>`,
      `<h2>1. What this site is</h2>`,
      `${site} is an independent directory and promotional website. It lists cam models and shows previews, images and video clips supplied by LiveJasmin / A.W. Empire. We do not run the live shows, we do not employ or represent the performers, we have no user accounts and we do not take payments. Prices, memberships, billing and the live chat itself belong to the platform you choose to join.`,
      `Some links, buttons and players are affiliate links. If you sign up or spend money on a partner platform after clicking one, we may earn a commission. It does not change what you pay.`,
      `<h2>2. Adults only</h2>`,
      `This site contains sexually explicit material. You may enter only if you are at least 18 years old (or the age of majority where you live, if higher) and viewing adult material is legal where you are. If either is not true, leave now. We do not knowingly allow minors to use this site.`,
      `<h2>3. Third parties</h2>`,
      `Partner platforms have their own terms, privacy policies and rules. We do not control their streams, performers, prices, refunds or support. Raise any problem with a show, an account or a payment directly with that platform.`,
      `<h2>4. No warranty</h2>`,
      `The site is provided as is. We do not promise it will always be available, complete or error-free, and live availability changes constantly. To the extent the law allows, we are not liable for loss arising from using the site or from third-party services reached through it. Nothing here limits liability that cannot lawfully be limited.`,
      `<h2>5. Acceptable use</h2>`,
      `Do not use the site to break the law, to try to reach minors, to disrupt it, or to copy it in bulk. Our own layout and text belong to us; performer names, images, clips and streams belong to the platform or rights holder, and you may not republish them except as the law or the rights holder allows. To report infringing material, see our <a href="/content-removal/">content removal page</a>.`,
      `<h2>6. Changes and contact</h2>`,
      `We may update these terms; the date above changes when we do, and continued use means you accept the new version. Questions: ${M}.`,
    ]),
    privacy: done('Privacy Policy', `Privacy policy for ${site}: no accounts, minimal browser storage, hosting logs, and what partner platforms collect.`, [
      `<p><em>Last updated: ${UPDATED}</em></p>`,
      `<h2>Who is responsible</h2>`,
      `The operator of ${site} is the data controller for the limited data described here. You can reach us at ${M}. ${site} has no accounts and no checkout, and it never asks for your name, card or password. LiveJasmin / A.W. Empire and any other partner platform you open are separate controllers for what you do on their services.`,
      `<h2>What we process</h2>`,
      `<ul><li><strong>Age confirmation.</strong> ${storage}</li><li><strong>Technical request data.</strong> Our hosting and security provider, Cloudflare, processes your IP address, request time, requested URL, referrer and browser type to deliver and protect the site. This is needed to run the service securely (legitimate interest).</li><li><strong>Country.</strong> ${geo}</li><li><strong>Email you send us.</strong> Your address and message are used only to answer you.</li></ul>`,
      `We do not sell personal data and we do not build advertising profiles. We do not use advertising cookies.`,
      `<h2>Third parties and cookies</h2>`,
      `Embedded players and links open LiveJasmin / A.W. Empire, which may set its own cookies and collect its own data under its own privacy policy. We do not control that. Cloudflare may use strictly necessary cookies or similar storage for security. You can clear cookies and site storage in your browser at any time; you will then be asked to confirm your age again. Some of these services may process data outside your country under standard contractual safeguards.`,
      `<h2>Retention</h2>`,
      `Browser storage lasts only as long as stated above. Emails are kept only as long as needed to handle your request or meet a legal duty. Hosting logs follow Cloudflare's own retention.`,
      `<h2>Your rights</h2>`,
      `If data protection law such as the GDPR applies, you may ask to access, correct or delete your personal data, or to restrict or object to its processing. Write to ${M}; we may need to verify who you are. You may also complain to your local data protection authority.`,
      `<h2>Children</h2>`,
      `This site is for adults only. If you believe a minor has sent us personal data, tell us and we will delete it.`,
    ]),
    s2257: done('18 U.S.C. 2257 Compliance Statement', `18 U.S.C. 2257 statement for ${site}: we are an affiliate directory, not a producer; records are kept by the content platform.`, [
      `<p><em>Last updated: ${UPDATED}</em></p>`,
      `${site} is an independent affiliate directory. It is not a studio and it is not the LiveJasmin platform.`,
      `We do not produce, film, direct or upload the sexually explicit material that appears on or through this site. We are neither a primary nor a secondary producer of it, and we do not hold the performer age-verification records that 18 U.S.C. § 2257, § 2257A and 28 C.F.R. Part 75 require of producers.`,
      `Live streams, clips and images shown or linked here are supplied by LiveJasmin / A.W. Empire through its official affiliate tools, feeds and embeds. The performers are independent broadcasters on that platform. The platform, as the producer, is responsible for verifying age and keeping the required records. Its own statement and custodian of records are published here: <a href="${LJ2257}" rel="nofollow noopener" target="_blank">LiveJasmin 18 U.S.C. 2257 Record-Keeping Requirements Compliance Statement</a>.`,
      `To the best of our knowledge every person shown was at least 18 years old when the material was created. We do not knowingly link to or promote content involving minors. If you think anything reachable through this site shows someone under 18, email ${M} with the page address and we will review it promptly, remove the listing where appropriate and notify the platform.`,
      `Nothing in this statement is meant to disclaim any legal duty that genuinely applies to us.`,
    ]),
    removal: done('Content Removal', `How to ask ${site} to remove a profile, image or video, or to report copyright or underage content.`, [
      `<p><em>Last updated: ${UPDATED}</em></p>`,
      `${site} is an independent directory. Streams, clips and most images come from LiveJasmin / A.W. Empire, so removing something here does not remove it from the platform; you may need to contact them as well.`,
      `<h2>Performers and privacy requests</h2>`,
      `If you are a performer, or act for one, and want a profile, image, clip or page removed from ${site}, email ${M} with the performer name as shown on the site, the page address, and a short explanation with enough detail for us to confirm who you are. We act on genuine requests promptly, and we also remove listings when a performer opts out through the platform.`,
      `<h2>Copyright notices</h2>`,
      `If you believe material on this site infringes your copyright, email ${M} with: your name and email; a description of the work; the exact page address(es); a statement that you believe in good faith the use is not authorized by the owner, its agent or the law; a statement that your notice is accurate and that you are the owner or authorized to act for the owner; and your typed signature. We may remove or disable a page, thumbnail or link, ask for more information, or point you to the platform that hosts the material. Knowingly false notices may be rejected.`,
      `<h2>Illegal or underage content</h2>`,
      `Report anything you believe is illegal, or any suspicion that a person shown is under 18, to ${M} with the page address. Reports about possible child sexual abuse material are treated as urgent.`,
    ]),
  };
};
module.exports.mailHtml = mailHtml;
