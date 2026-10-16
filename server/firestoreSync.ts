import { initializeApp, getApps } from 'firebase/app';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  getDocs,
  collection,
  writeBatch
} from 'firebase/firestore';
import type { Firestore } from 'firebase/firestore';
import fs from 'fs';
import path from 'path';

let app: any = null;
let firestoreDb: Firestore | null = null;

export function initFirebase(): Firestore | null {
  if (firestoreDb) return firestoreDb;

  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) {
      console.warn('[Firebase] firebase-applet-config.json not found');
      return null;
    }

    const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    if (!config.apiKey || !config.projectId) {
      console.warn('[Firebase] Incomplete config');
      return null;
    }

    if (getApps().length === 0) {
      app = initializeApp({
        apiKey: config.apiKey,
        authDomain: config.authDomain,
        projectId: config.projectId,
        storageBucket: config.storageBucket,
        messagingSenderId: config.messagingSenderId,
        appId: config.appId
      });
    } else {
      app = getApps()[0];
    }

    const databaseId = config.firestoreDatabaseId || '(default)';
    firestoreDb = getFirestore(app, databaseId);
    console.log(`[Firebase] Initialized Firestore connected to database: ${databaseId}`);
    return firestoreDb;
  } catch (err) {
    console.error('[Firebase] Failed to initialize Firebase:', err);
    return null;
  }
}

// Write a single document immediately to Firestore
export async function syncEntityToCloud(collectionName: string, id: string, data: any): Promise<boolean> {
  const db = initFirebase();
  if (!db || !id) return false;

  try {
    const clean = JSON.parse(JSON.stringify(data));
    const docRef = doc(db, collectionName, id);
    await setDoc(docRef, clean, { merge: true });
    return true;
  } catch (err) {
    console.warn(`[Firebase] Failed to sync ${collectionName}/${id}:`, err);
    return false;
  }
}

// Delete a single document immediately from Firestore
export async function deleteEntityFromCloud(collectionName: string, id: string): Promise<boolean> {
  const db = initFirebase();
  if (!db || !id) return false;

  try {
    const docRef = doc(db, collectionName, id);
    await deleteDoc(docRef);
    return true;
  } catch (err) {
    console.warn(`[Firebase] Failed to delete ${collectionName}/${id}:`, err);
    return false;
  }
}

// Helper: sync a collection in batches of 450 docs max
async function syncCollectionBatch(db: Firestore, collectionName: string, items: any[]): Promise<void> {
  if (!items || items.length === 0) return;

  // Process in chunks of 450 (Firestore batch limit is 500)
  const chunkSize = 450;
  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const item of chunk) {
      if (item && item.id) {
        batch.set(doc(db, collectionName, item.id), item, { merge: true });
      }
    }
    await batch.commit();
  }
}

// Full sync of all platform collections to Cloud Firestore
export async function syncDatabaseToCloud(allData: any): Promise<boolean> {
  const db = initFirebase();
  if (!db) return false;

  try {
    const cleanData = JSON.parse(JSON.stringify(allData));

    // 1. Sync config docs
    if (cleanData.settings) {
      await setDoc(doc(db, 'settings', 'config'), cleanData.settings, { merge: true });
    }
    if (cleanData.security) {
      await setDoc(doc(db, 'security', 'config'), cleanData.security, { merge: true });
    }

    // 2. Sync individual collection documents in batches
    // NOTE: We no longer write the full snapshot to platform_data/main_state
    // because it can exceed Firestore's 1MB document size limit.
    const collectionsToSync: Array<{ name: string; items: any[] }> = [
      { name: 'students', items: cleanData.students || [] },
      { name: 'courses', items: cleanData.courses || [] },
      { name: 'modules', items: cleanData.modules || [] },
      { name: 'lessons', items: cleanData.lessons || [] },
      { name: 'exams', items: cleanData.exams || [] },
      { name: 'questions', items: cleanData.questions || [] },
      { name: 'exam_attempts', items: cleanData.exam_attempts || [] },
      { name: 'announcements', items: cleanData.announcements || [] },
      { name: 'uploaded_files', items: cleanData.uploaded_files || [] },
      { name: 'lesson_progress', items: cleanData.lesson_progress || [] }
    ];

    for (const col of collectionsToSync) {
      await syncCollectionBatch(db, col.name, col.items);
    }

    // 3. Write a lightweight "sync marker" so we know Firestore has been populated
    await setDoc(doc(db, 'platform_data', 'sync_marker'), {
      last_synced_at: new Date().toISOString(),
      courses_count: (cleanData.courses || []).length,
      lessons_count: (cleanData.lessons || []).length,
      students_count: (cleanData.students || []).length,
    }, { merge: true });

    console.log('[Firebase] Successfully synced full database to Cloud Firestore');
    return true;
  } catch (err) {
    console.warn('[Firebase] Sync to Firestore warning:', err);
    return false;
  }
}

