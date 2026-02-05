/**
 * storage.js
 * IndexedDB operations for job and chunk persistence
 */

const DB_NAME = 'ereefs-extract-poc';
const DB_VERSION = 1;
const JOBS_STORE = 'jobs';
const CHUNKS_STORE = 'chunks';

let db = null;

/**
 * Initialize IndexedDB connection
 * @returns {Promise<IDBDatabase>}
 */
async function initDatabase() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        
        request.onerror = () => {
            console.error('[Storage] Failed to open database:', request.error);
            reject(request.error);
        };
        
        request.onsuccess = () => {
            db = request.result;
            console.log('[Storage] Database opened successfully');
            resolve(db);
        };
        
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            console.log('[Storage] Database upgrade needed, creating stores');
            
            // Create jobs store
            if (!db.objectStoreNames.contains(JOBS_STORE)) {
                const jobsStore = db.createObjectStore(JOBS_STORE, { keyPath: 'jobId' });
                console.log('[Storage] Created jobs store');
            }
            
            // Create chunks store with jobId index
            if (!db.objectStoreNames.contains(CHUNKS_STORE)) {
                const chunksStore = db.createObjectStore(CHUNKS_STORE, { keyPath: 'id' });
                chunksStore.createIndex('jobId', 'jobId', { unique: false });
                console.log('[Storage] Created chunks store with jobId index');
            }
        };
    });
}

/**
 * Create a new job record
 * @param {Object} jobData - Job configuration
 * @returns {Promise<string>} - Job ID
 */
async function createJob(jobData) {
    const jobId = crypto.randomUUID();
    const job = {
        jobId,
        ...jobData,
        createdAt: Date.now(),
        completedAt: null
    };
    
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([JOBS_STORE], 'readwrite');
        const store = transaction.objectStore(JOBS_STORE);
        const request = store.add(job);
        
        request.onsuccess = () => {
            console.log('[Storage] Created job:', jobId);
            resolve(jobId);
        };
        
        request.onerror = () => {
            console.error('[Storage] Failed to create job:', request.error);
            reject(request.error);
        };
    });
}

/**
 * Get a job by ID
 * @param {string} jobId
 * @returns {Promise<Object|null>}
 */
async function getJob(jobId) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([JOBS_STORE], 'readonly');
        const store = transaction.objectStore(JOBS_STORE);
        const request = store.get(jobId);
        
        request.onsuccess = () => {
            resolve(request.result || null);
        };
        
        request.onerror = () => {
            console.error('[Storage] Failed to get job:', request.error);
            reject(request.error);
        };
    });
}

/**
 * Update job status
 * @param {string} jobId
 * @param {string} status - 'in-progress' | 'complete' | 'cancelled'
 * @returns {Promise<void>}
 */
async function updateJobStatus(jobId, status) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([JOBS_STORE], 'readwrite');
        const store = transaction.objectStore(JOBS_STORE);
        const getRequest = store.get(jobId);
        
        getRequest.onsuccess = () => {
            const job = getRequest.result;
            if (!job) {
                reject(new Error('Job not found'));
                return;
            }
            
            job.status = status;
            if (status === 'complete') {
                job.completedAt = Date.now();
            }
            
            const updateRequest = store.put(job);
            
            updateRequest.onsuccess = () => {
                console.log('[Storage] Updated job status:', jobId, status);
                resolve();
            };
            
            updateRequest.onerror = () => {
                console.error('[Storage] Failed to update job status:', updateRequest.error);
                reject(updateRequest.error);
            };
        };
        
        getRequest.onerror = () => {
            console.error('[Storage] Failed to get job for update:', getRequest.error);
            reject(getRequest.error);
        };
    });
}

/**
 * Get all incomplete jobs
 * @returns {Promise<Array<Object>>}
 */
async function getIncompleteJobs() {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([JOBS_STORE], 'readonly');
        const store = transaction.objectStore(JOBS_STORE);
        const request = store.getAll();
        
        request.onsuccess = () => {
            const jobs = request.result || [];
            const incomplete = jobs.filter(job => job.status === 'in-progress');
            console.log('[Storage] Found', incomplete.length, 'incomplete jobs');
            resolve(incomplete);
        };
        
        request.onerror = () => {
            console.error('[Storage] Failed to get incomplete jobs:', request.error);
            reject(request.error);
        };
    });
}

