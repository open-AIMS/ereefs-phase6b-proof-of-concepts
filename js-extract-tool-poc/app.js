/**
 * app.js
 * Main application logic and UI management
 */

// Constants
const DATASET_ENDPOINT = 'https://thredds.nci.org.au/thredds/dodsC/fx3/GBR4_H4p0_ABARRAr2_OBRAN2020_FG2Gv3_Dhnd.ncml';
const VARIABLE = 'temp';
const I_INDEX = 285; // Davies Reef x-index
const J_INDEX = 39;  // Davies Reef y-index
const K_INDEX = 40;  // -8.8m depth

// Test configurations
const SHORT_TEST = {
    timeStart: 81816,
    timeEnd: 81839,
    chunkSize: 24 // Single chunk
};

const LONG_TEST = {
    timeStart: 81816,
    timeEnd: 86135,
    chunkSize: 150 // ~10 second chunks
};

// Application state
let currentJob = null;
let isProcessing = false;

// UI Elements
let elements = {};

/**
 * Initialize the application
 */
async function init() {
    console.log('[App] Initializing application');
    
    // Cache UI elements
    elements = {
        shortTestBtn: document.getElementById('short-test-btn'),
        longTestBtn: document.getElementById('long-test-btn'),
        clearDataBtn: document.getElementById('clear-data-btn'),
        downloadCsvBtn: document.getElementById('download-csv-btn'),
        statusText: document.getElementById('status-text'),
        progressBar: document.getElementById('progress-bar'),
        progressText: document.getElementById('progress-text'),
        chunkLog: document.getElementById('chunk-log'),
        resumePanel: document.getElementById('resume-panel'),
        resumeJobInfo: document.getElementById('resume-job-info'),
        resumeBtn: document.getElementById('resume-btn'),
        discardBtn: document.getElementById('discard-btn')
    };
    
    // Attach event listeners
    elements.shortTestBtn.addEventListener('click', handleShortTest);
    elements.longTestBtn.addEventListener('click', handleLongTest);
    elements.clearDataBtn.addEventListener('click', handleClearData);
    elements.downloadCsvBtn.addEventListener('click', handleDownloadCsv);
    elements.resumeBtn.addEventListener('click', handleResume);
    elements.discardBtn.addEventListener('click', handleDiscard);
    
    // Initialize database
    try {
        await initDatabase();
        console.log('[App] Database initialized');
        
        // Check for incomplete jobs
        await checkForIncompleteJobs();
        
    } catch (error) {
        console.error('[App] Failed to initialize:', error);
        updateStatus(`Error: ${error.message}`);
    }
}

/**
 * Check for incomplete jobs on startup
 */
async function checkForIncompleteJobs() {
    const incompleteJobs = await getIncompleteJobs();
    
    if (incompleteJobs.length > 0) {
        // Show the most recent job
        incompleteJobs.sort((a, b) => b.createdAt - a.createdAt);
        const job = incompleteJobs[0];
        
        const completedChunks = await getCompletedChunkCount(job.jobId);
        
        // Format date
        const date = new Date(job.createdAt).toLocaleString();
        
        elements.resumeJobInfo.innerHTML = `
            <strong>Found incomplete job: ${job.variable} extraction</strong><br>
            Started: ${date}<br>
            Progress: ${completedChunks}/${job.totalChunks} chunks complete
        `;
        
        currentJob = job;
        elements.resumePanel.style.display = 'block';
    } else {
        elements.resumePanel.style.display = 'none';
    }
}

/**
 * Handle Short Test button click
 */
async function handleShortTest() {
    if (isProcessing) return;
    
    console.log('[App] Starting short test');
    logChunk('Starting short test (24 time steps, single request)...');
    
    const jobConfig = {
        dataset: DATASET_ENDPOINT,
        variable: VARIABLE,
        i: I_INDEX,
        j: J_INDEX,
        k: K_INDEX,
        timeStart: SHORT_TEST.timeStart,
        timeEnd: SHORT_TEST.timeEnd,
        chunkSize: SHORT_TEST.chunkSize,
        totalChunks: 1,
        status: 'in-progress'
    };
    
    try {
        const jobId = await createJob(jobConfig);
        currentJob = await getJob(jobId);
        
        await processJob(currentJob);
        
    } catch (error) {
        console.error('[App] Short test failed:', error);
        updateStatus(`Error: ${error.message}`);
        logChunk(`Error: ${error.message}`);
    }
}

