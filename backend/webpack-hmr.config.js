// webpack-hmr.config.js
// Hot Module Replacement config for NestJS CLI.
// Referenced from: https://docs.nestjs.com/recipes/hot-reload
//
// Usage (via package.json start:dev):
//   nest build --webpack --webpackPath webpack-hmr.config.js --watch

const nodeExternals = require('webpack-node-externals');
const { RunScriptWebpackPlugin } = require('run-script-webpack-plugin');

module.exports = function (options, webpack) {
  return {
    ...options,
    entry: ['webpack/hot/poll?100', options.entry],
    externals: [
      nodeExternals({
        // Allow webpack HMR polling module through the externals filter
        allowlist: ['webpack/hot/poll?100'],
      }),
    ],
    plugins: [
      ...options.plugins,
      new webpack.HotModuleReplacementPlugin(),
      new webpack.WatchIgnorePlugin({
        // Ignore compiled JS and declaration files to avoid re-trigger loops
        paths: [/\.js$/, /\.d\.ts$/],
      }),
      new RunScriptWebpackPlugin({
        name: options.output.filename,
        autoRestart: false,
      }),
    ],
  };
};
