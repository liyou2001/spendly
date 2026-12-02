// Runs at the start of every EAS build (the eas-build-pre-install script in package.json).
// EXPO_PUBLIC_* values are baked into the app when it's bundled, and the git-ignored .env files
// never reach the build machine, so they have to be set as EAS environment variables (README,
// "App Store build"). Without them the app would build fine and then crash on launch; this
// stops the build instead.
const required = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'];
// The app runs without these, with the feature that needs each one switched off.
const optional = ['EXPO_PUBLIC_PAY_PAGE_URL', 'EXPO_PUBLIC_RECEIPTS_EMAIL'];

const missing = required.filter((name) => !process.env[name]);
for (const name of optional) {
  if (!process.env[name]) console.warn(`Warning: ${name} isn't set for this build.`);
}
if (missing.length > 0) {
  console.error(
    `This build has no ${missing.join(' or ')}. Copy the app's settings to EAS first:\n` +
      '  npx eas-cli@latest env:push production --path .env.prod\n' +
      'See the README, "App Store build".',
  );
  process.exit(1);
}
console.log('Build environment looks complete.');
