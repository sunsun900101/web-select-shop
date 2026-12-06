/** Deploy as a Web app after setting SPREADSHEET_ID and ALLOWED_ORIGINS (JSON array).
 * parentOrigin is a routing hint, NOT proof of the caller's origin or identity.
 * Public forms require server validation and limits even with an origin allowlist.
 */
function validateContact(e, origins, now) {
  if (!e || !e.postData || e.postData.length > 20000 || !/^application\/x-www-form-urlencoded(?:;|$)/i.test(e.postData.type)) throw new Error('invalid');
  const allowed = ['name','phone','email','message','requestId','parentOrigin','website','consent','startedAt'];
  const p = e.parameter || {};
  Object.keys(e.parameters || {}).forEach(key => {
    if (allowed.indexOf(key) < 0 || e.parameters[key].length !== 1) throw new Error('invalid');
  });
  const lengths = {name:80, phone:30, email:254, message:3000};
  const clean = {};
  Object.keys(lengths).forEach(key => {
    if (typeof p[key] !== 'string' || p[key].length > lengths[key] || !p[key].trim() || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(p[key])) throw new Error('invalid');
    clean[key] = p[key].trim();
  });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email) || !/^[0-9+() -]{8,30}$/.test(clean.phone)) throw new Error('invalid');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(p.requestId || '')) throw new Error('invalid');
  if (origins.indexOf(p.parentOrigin) < 0 || p.website || p.consent !== 'yes') throw new Error('invalid');
  const age = now - Number(p.startedAt);
  if (!Number.isFinite(age) || age < 2000 || age > 86400000) throw new Error('invalid');
  return Object.assign(clean, { requestId: p.requestId, origin: p.parentOrigin });
}
function sheetText(value) { return "'" + String(value); } // Preserve text; neutralize spreadsheet formulas.
function contactReply(origin, requestId, success) {
  const payload = JSON.stringify({source:'contact',requestId:requestId,success:success}).replace(/</g,'\\u003c');
  const target = JSON.stringify(origin).replace(/</g,'\\u003c');
  return HtmlService.createHtmlOutput('<!doctype html><meta charset="utf-8"><script>window.top.postMessage('+payload+','+target+');</script>')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
function doPost(e) {
  const props = PropertiesService.getScriptProperties();
  let origins;
  try { origins = JSON.parse(props.getProperty('ALLOWED_ORIGINS') || '[]'); } catch (_) { origins = []; }
  if (!Array.isArray(origins)) origins = [];
  const origin = e && e.parameter && e.parameter.parentOrigin;
  const id = e && e.parameter && e.parameter.requestId;
  // Never reflect arbitrary origins or invalid IDs into executable output.
  if (origins.indexOf(origin) < 0 || !/^[0-9a-f-]{36}$/i.test(id || '')) return HtmlService.createHtmlOutput('Invalid request');
  const lock = LockService.getScriptLock();
  try {
    const data = validateContact(e, origins, Date.now());
    if (!lock.tryLock(10000)) return contactReply(origin,id,false);
    const sheet = SpreadsheetApp.openById(props.getProperty('SPREADSHEET_ID')).getSheetByName('Contact');
    if (!sheet) throw new Error('configuration');
    const hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
      JSON.stringify([data.name,data.phone,data.email,data.message])));
    const last = sheet.getLastRow();
    if (last > 1) {
      const match = sheet.getRange(2,1,last-1,1).createTextFinder(id).matchEntireCell(true).findNext();
      if (match) return contactReply(origin,id,sheet.getRange(match.getRow(),7).getValue() === hash);
    }
    // Hard global cap limits automated abuse. Origin/timing/honeypot are not authentication.
    const hour = String(Math.floor(Date.now()/3600000));
    const count = props.getProperty('CONTACT_HOUR') === hour ? Number(props.getProperty('CONTACT_COUNT') || 0) : 0;
    if (!Number.isFinite(count) || count >= 30) return contactReply(origin,id,false);
    props.setProperties({CONTACT_HOUR:hour,CONTACT_COUNT:String(count+1)});
    sheet.appendRow([id,new Date().toISOString(),sheetText(data.name),sheetText(data.phone),sheetText(data.email),sheetText(data.message),hash]);
    SpreadsheetApp.flush();
    return contactReply(origin,id,true);
  } catch (_) {
    return contactReply(origin,id,false); // No personal information or internal errors in the response/logs.
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}