/**
 * Handle Long Test button click
 */
async function handleLongTest() {
    if (isProcessing) return;
    
    console.log('[App] Starting long test');
    
    const totalSteps = LONG_TEST.timeEnd - LONG_TEST.timeStart + 1;
    const totalChunks = Math.ceil(totalSteps / LONG_TEST.chunkSize);
    
    logChunk(`Starting long test (${totalSteps} time steps, ${totalChunks} chunks)...`);
    
    const jobConfig = {
        dataset: DATASET_ENDPOINT,
        variable: VARIABLE,
        i: I_INDEX,
        j: J_INDEX,
        k: K_INDEX,
        timeStart: LONG_TEST.timeStart,
        timeEnd: LONG_TEST.timeEnd,
        chunkSize: LONG_TEST.chunkSize,
        totalChunks: totalChunks,
        status: 'in-progress'
    };
    
    try {
        const jobId = await createJob(jobConfig);
        currentJob = await getJob(jobId);
        
        await processJob(currentJob);
        
    } catch (error) {
        console.error('[App] Long test failed:', error);
        updateStatus(`Error: ${error.message}`);
        logChunk(`Error: ${error.message}`);
    }
}

/**
 * Process a job (download all chunks)
 */
async function processJob(job) {
    isProcessing = true;
    updateButtonStates();
    
    // Determine which chunks are already complete
    const existingChunks = await getChunksForJob(job.jobId);
    const completedChunkIndices = new Set(existingChunks.map(c => c.chunkIndex));
    
    const startChunkIndex = completedChunkIndices.size;
    
    console.log('[App] Processing job, starting at chunk', startChunkIndex);
    
    try {
        for (let chunkIndex = startChunkIndex; chunkIndex < job.totalChunks; chunkIndex++) {
            const chunkTimeStart = job.timeStart + (chunkIndex * job.chunkSize);
            const chunkTimeEnd = Math.min(
                chunkTimeStart + job.chunkSize - 1,
                job.timeEnd
            );
            
            updateStatus(`Downloading chunk ${chunkIndex + 1}/${job.totalChunks}...`);
            updateProgress(chunkIndex, job.totalChunks);
            
            const startTime = Date.now();
            
            // Fetch chunk data
            const data = await fetchChunk({
                endpoint: job.dataset,
                variable: job.variable,
                timeStart: chunkTimeStart,
                timeEnd: chunkTimeEnd,
                k: job.k,
                j: job.j,
                i: job.i
            });
            
            const duration = ((Date.now() - startTime) / 1000).toFixed(1);
            
            // Save chunk
            await saveChunk({
                id: `${job.jobId}-${chunkIndex}`,
                jobId: job.jobId,
                chunkIndex: chunkIndex,
                timeStart: chunkTimeStart,
                timeEnd: chunkTimeEnd,
                data: data
            });
            
            logChunk(`Chunk ${chunkIndex + 1}/${job.totalChunks} complete (${data.length} points, ${duration}s)`);
        }
        
        // Job complete
        await updateJobStatus(job.jobId, 'complete');
        
        const totalPoints = (job.timeEnd - job.timeStart + 1);
        updateStatus(`Complete - ${totalPoints} points extracted`);
        updateProgress(job.totalChunks, job.totalChunks);
        logChunk(`Job complete! Total: ${totalPoints} points`);
        
        elements.downloadCsvBtn.disabled = false;
        
    } catch (error) {
        console.error('[App] Job processing failed:', error);
        updateStatus(`Error: ${error.message}`);
        logChunk(`Error: ${error.message}`);
        throw error;
    } finally {
        isProcessing = false;
        updateButtonStates();
    }
}

/**
 * Handle Resume button click
 */
async function handleResume() {
    if (!currentJob || isProcessing) return;
    
    console.log('[App] Resuming job:', currentJob.jobId);
    elements.resumePanel.style.display = 'none';
    
    logChunk(`Resuming job from ${new Date(currentJob.createdAt).toLocaleString()}...`);
    
    try {
        await processJob(currentJob);
    } catch (error) {
        console.error('[App] Resume failed:', error);
    }
}

