const { customAlphabet } = require('nanoid');

const nanoid = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 8);

function generateReferralCode() {
  return `NX${nanoid()}`;
}

module.exports = { generateReferralCode };
