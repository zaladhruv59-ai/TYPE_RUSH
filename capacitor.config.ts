// Capacitor configuration for packaging TYPE RUSH as an Android app
// Run `npm run build && npx cap sync android` after adding @capacitor/core and @capacitor/android.
const config = {
  appId: 'com.typerush.championship',
  appName: 'TYPE RUSH',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#17191D',
    allowMixedContent: false,
  },
  plugins: {
    Keyboard: {
      resize: 'body',
      resizeOnFullScreen: true,
    },
  },
};

export default config;
