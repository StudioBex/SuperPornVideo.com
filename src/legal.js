'use strict';
// Legal page texts. PLACEHOLDERS: have them reviewed by a lawyer before the site is made public.
module.exports = (s, mail) => ({
  'content-removal': { title: 'Content Removal', body: [
    `[PLACEHOLDER - have this text reviewed by a lawyer before launch.]`,
    `If you are a performer or rights holder and want a video, profile or image removed from ${s}, email ${mail} with the performer name, the page URL and proof of identity or ownership. We will act promptly. Video and live-cam content is supplied by LiveJasmin / A.W. Empire; removal requests are also honoured when a performer opts out through that platform.`,
    `If you find content on this site that is a violation of copyrights or trademarks, or that you feel is an invasion of your privacy, harassment or inappropriate, please contact us at the address above.`] },
  '18-usc-2257': { title: '18 U.S.C. 2257 Record-Keeping Requirements Compliance Statement', body: [
    `[PLACEHOLDER - have this text reviewed by a lawyer before launch.]`,
    `${s} does not produce, host or store any sexually explicit images or video. All videos, live streams and images shown or linked from this website are provided by third-party operators (LiveJasmin / A.W. Empire) who are responsible for age verification and for maintaining the records required by 18 U.S.C. 2257 and 28 C.F.R. 75.`,
    `Records custodian: [COMPANY NAME], [STREET ADDRESS, CITY, COUNTRY]. Contact: ${mail}.`] },
  'privacy-policy': { title: 'Privacy Policy', body: [
    `[PLACEHOLDER - adapt to your jurisdiction (GDPR if you target the EU) and have it reviewed before launch.]`,
    `${s} is a static website. We do not require an account and we do not collect personal data ourselves. We store an age-confirmation cookie (age18, 24 hours) and localStorage "cookies-ok" to remember that you confirmed you are an adult and closed the cookie notice.`,
    `Video players and "Watch live" buttons load or open third-party services (LiveJasmin / A.W. Empire) that have their own privacy policies and cookies. To show only content that is available in your country we read your country code from Cloudflare (/cdn-cgi/trace) in your browser. Our hosting provider (Cloudflare) processes technical request data such as IP address to deliver the site.`,
    `Contact: ${mail}.`] },
  terms: { title: 'Terms & Conditions', body: [
    `[PLACEHOLDER - have this text reviewed by a lawyer before launch.]`,
    `By using ${s} you confirm that you are at least 18 years old (or the age of majority in your jurisdiction) and that viewing adult material is legal where you live.`,
    `${s} is a directory only. Content, streams, prices and billing are provided by third parties. We are not responsible for third-party sites. Links on this site may be affiliate links.`,
    `Contact: ${mail}.`] },
});
