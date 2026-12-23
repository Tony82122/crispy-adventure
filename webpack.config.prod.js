const { merge } = require('webpack-merge');
const common = require('./webpack.common.js');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyPlugin = require('copy-webpack-plugin');

module.exports = merge(common, {
  mode: 'production',
  plugins: [
    new HtmlWebpackPlugin({
      template: './index.html',
    }),
    new CopyPlugin({
      patterns: [
        { from: 'img', to: 'img' },
        { from: 'css', to: 'css' },
        { from: 'js/huffman.js', to: 'js/huffman.js' },
        { from: 'hash-table.html', to: 'hash-table.html' },
        { from: 'js/hash-table.js', to: 'js/hash-table.js' },
        { from: 'tree-checker.html', to: 'tree-checker.html' },
        { from: 'js/tree-checker.js', to: 'js/tree-checker.js' },
        { from: 'asymptotic.html', to: 'asymptotic.html' },
        { from: 'js/asymptotic.js', to: 'js/asymptotic.js' },
        { from: 'quick-sort.html', to: 'quick-sort.html' },
        { from: 'js/quick-sort.js', to: 'js/quick-sort.js' },
        { from: 'js/vendor', to: 'js/vendor' },
        { from: 'icon.svg', to: 'icon.svg' },
        { from: 'favicon.ico', to: 'favicon.ico' },
        { from: 'robots.txt', to: 'robots.txt' },
        { from: 'icon.png', to: 'icon.png' },
        { from: '404.html', to: '404.html' },
        { from: 'site.webmanifest', to: 'site.webmanifest' },
      ],
    }),
  ],
});
