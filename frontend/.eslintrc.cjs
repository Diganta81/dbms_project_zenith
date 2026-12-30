module.exports = {
  root: true,
  env: { browser: true, es2020: true },
  extends: [
    'eslint:recommended',
    'plugin:react/recommended',
    'plugin:react/jsx-runtime',
    'plugin:react-hooks/recommended',
  ],
  ignorePatterns: [
    'dist',
    '.eslintrc.cjs',
    // Old pages that no other file uses.
    ...[
      'category_bar', 'createProduct', 'customer_profile', 'delete_product',
      'details', 'discounted_slider', 'searchResults', 'shopLogin', 'shopPage',
      'showProduct', 'show_review', 'slider', 'subcategories_window',
      'subcategory', 'userDropDown',
    ].map((name) => `src/components/${name}.jsx`),
  ],
  parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
  settings: { react: { version: '18.2' } },
  plugins: ['react-refresh'],
  rules: {
    'react/prop-types': 'off', // the project does not use prop types
    'react-refresh/only-export-components': [
      'warn',
      { allowConstantExport: true },
    ],
  },
}
