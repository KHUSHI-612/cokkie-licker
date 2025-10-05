const path = require('path');

module.exports = {
  mode: 'production',
  entry: {
    background: './dist-extension/background.js',
    popup: './popup.js',
    octokit: './src/octokit-entry.js'
  },
  output: {
    filename: '[name].bundle.js',
    path: path.resolve(__dirname, 'dist-extension'),
    library: '[name]',
    libraryTarget: 'window'
  },
  target: 'webworker', // For service worker environment
  optimization: {
    minimize: false, // Disable minification to help with debugging
    usedExports: false // Disable tree shaking to avoid eval issues
  },
  module: {
    rules: [
      {
        test: /\.js$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-env'],
          },
        },
      },
    ],
  },
  resolve: {
    fallback: {
      "buffer": require.resolve("buffer/"),
      "stream": require.resolve("stream-browserify"),
      "util": require.resolve("util/"),
      "assert": require.resolve("assert/"),
      "crypto": require.resolve("crypto-browserify"),
      "http": require.resolve("stream-http"),
      "https": require.resolve("https-browserify"),
      "os": require.resolve("os-browserify/browser"),
      "url": require.resolve("url/")
    }
  }
};