/**
 * Delete a job
 * @param {string} jobId
 * @returns {Promise<void>}
 */
async function deleteJob(jobId) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([JOBS_STORE], 'readwrite');
        const store = transaction.objectStore(JOBS_STORE);
        const request = store.delete(jobId);
        
        request.onsuccess = () => {
            console.log('[Storage] Deleted job:', jobId);
            resolve();
        };
        
        request.onerror = () => {
            console.error('[Storage] Failed to delete job:', request.error);
            reject(request.error);
        };
    });
}

/**
 * Save a chunk
 * @param {Object} chunkData
 * @returns {Promise<void>}
 */
async function saveChunk(chunkData) {
    return new Promise((resolve, reject) => {
        const chunk = {
            ...chunkData,
            downloadedAt: Date.now()
        };
        
        const transaction = db.transaction([CHUNKS_STORE], 'readwrite');
        const store = transaction.objectStore(CHUNKS_STORE);
        const request = store.put(chunk);
        
        request.onsuccess = () => {
            console.log('[Storage] Saved chunk:', chunk.id);
            resolve();
        };
        
        request.onerror = () => {
            console.error('[Storage] Failed to save chunk:', request.error);
            reject(request.error);
        };
    });
}

/**
 * Get all chunks for a job
 * @param {string} jobId
 * @returns {Promise<Array<Object>>}
 */
async function getChunksForJob(jobId) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([CHUNKS_STORE], 'readonly');
        const store = transaction.objectStore(CHUNKS_STORE);
        const index = store.index('jobId');
        const request = index.getAll(jobId);
        
        request.onsuccess = () => {
            const chunks = request.result || [];
            console.log('[Storage] Retrieved', chunks.length, 'chunks for job:', jobId);
            resolve(chunks);
        };
        
        request.onerror = () => {
            console.error('[Storage] Failed to get chunks:', request.error);
            reject(request.error);
        };
    });
}

/**
 * Get count of completed chunks for a job
 * @param {string} jobId
 * @returns {Promise<number>}
 */
async function getCompletedChunkCount(jobId) {
    const chunks = await getChunksForJob(jobId);
    return chunks.length;
}

/**
 * Delete all chunks for a job
 * @param {string} jobId
 * @returns {Promise<void>}
 */
async function deleteChunksForJob(jobId) {
    return new Promise(async (resolve, reject) => {
        try {
            const chunks = await getChunksForJob(jobId);
            const transaction = db.transaction([CHUNKS_STORE], 'readwrite');
            const store = transaction.objectStore(CHUNKS_STORE);
            
            let deleteCount = 0;
            
            chunks.forEach(chunk => {
                const request = store.delete(chunk.id);
                request.onsuccess = () => {
                    deleteCount++;
                    if (deleteCount === chunks.length) {
                        console.log('[Storage] Deleted', deleteCount, 'chunks for job:', jobId);
                        resolve();
                    }
                };
            });
            
            if (chunks.length === 0) {
                resolve();
            }
        } catch (error) {
            console.error('[Storage] Failed to delete chunks:', error);
            reject(error);
        }
    });
}

/**
 * Clear all data from the database
 * @returns {Promise<void>}
 */
async function clearAllData() {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([JOBS_STORE, CHUNKS_STORE], 'readwrite');
        
        const jobsStore = transaction.objectStore(JOBS_STORE);
        const chunksStore = transaction.objectStore(CHUNKS_STORE);
        
        const clearJobs = jobsStore.clear();
        const clearChunks = chunksStore.clear();
        
        let cleared = 0;
        
        clearJobs.onsuccess = () => {
            cleared++;
            if (cleared === 2) {
                console.log('[Storage] Cleared all data');
                resolve();
            }
        };
        
        clearChunks.onsuccess = () => {
            cleared++;
            if (cleared === 2) {
                console.log('[Storage] Cleared all data');
                resolve();
            }
        };
        
        clearJobs.onerror = clearChunks.onerror = (event) => {
            console.error('[Storage] Failed to clear data:', event.target.error);
            reject(event.target.error);
        };
    });
}
