/**
 * IndexedDB Wrapper
 * 
 * Manages database connection and schema for the eReefs Data Extraction Tool.
 * Uses native IndexedDB API for maximum compatibility.
 * 
 * Schema:
 * - jobs: Stores job metadata and configuration
 * - chunks: Stores downloaded data chunks
 * - aggregations: Stores computed aggregation results
 */

const DB_NAME = 'ereefsExtractor';
const DB_VERSION = 1;

// Singleton database connection
let dbInstance = null;

/**
 * Open database connection
 * @returns {Promise<IDBDatabase>}
 */
export function openDatabase() {
    if (dbInstance) {
        return Promise.resolve(dbInstance);
    }

    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = () => {
            console.error('Failed to open database:', request.error);
            reject(new Error(`Database error: ${request.error}`));
        };

        request.onsuccess = () => {
            dbInstance = request.result;
            console.log('Database opened successfully');
            
            // Handle unexpected database closure
            dbInstance.onversionchange = () => {
                dbInstance.close();
                dbInstance = null;
                console.warn('Database version changed, connection closed');
            };

            resolve(dbInstance);
        };

        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            console.log(`Database upgrade from version ${event.oldVersion} to ${event.newVersion}`);

            // Clean up any existing stores (for fresh install or version upgrade)
            if (db.objectStoreNames.contains('jobs')) {
                db.deleteObjectStore('jobs');
            }
            if (db.objectStoreNames.contains('chunks')) {
                db.deleteObjectStore('chunks');
            }
            if (db.objectStoreNames.contains('aggregations')) {
                db.deleteObjectStore('aggregations');
            }

            // Create jobs store
            const jobsStore = db.createObjectStore('jobs', { keyPath: 'jobId' });
            jobsStore.createIndex('status', 'status', { unique: false });
            jobsStore.createIndex('createdTimestamp', 'createdTimestamp', { unique: false });
            console.log('Created jobs store');

            // Create chunks store
            const chunksStore = db.createObjectStore('chunks', { 
                keyPath: 'chunkId', 
                autoIncrement: true 
            });
            chunksStore.createIndex('jobId', 'jobId', { unique: false });
            chunksStore.createIndex('jobId_chunkIndex', ['jobId', 'chunkIndex'], { unique: true });
            console.log('Created chunks store');

            // Create aggregations store
            const aggregationsStore = db.createObjectStore('aggregations', {
                keyPath: 'aggregationId',
                autoIncrement: true
            });
            aggregationsStore.createIndex('jobId', 'jobId', { unique: false });
            aggregationsStore.createIndex('jobId_period', ['jobId', 'period'], { unique: true });
            console.log('Created aggregations store');
        };
    });
}

/**
 * Close database connection
 */
export function closeDatabase() {
    if (dbInstance) {
        dbInstance.close();
        dbInstance = null;
        console.log('Database closed');
    }
}

/**
 * Delete entire database (useful for testing/reset)
 * @returns {Promise<void>}
 */
export function deleteDatabase() {
    closeDatabase();

    return new Promise((resolve, reject) => {
        const request = indexedDB.deleteDatabase(DB_NAME);

        request.onerror = () => {
            reject(new Error(`Failed to delete database: ${request.error}`));
        };

        request.onsuccess = () => {
            console.log('Database deleted successfully');
            resolve();
        };

        request.onblocked = () => {
            console.warn('Database deletion blocked - close all tabs');
        };
    });
}

/**
 * Get database instance (opens if not already open)
 * @returns {Promise<IDBDatabase>}
 */
export async function getDatabase() {
    return openDatabase();
}

/**
 * Check storage quota
 * @returns {Promise<{usage: number, quota: number, percentUsed: number}>}
 */
export async function checkStorageQuota() {
    if (navigator.storage && navigator.storage.estimate) {
        const estimate = await navigator.storage.estimate();
        return {
            usage: estimate.usage || 0,
            quota: estimate.quota || 0,
            percentUsed: estimate.quota ? (estimate.usage / estimate.quota) * 100 : 0
        };
    }
    
    // Fallback if estimate API not available
    return {
        usage: 0,
        quota: 0,
        percentUsed: 0
    };
}

/**
 * Handle storage quota exceeded error
 * @param {Error} error
 * @returns {boolean} True if error is quota exceeded
 */
export function isQuotaExceededError(error) {
    return (
        error.name === 'QuotaExceededError' ||
        error.code === 22 ||
        error.code === 1014 ||
        // Webkit
        error.name === 'NS_ERROR_DOM_QUOTA_REACHED'
    );
}

/**
 * Format bytes to human-readable string
 * @param {number} bytes
 * @returns {string}
 */
export function formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

/**
 * Estimate size of stored data
 * @returns {Promise<{jobs: number, chunks: number, aggregations: number, total: number}>}
 */
export async function estimateStorageSize() {
    const db = await getDatabase();

    // Rough estimation by counting records and assuming average sizes
    const jobsCount = await countRecords(db, 'jobs');
    const chunksCount = await countRecords(db, 'chunks');
    const aggregationsCount = await countRecords(db, 'aggregations');

    // Rough estimates: job ~5KB, chunk ~100KB, aggregation ~50KB
    const jobsSize = jobsCount * 5 * 1024;
    const chunksSize = chunksCount * 100 * 1024;
    const aggregationsSize = aggregationsCount * 50 * 1024;

    return {
        jobs: jobsSize,
        chunks: chunksSize,
        aggregations: aggregationsSize,
        total: jobsSize + chunksSize + aggregationsSize
    };
}

/**
 * Count records in a store
 * @param {IDBDatabase} db
 * @param {string} storeName
 * @returns {Promise<number>}
 */
function countRecords(db, storeName) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        const request = store.count();

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}
