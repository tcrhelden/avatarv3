// Bootstrapper to import the ESM server entry for pkg bundling
(async () => {
  try {
    await import('./server.js');
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
})();
