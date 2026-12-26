/**
 * Browser-local file storage for demo onboarding documents.
 * Metadata lives in localStorage; larger binary content lives in IndexedDB.
 */

const DB_NAME = 'yogyata_demo_files';
const STORE_NAME = 'documents';
const DB_VERSION = 1;

interface StoredDocument {
  id: string;
  blob: Blob;
  name: string;
  type: string;
  size: number;
}

export interface LoadedDocument {
  blob: Blob;
  name: string;
  type: string;
  size: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('This browser does not support local document storage.'));
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Could not open the local document store.'));
    });
  }
  return dbPromise;
}

export async function saveDocument(id: string, file: File): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const record: StoredDocument = {
      id,
      blob: file,
      name: file.name,
      type: file.type,
      size: file.size,
    };
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Could not save the document.'));
    tx.onabort = () => reject(tx.error ?? new Error('Saving the document was cancelled.'));
  });
}

export async function loadDocument(id: string): Promise<LoadedDocument | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).get(id);
    request.onsuccess = () => {
      const result = request.result as StoredDocument | undefined;
      resolve(result ? { blob: result.blob, name: result.name, type: result.type, size: result.size } : null);
    };
    request.onerror = () => reject(request.error ?? new Error('Could not load the document.'));
  });
}

export async function deleteDocument(id: string): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Could not remove the document.'));
  });
}