/**
 * Handle Discard button click
 */
async function handleDiscard() {
    if (!currentJob) return;
    
    const confirmed = confirm('Delete this incomplete job and all its data?');
    if (!confirmed) return;
    
    console.log('[App] Discarding job:', currentJob.jobId);
    
    try {
        await deleteChunksForJob(currentJob.jobId);
        await deleteJob(currentJob.jobId);
        
        elements.resumePanel.style.display = 'none';
        currentJob = null;
        
        updateStatus('Idle');
        logChunk('Incomplete job discarded');
        
    } catch (error) {
        console.error('[App] Failed to discard job:', error);
        updateStatus(`Error: ${error.message}`);
    }
}

/**
 * Handle Clear Data button click
 */
async function handleClearData() {
    const confirmed = confirm('Delete all stored data? This cannot be undone.');
    if (!confirmed) return;
    
    console.log('[App] Clearing all data');
    
    try {
        await clearAllData();
        
        currentJob = null;
        elements.resumePanel.style.display = 'none';
        elements.downloadCsvBtn.disabled = true;
        
        updateStatus('Idle');
        updateProgress(0, 1);
        elements.chunkLog.innerHTML = '';
        logChunk('All data cleared');
        
    } catch (error) {
        console.error('[App] Failed to clear data:', error);
        updateStatus(`Error: ${error.message}`);
    }
}

/**
 * Handle Download CSV button click
 */
async function handleDownloadCsv() {
    if (!currentJob) return;
    
    console.log('[App] Generating CSV');
    updateStatus('Generating CSV...');
    
    try {
        const chunks = await getChunksForJob(currentJob.jobId);
        
        // Sort chunks by index
        chunks.sort((a, b) => a.chunkIndex - b.chunkIndex);
        
        // Combine all data
        const allData = [];
        for (const chunk of chunks) {
            allData.push(...chunk.data);
        }
        
        // Sort by time index
        allData.sort((a, b) => a.timeIndex - b.timeIndex);
        
        // Generate CSV content
        const csv = generateCSV(currentJob.variable, allData);
        
        // Download
        const filename = `${currentJob.variable}_${currentJob.i}_${currentJob.j}_${currentJob.k}_${currentJob.timeStart}-${currentJob.timeEnd}.csv`;
        downloadCSV(csv, filename);
        
        updateStatus('CSV downloaded');
        logChunk(`CSV downloaded: ${filename}`);
        
    } catch (error) {
        console.error('[App] Failed to generate CSV:', error);
        updateStatus(`Error: ${error.message}`);
    }
}

/**
 * Generate CSV content from data
 */
function generateCSV(variable, data) {
    let csv = `time_index,${variable}\n`;
    
    for (const point of data) {
        const value = isNaN(point.value) ? 'NaN' : point.value.toFixed(6);
        csv += `${point.timeIndex},${value}\n`;
    }
    
    return csv;
}

/**
 * Trigger CSV download
 */
function downloadCSV(content, filename) {
    const blob = new Blob([content], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    
    URL.revokeObjectURL(url);
}

/**
 * Update status text
 */
function updateStatus(text) {
    elements.statusText.textContent = text;
}

/**
 * Update progress bar
 */
function updateProgress(current, total) {
    const percentage = total > 0 ? Math.round((current / total) * 100) : 0;
    elements.progressBar.style.width = `${percentage}%`;
    elements.progressText.textContent = `${percentage}% (${current}/${total})`;
}

/**
 * Log message to chunk log
 */
function logChunk(message) {
    const timestamp = new Date().toLocaleTimeString();
    const entry = document.createElement('div');
    entry.textContent = `[${timestamp}] ${message}`;
    elements.chunkLog.appendChild(entry);
    
    // Auto-scroll to bottom
    elements.chunkLog.scrollTop = elements.chunkLog.scrollHeight;
}

/**
 * Update button enabled/disabled states
 */
function updateButtonStates() {
    elements.shortTestBtn.disabled = isProcessing;
    elements.longTestBtn.disabled = isProcessing;
    elements.clearDataBtn.disabled = isProcessing;
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', init);
