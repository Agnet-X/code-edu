/**
 * sync-to-firebase.mjs
 * 
 * سكريبت يرفع البيانات المحلية (db.json) إلى Firebase Firestore مباشرة
 * استخدام: node scripts/sync-to-firebase.mjs
 */

import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, collection, writeBatch } from 'firebase/firestore';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// Load Firebase config
const configPath = path.resolve(rootDir, 'firebase-applet-config.json');
if (!fs.existsSync(configPath)) {
  console.error('❌ لا يوجد ملف firebase-applet-config.json');
  process.exit(1);
}

const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
console.log(`🔧 Firebase Project: ${config.projectId}`);
console.log(`🔧 Database: ${config.firestoreDatabaseId || '(default)'}`);

// Load local database
const dbPath = path.resolve(rootDir, 'data', 'db.json');
if (!fs.existsSync(dbPath)) {
  console.error('❌ لا يوجد ملف data/db.json');
  process.exit(1);
}

const localDb = JSON.parse(fs.readFileSync(dbPath, 'utf-8'));

const stats = {
  courses: localDb.courses?.length || 0,
  modules: localDb.modules?.length || 0,
  lessons: localDb.lessons?.length || 0,
  students: localDb.students?.length || 0,
  exams: localDb.exams?.length || 0,
  questions: localDb.questions?.length || 0,
  announcements: localDb.announcements?.length || 0,
};

console.log('\n📊 البيانات المحلية:');
Object.entries(stats).forEach(([k, v]) => console.log(`   ${k}: ${v} عنصر`));

// Initialize Firebase
const app = initializeApp({
  apiKey: config.apiKey,
  authDomain: config.authDomain,
  projectId: config.projectId,
  storageBucket: config.storageBucket,
  messagingSenderId: config.messagingSenderId,
  appId: config.appId
});

const databaseId = config.firestoreDatabaseId || '(default)';
const db = getFirestore(app, databaseId);

async function syncCollection(collectionName, items) {
  if (!items || items.length === 0) {
    console.log(`   ⏭️  ${collectionName}: فارغ، تم التخطي`);
    return;
  }

  const chunkSize = 450;
  let synced = 0;
  
  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    
    for (const item of chunk) {
      if (item && item.id) {
        const clean = JSON.parse(JSON.stringify(item));
        batch.set(doc(db, collectionName, item.id), clean, { merge: true });
        synced++;
      }
    }
    
    await batch.commit();
  }
  
  console.log(`   ✅ ${collectionName}: ${synced} عنصر تم رفعه`);
}

async function main() {
  console.log('\n🚀 بدء المزامنة مع Firebase...\n');

  try {
    // Sync settings
    if (localDb.settings) {
      const cleanSettings = JSON.parse(JSON.stringify(localDb.settings));
      await setDoc(doc(db, 'settings', 'config'), cleanSettings, { merge: true });
      console.log('   ✅ settings: تم رفع الإعدادات');
    }

    // Sync security (without sensitive hashes being visible in logs)
    if (localDb.security) {
      const cleanSecurity = JSON.parse(JSON.stringify(localDb.security));
      await setDoc(doc(db, 'security', 'config'), cleanSecurity, { merge: true });
      console.log('   ✅ security: تم رفع إعدادات الأمان');
    }

    // Sync all collections
    await syncCollection('students', localDb.students);
    await syncCollection('courses', localDb.courses);
    await syncCollection('modules', localDb.modules);
    await syncCollection('lessons', localDb.lessons);
    await syncCollection('exams', localDb.exams);
    await syncCollection('questions', localDb.questions);
    await syncCollection('exam_attempts', localDb.exam_attempts);
    await syncCollection('announcements', localDb.announcements);
    await syncCollection('lesson_progress', localDb.lesson_progress);
    await syncCollection('uploaded_files', localDb.uploaded_files);

    // Write sync marker
    await setDoc(doc(db, 'platform_data', 'sync_marker'), {
      last_synced_at: new Date().toISOString(),
      courses_count: stats.courses,
      lessons_count: stats.lessons,
      students_count: stats.students,
      synced_by: 'manual-script'
    }, { merge: true });

    console.log('\n🎉 تمت المزامنة بنجاح!');
    console.log('✅ جميع البيانات موجودة الآن في Firebase Firestore');
    console.log('✅ الطلاب سيجدون الدروس والكورسات عند الدخول الآن\n');
    
    process.exit(0);
  } catch (err) {
    console.error('\n❌ خطأ أثناء المزامنة:', err.message);
    console.error(err);
    process.exit(1);
  }
}

main();
