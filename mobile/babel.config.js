module.exports = function (api) {
  api.cache(true);
  return {
    // SDK 54 serves web bundles as scripts. Zustand's ESM build reads import.meta.
    presets: [['babel-preset-expo', { unstable_transformImportMeta: true }]],
  };
};