// Pull all data from Firestore collections
export async function pullDatabaseFromCloud(): Promise<any | null> {
  const db = initFirebase();
  if (!db) return null;

  try {
    // Pull all collections in parallel
    const [
      studentsSnap,
      coursesSnap,
      modulesSnap,
      lessonsSnap,
      examsSnap,
      questionsSnap,
      attemptsSnap,
      announcementsSnap,
      filesSnap,
      progressSnap,
      settingsSnap,
      securitySnap,
      syncMarkerSnap
    ] = await Promise.all([
      getDocs(collection(db, 'students')),
      getDocs(collection(db, 'courses')),
      getDocs(collection(db, 'modules')),
      getDocs(collection(db, 'lessons')),
      getDocs(collection(db, 'exams')),
      getDocs(collection(db, 'questions')),
      getDocs(collection(db, 'exam_attempts')),
      getDocs(collection(db, 'announcements')),
      getDocs(collection(db, 'uploaded_files')),
      getDocs(collection(db, 'lesson_progress')),
      getDoc(doc(db, 'settings', 'config')),
      getDoc(doc(db, 'security', 'config')),
      getDoc(doc(db, 'platform_data', 'sync_marker'))
    ]);

    // Consider data valid if: sync_marker exists OR any collection has data
    const hasSyncMarker = syncMarkerSnap.exists();
    const hasAnyDocs =
      hasSyncMarker ||
      !studentsSnap.empty ||
      !coursesSnap.empty ||
      !modulesSnap.empty ||
      !lessonsSnap.empty ||
      !examsSnap.empty ||
      !questionsSnap.empty ||
      !announcementsSnap.empty;

    if (hasAnyDocs) {
      const students: any[] = [];
      studentsSnap.forEach(d => students.push(d.data()));

      const courses: any[] = [];
      coursesSnap.forEach(d => courses.push(d.data()));

      const modules: any[] = [];
      modulesSnap.forEach(d => modules.push(d.data()));

      const lessons: any[] = [];
      lessonsSnap.forEach(d => lessons.push(d.data()));

      const exams: any[] = [];
      examsSnap.forEach(d => exams.push(d.data()));

      const questions: any[] = [];
      questionsSnap.forEach(d => questions.push(d.data()));

      const exam_attempts: any[] = [];
      attemptsSnap.forEach(d => exam_attempts.push(d.data()));

      const announcements: any[] = [];
      announcementsSnap.forEach(d => announcements.push(d.data()));

      const uploaded_files: any[] = [];
      filesSnap.forEach(d => uploaded_files.push(d.data()));

      const lesson_progress: any[] = [];
      progressSnap.forEach(d => lesson_progress.push(d.data()));

      const settings = settingsSnap.exists() ? settingsSnap.data() : null;
      const security = securitySnap.exists() ? securitySnap.data() : null;

      console.log(
        `[Firebase] Retrieved from Cloud Firestore: ` +
        `${students.length} students, ${courses.length} courses, ` +
        `${lessons.length} lessons, ${modules.length} modules, ` +
        `${exams.length} exams, ${questions.length} questions.`
      );

      return {
        settings,
        security,
        students,
        courses,
        modules,
        lessons,
        exams,
        questions,
        exam_attempts,
        announcements,
        uploaded_files,
        lesson_progress
      };
    }

    console.log('[Firebase] No data found in Cloud Firestore, starting fresh.');
    return null;
  } catch (err) {
    console.warn('[Firebase] Could not pull from Firestore (using local fallback):', err);
    return null;
  }
}
