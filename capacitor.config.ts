// Capacitor configuration for packaging PYCODE AI as an Android APK.
// Install @capacitor/core, @capacitor/cli, and @capacitor/android locally before running `npx cap add android`.
// Replace server.url with your final published HTTPS domain so server-side /api/* routes stay secure
// and no API keys are ever bundled into the APK.
const config = {
  appId: 'in.co.pycodeaisolutions.pycodeai',
  appName: 'PYCODE AI',
  webDir: 'dist',
  server: {
    url: 'https://ais-pre-x2dfmcpaqieujeyuja45qo-801921680928.asia-southeast1.run.app',
    cleartext: false,
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#090d18',
    allowMixedContent: false,
  },
};

export default config;
