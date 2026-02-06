/**
 * Storage Layer Tests
 * 
 * Tests for IndexedDB wrapper, jobs store, chunks store, and aggregations store.
 */

import { describe, it, expect, before, after } from '../test-framework.js';
import { openDatabase, closeDatabase, deleteDatabase, checkStorageQuota, isQuotaExceededError, formatBytes } from '../../js/storage/db.js';
import { 
    createJob, 
    getJob, 
    getJobs, 
    updateJob, 
    deleteJob,
    updateJobStatus,
    markChunkCompleted,
    markChunkFailed,
    clearJobError,
    getJobProgress,
    getStorageFreshnessIndicator,
    JOB_STATUS 
} from '../../js/storage/jobs-store.js';
import {
    storeChunk,
    getChunk,
    getChunksForJob,
    getChunkByIndex,
    chunkExists,
    deleteChunksForJob,
    countChunksForJob,
    reconstructTimeSeries,
    getTimeSeriesForSite
} from '../../js/storage/chunks-store.js';
import {
    storeAggregation,
    getAggregation,
    aggregationExists,
    deleteAggregationsForJob
} from '../../js/storage/aggregations-store.js';

describe('Storage Layer Tests', () => {
    
    // Clean up before tests
    before(async () => {
        try {
            await deleteDatabase();
        } catch (e) {
            console.log('Database does not exist, creating fresh');
        }
    });

    describe('Database Management (db.js)', () => {
        
        it('should open database successfully', async () => {
            const db = await openDatabase();
            expect(db).toBeDefined();
            expect(db.name).toBe('ereefsExtractor');
        });

        it('should have correct object stores', async () => {
            const db = await openDatabase();
            expect(db.objectStoreNames.contains('jobs')).toBe(true);
            expect(db.objectStoreNames.contains('chunks')).toBe(true);
            expect(db.objectStoreNames.contains('aggregations')).toBe(true);
        });

        it('should return singleton instance on multiple calls', async () => {
            const db1 = await openDatabase();
            const db2 = await openDatabase();
            expect(db1).toBe(db2);
        });

        it('should check storage quota', async () => {
            const quota = await checkStorageQuota();
            expect(quota).toBeDefined();
            expect(typeof quota.usage).toBe('number');
            expect(typeof quota.quota).toBe('number');
            expect(typeof quota.percentUsed).toBe('number');
        });

        it('should format bytes correctly', () => {
            expect(formatBytes(0)).toBe('0 Bytes');
            expect(formatBytes(1024)).toBe('1 KB');
            expect(formatBytes(1048576)).toBe('1 MB');
            expect(formatBytes(1073741824)).toBe('1 GB');
        });

        it('should detect quota exceeded errors', () => {
            const quotaError = new Error('Quota exceeded');
            quotaError.name = 'QuotaExceededError';
            expect(isQuotaExceededError(quotaError)).toBe(true);

            const normalError = new Error('Normal error');
            expect(isQuotaExceededError(normalError)).toBe(false);
        });
    });

    describe('Jobs Store (jobs-store.js)', () => {
        
        let testJobId;

        it('should create a new job', async () => {
            const jobData = {
                title: 'Test Job 1',
                modelId: 'gbr1_hydro_v2',
                variables: ['temp', 'salt'],
                depths: [-9.0, -13.0],
                sites: [
                    { name: 'Site 1', lat: -18.15, lon: 147.48, i: 450, j: 320 },
                    { name: 'Site 2', lat: -19.16, lon: 146.89, i: 455, j: 325 }
                ],
                startDate: '2020-01-01',
                endDate: '2020-01-10',
                totalChunks: 6
            };

            const job = await createJob(jobData);
            
            expect(job).toBeDefined();
            expect(job.jobId).toBeDefined();
            expect(job.title).toBe('Test Job 1');
            expect(job.status).toBe(JOB_STATUS.PENDING);
            expect(job.completedChunks).toEqual([]);
            expect(job.createdTimestamp).toBeDefined();
            
            testJobId = job.jobId;
        });

        it('should retrieve job by ID', async () => {
            const job = await getJob(testJobId);
            
            expect(job).toBeDefined();
            expect(job.jobId).toBe(testJobId);
            expect(job.title).toBe('Test Job 1');
        });

        it('should get all jobs', async () => {
            const jobs = await getJobs();
            
            expect(Array.isArray(jobs)).toBe(true);
            expect(jobs.length).toBeGreaterThan(0);
        });

        it('should filter jobs by status', async () => {
            const pendingJobs = await getJobs(JOB_STATUS.PENDING);
            
            expect(Array.isArray(pendingJobs)).toBe(true);
            expect(pendingJobs.every(j => j.status === JOB_STATUS.PENDING)).toBe(true);
        });

        it('should update job status', async () => {
            const updatedJob = await updateJobStatus(testJobId, JOB_STATUS.DOWNLOADING);
            
            expect(updatedJob.status).toBe(JOB_STATUS.DOWNLOADING);
            expect(updatedJob.startedTimestamp).toBeDefined();
        });

        it('should mark chunk as completed', async () => {
            await markChunkCompleted(testJobId, 0);
            await markChunkCompleted(testJobId, 1);
            
            const job = await getJob(testJobId);
            
            expect(job.completedChunks).toContain(0);
            expect(job.completedChunks).toContain(1);
            expect(job.currentChunk).toBe(2);
        });

        it('should calculate job progress', async () => {
            const job = await getJob(testJobId);
            const progress = getJobProgress(job);
            
            expect(progress).toBeGreaterThan(0);
            expect(progress).toBeLessThanOrEqual(100);
        });

        it('should mark job as completed when all chunks done', async () => {
            // Mark remaining chunks
            await markChunkCompleted(testJobId, 2);
            await markChunkCompleted(testJobId, 3);
            await markChunkCompleted(testJobId, 4);
            await markChunkCompleted(testJobId, 5);
            
            const job = await getJob(testJobId);
            
            expect(job.status).toBe(JOB_STATUS.COMPLETED);
            expect(job.completedTimestamp).toBeDefined();
            expect(job.availableOutputs.hourly).toBe(true);
        });

        it('should mark chunk as failed', async () => {
            // Create another job for failure test
            const jobData = {
                title: 'Test Job 2',
                modelId: 'gbr1_hydro_v2',
                variables: ['temp'],
                depths: [-9.0],
                sites: [{ name: 'Site 1', lat: -18.15, lon: 147.48 }],
                startDate: '2020-01-01',
                endDate: '2020-01-10',
                totalChunks: 6
            };

            const job2 = await createJob(jobData);
            await updateJobStatus(job2.jobId, JOB_STATUS.DOWNLOADING);
            
            const error = new Error('HTTP 503 Service Unavailable');
            await markChunkFailed(job2.jobId, 0, error);
            
            const failedJob = await getJob(job2.jobId);
            
            expect(failedJob.status).toBe(JOB_STATUS.FAILED);
            expect(failedJob.error).toBeDefined();
            expect(failedJob.error.message).toBe('HTTP 503 Service Unavailable');
            expect(failedJob.error.chunkIndex).toBe(0);
            expect(failedJob.failedChunks).toContain(0);
        });

        it('should clear job error for retry', async () => {
            const jobs = await getJobs(JOB_STATUS.FAILED);
            if (jobs.length > 0) {
                const failedJob = jobs[0];
                const clearedJob = await clearJobError(failedJob.jobId);
                
                expect(clearedJob.error).toBeNull();
                expect(clearedJob.status).toBe(JOB_STATUS.DOWNLOADING);
            }
        });

        it('should get storage freshness indicator', async () => {
            const job = await getJob(testJobId);
            const indicator = getStorageFreshnessIndicator(job);
            
            expect(indicator).toBeDefined();
            expect(indicator.color).toBeDefined();
            expect(['green', 'orange', 'red']).toContain(indicator.color);
        });

        it('should delete job', async () => {
            const jobs = await getJobs();
            if (jobs.length > 1) {
                const jobToDelete = jobs[jobs.length - 1];
                await deleteJob(jobToDelete.jobId);
                
                const deletedJob = await getJob(jobToDelete.jobId);
                expect(deletedJob).toBeNull();
            }
        });
    });

    describe('Chunks Store (chunks-store.js)', () => {
        
        let testJobId;
        let testChunkId;

        before(async () => {
            // Create a test job
            const jobData = {
                title: 'Chunk Test Job',
                modelId: 'gbr1_hydro_v2',
                variables: ['temp', 'salt'],
                depths: [-9.0],
                sites: [
                    { name: 'Site A', lat: -18.15, lon: 147.48 },
                    { name: 'Site B', lat: -18.20, lon: 147.50 }
                ],
                startDate: '2020-01-01',
                endDate: '2020-01-05',
                totalChunks: 2
            };

            const job = await createJob(jobData);
            testJobId = job.jobId;
        });

        it('should store a chunk', async () => {
            const chunkData = {
                jobId: testJobId,
                chunkIndex: 0,
                timeStart: '2020-01-01T00:00:00',
                timeEnd: '2020-01-02T23:00:00',
                spatialClusterIndex: 0,
                data: {
                    temp: {
                        '-9.0': {
                            'Site A': [25.1, 25.2, 25.3, 25.4],
                            'Site B': [25.5, 25.6, 25.7, 25.8]
                        }
                    },
                    salt: {
                        '-9.0': {
                            'Site A': [35.1, 35.2, 35.3, 35.4],
                            'Site B': [35.5, 35.6, 35.7, 35.8]
                        }
                    }
                },
                timestamps: [
                    '2020-01-01T00:00:00',
                    '2020-01-01T06:00:00',
                    '2020-01-01T12:00:00',
                    '2020-01-01T18:00:00'
                ],
                durationMs: 12345
            };

            testChunkId = await storeChunk(chunkData);
            
            expect(testChunkId).toBeDefined();
            expect(typeof testChunkId).toBe('number');
        });

        it('should retrieve chunk by ID', async () => {
            const chunk = await getChunk(testChunkId);
            
            expect(chunk).toBeDefined();
            expect(chunk.jobId).toBe(testJobId);
            expect(chunk.chunkIndex).toBe(0);
            expect(chunk.data.temp).toBeDefined();
        });

        it('should retrieve chunk by job ID and index', async () => {
            const chunk = await getChunkByIndex(testJobId, 0);
            
            expect(chunk).toBeDefined();
            expect(chunk.chunkId).toBe(testChunkId);
        });

        it('should check if chunk exists', async () => {
            const exists = await chunkExists(testJobId, 0);
            expect(exists).toBe(true);
            
            const notExists = await chunkExists(testJobId, 999);
            expect(notExists).toBe(false);
        });

        it('should get all chunks for a job', async () => {
            // Store another chunk
            const chunkData2 = {
                jobId: testJobId,
                chunkIndex: 1,
                timeStart: '2020-01-03T00:00:00',
                timeEnd: '2020-01-05T23:00:00',
                spatialClusterIndex: 0,
                data: {
                    temp: {
                        '-9.0': {
                            'Site A': [24.5, 24.6, 24.7, 24.8],
                            'Site B': [24.9, 25.0, 25.1, 25.2]
                        }
                    }
                },
                timestamps: [
                    '2020-01-03T00:00:00',
                    '2020-01-03T06:00:00',
                    '2020-01-03T12:00:00',
                    '2020-01-03T18:00:00'
                ]
            };

            await storeChunk(chunkData2);

            const chunks = await getChunksForJob(testJobId);
            
            expect(chunks.length).toBe(2);
            expect(chunks[0].chunkIndex).toBe(0);
            expect(chunks[1].chunkIndex).toBe(1);
        });

        it('should count chunks for a job', async () => {
            const count = await countChunksForJob(testJobId);
            expect(count).toBe(2);
        });

        it('should reconstruct time series', async () => {
            const timeSeries = await reconstructTimeSeries(testJobId);
            
            expect(timeSeries).toBeDefined();
            expect(timeSeries.data).toBeDefined();
            expect(timeSeries.timestamps.length).toBe(8); // 4 + 4 timestamps
            expect(timeSeries.data.temp['-9.0']['Site A'].length).toBe(8);
        });

        it('should get time series for specific site', async () => {
            const values = await getTimeSeriesForSite(testJobId, 'temp', '-9.0', 'Site A');
            
            expect(values.length).toBe(8);
            expect(values[0]).toBe(25.1);
        });

        it('should delete all chunks for a job', async () => {
            const deletedCount = await deleteChunksForJob(testJobId);
            
            expect(deletedCount).toBe(2);
            
            const remainingChunks = await getChunksForJob(testJobId);
            expect(remainingChunks.length).toBe(0);
        });
    });

    describe('Aggregations Store (aggregations-store.js)', () => {
        
        let testJobId;

        before(async () => {
            // Create a test job
            const jobData = {
                title: 'Aggregation Test Job',
                modelId: 'gbr1_hydro_v2',
                variables: ['temp'],
                depths: [-9.0],
                sites: [{ name: 'Site X', lat: -18.15, lon: 147.48 }],
                startDate: '2020-01-01',
                endDate: '2020-01-31',
                totalChunks: 1
            };

            const job = await createJob(jobData);
            testJobId = job.jobId;
            await updateJobStatus(testJobId, JOB_STATUS.COMPLETED);
        });

        it('should store daily aggregation', async () => {
            const aggregationData = {
                jobId: testJobId,
                period: 'daily',
                statistics: ['mean', 'min', 'max'],
                data: {
                    temp: {
                        '-9.0': {
                            'Site X': [
                                {
                                    startDateTime: '2020-01-01T10:00:00+10:00',
                                    endDateTime: '2020-01-02T09:00:00+10:00',
                                    mean: 25.42,
                                    min: 24.89,
                                    max: 26.01
                                },
                                {
                                    startDateTime: '2020-01-02T10:00:00+10:00',
                                    endDateTime: '2020-01-03T09:00:00+10:00',
                                    mean: 25.38,
                                    min: 24.85,
                                    max: 25.95
                                }
                            ]
                        }
                    }
                },
                computeDurationMs: 5432
            };

            const aggregationId = await storeAggregation(aggregationData);
            
            expect(aggregationId).toBeDefined();
            expect(typeof aggregationId).toBe('number');
        });

        it('should retrieve aggregation', async () => {
            const aggregation = await getAggregation(testJobId, 'daily');
            
            expect(aggregation).toBeDefined();
            expect(aggregation.period).toBe('daily');
            expect(aggregation.statistics).toContain('mean');
            expect(aggregation.data.temp).toBeDefined();
        });

        it('should check if aggregation exists', async () => {
            const exists = await aggregationExists(testJobId, 'daily');
            expect(exists).toBe(true);
            
            const notExists = await aggregationExists(testJobId, 'monthly');
            expect(notExists).toBe(false);
        });

        it('should update existing aggregation', async () => {
            // Store monthly aggregation
            const monthlyData = {
                jobId: testJobId,
                period: 'monthly',
                statistics: ['mean'],
                data: {
                    temp: {
                        '-9.0': {
                            'Site X': [
                                {
                                    startDateTime: '2020-01-01T00:00:00+10:00',
                                    endDateTime: '2020-01-31T23:00:00+10:00',
                                    mean: 25.40
                                }
                            ]
                        }
                    }
                }
            };

            await storeAggregation(monthlyData);
            
            // Try to store again (should update)
            monthlyData.data.temp['-9.0']['Site X'][0].mean = 25.45;
            await storeAggregation(monthlyData);
            
            const updated = await getAggregation(testJobId, 'monthly');
            expect(updated.data.temp['-9.0']['Site X'][0].mean).toBe(25.45);
        });

        it('should delete all aggregations for a job', async () => {
            const deletedCount = await deleteAggregationsForJob(testJobId);
            
            expect(deletedCount).toBeGreaterThan(0);
            
            const exists = await aggregationExists(testJobId, 'daily');
            expect(exists).toBe(false);
        });
    });

    describe('Integration Tests', () => {
        
        it('should handle complete job lifecycle', async () => {
            // 1. Create job
            const jobData = {
                title: 'Integration Test Job',
                modelId: 'gbr1_hydro_v2',
                variables: ['temp'],
                depths: [-9.0],
                sites: [{ name: 'Site 1', lat: -18.15, lon: 147.48 }],
                startDate: '2020-01-01',
                endDate: '2020-01-02',
                totalChunks: 1
            };

            const job = await createJob(jobData);
            expect(job.status).toBe(JOB_STATUS.PENDING);

            // 2. Start download
            await updateJobStatus(job.jobId, JOB_STATUS.DOWNLOADING);
            const downloadingJob = await getJob(job.jobId);
            expect(downloadingJob.status).toBe(JOB_STATUS.DOWNLOADING);

            // 3. Store chunk
            const chunkData = {
                jobId: job.jobId,
                chunkIndex: 0,
                timeStart: '2020-01-01T00:00:00',
                timeEnd: '2020-01-02T23:00:00',
                spatialClusterIndex: 0,
                data: {
                    temp: {
                        '-9.0': {
                            'Site 1': [25.0, 25.1]
                        }
                    }
                },
                timestamps: ['2020-01-01T00:00:00', '2020-01-01T12:00:00']
            };

            await storeChunk(chunkData);

            // 4. Mark chunk completed
            await markChunkCompleted(job.jobId, 0);
            const completedJob = await getJob(job.jobId);
            expect(completedJob.status).toBe(JOB_STATUS.COMPLETED);

            // 5. Store aggregation
            const aggregationData = {
                jobId: job.jobId,
                period: 'daily',
                statistics: ['mean'],
                data: {
                    temp: {
                        '-9.0': {
                            'Site 1': [
                                {
                                    startDateTime: '2020-01-01T10:00:00+10:00',
                                    endDateTime: '2020-01-02T09:00:00+10:00',
                                    mean: 25.05
                                }
                            ]
                        }
                    }
                }
            };

            await storeAggregation(aggregationData);

            // 6. Verify data retrieval
            const chunks = await getChunksForJob(job.jobId);
            expect(chunks.length).toBe(1);

            const aggregation = await getAggregation(job.jobId, 'daily');
            expect(aggregation).toBeDefined();

            // 7. Cleanup
            await deleteChunksForJob(job.jobId);
            await deleteAggregationsForJob(job.jobId);
            await deleteJob(job.jobId);

            const deletedJob = await getJob(job.jobId);
            expect(deletedJob).toBeNull();
        });
    });

    // Clean up after all tests
    after(async () => {
        closeDatabase();
    });
});
