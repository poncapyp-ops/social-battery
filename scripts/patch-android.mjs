import fs from 'node:fs';

const mp = 'android/app/src/main/AndroidManifest.xml';
let m = fs.readFileSync(mp, 'utf8');
const perms = [
  'android.permission.VIBRATE',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.WAKE_LOCK',
  'android.permission.SCHEDULE_EXACT_ALARM'
];
for (const p of perms) {
  if (!m.includes(p)) m = m.replace('</manifest>', `    <uses-permission android:name="${p}" />\n</manifest>`);
}
fs.writeFileSync(mp, m);
console.log('razresheniya dobavleny');

const gp = 'android/app/build.gradle';
let g = fs.readFileSync(gp, 'utf8');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const code = process.env.GITHUB_RUN_NUMBER || '1';
g = g.replace(/versionCode\s+\d+/, 'versionCode ' + code)
     .replace(/versionName\s+"[^"]*"/, 'versionName "' + pkg.version + '"');

if (process.env.HAS_KEY === 'true') {
  g += `
android {
    signingConfigs {
        release {
            storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))
            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ANDROID_KEY_ALIAS")
            keyPassword System.getenv("ANDROID_KEY_PASSWORD")
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
        }
    }
}
`;
  console.log('podpis nastroena');
} else {
  console.log('klyucha net - sobiraem debug APK');
}
fs.writeFileSync(gp, g);
console.log('versiya:', pkg.version, code);
