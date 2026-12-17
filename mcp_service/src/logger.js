const { format } = require('util');

function info(...args) {
  console.error('[INFO]', new Date().toISOString(), format(...args));
}
function error(...args) {
  console.error('[ERROR]', new Date().toISOString(), format(...args));
}

module.exports = { info, error };
