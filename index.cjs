// CommonJS bootstrapper for pkg: require() will load this file, which dynamically imports the ESM server.
(async function () {
  try {
    await import('./server.js');
  } catch (err) {
    console.error('Failed to start server (CJS bootstrap):', err);
    process.exit(1);
  }
})();
