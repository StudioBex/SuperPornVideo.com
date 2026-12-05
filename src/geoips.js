'use strict';
// One representative IP per country (verified with a GeoIP lookup). The AWE Video API filters its list by the visitor's
// country (`clientIp`), so scanning the list with these IPs tells us which videos are NOT available there.
module.exports = {
  US: '8.8.8.8', RO: '86.120.1.1', RU: '77.88.8.8', CO: '186.80.1.1', UA: '194.44.1.1', BY: '93.84.1.1',
  KZ: '5.34.1.1', PH: '112.198.1.1', MD: '178.168.1.1',
};
