/**
 * Simple Test Framework
 * 
 * Minimal testing framework with no external dependencies.
 * Provides describe, it, expect for browser-based unit testing.
 */

const tests = [];
const suites = [];
let currentSuite = null;
let beforeFn = null;
let afterFn = null;
let beforeEachFn = null;
let afterEachFn = null;

const results = {
    passed: 0,
    failed: 0,
    suites: 0,
    tests: []
};

/**
 * Define a test suite
 */
export function describe(name, fn) {
    const suite = {
        name,
        tests: [],
        beforeFn: null,
        afterFn: null,
        beforeEachFn: null,
        afterEachFn: null
    };

    suites.push(suite);
    currentSuite = suite;

    // Reset hooks
    beforeFn = null;
    afterFn = null;
    beforeEachFn = null;
    afterEachFn = null;

    // Execute suite definition
    fn();

    // Save hooks
    suite.beforeFn = beforeFn;
    suite.afterFn = afterFn;
    suite.beforeEachFn = beforeEachFn;
    suite.afterEachFn = afterEachFn;

    currentSuite = null;
}

/**
 * Define a test case
 */
export function it(name, fn) {
    if (!currentSuite) {
        throw new Error('it() must be called within describe()');
    }

    currentSuite.tests.push({ name, fn });
}

/**
 * Run before all tests in suite
 */
export function before(fn) {
    beforeFn = fn;
}

/**
 * Run after all tests in suite
 */
export function after(fn) {
    afterFn = fn;
}

/**
 * Run before each test in suite
 */
export function beforeEach(fn) {
    beforeEachFn = fn;
}

/**
 * Run after each test in suite
 */
export function afterEach(fn) {
    afterEachFn = fn;
}

/**
 * Expectation builder
 */
export function expect(actual) {
    return {
        toBe(expected) {
            if (actual !== expected) {
                throw new Error(`Expected ${JSON.stringify(expected)} but got ${JSON.stringify(actual)}`);
            }
        },

        toEqual(expected) {
            const actualStr = JSON.stringify(actual);
            const expectedStr = JSON.stringify(expected);
            if (actualStr !== expectedStr) {
                throw new Error(`Expected ${expectedStr} but got ${actualStr}`);
            }
        },

        toBeCloseTo(expected, precision = 6) {
            const diff = Math.abs(actual - expected);
            const tolerance = Math.pow(10, -precision);
            if (diff > tolerance) {
                throw new Error(`Expected ${expected} (±${tolerance}) but got ${actual}`);
            }
        },

        toBeDefined() {
            if (actual === undefined) {
                throw new Error('Expected value to be defined');
            }
        },

        toBeNull() {
            if (actual !== null) {
                throw new Error(`Expected null but got ${JSON.stringify(actual)}`);
            }
        },

        toBeTruthy() {
            if (!actual) {
                throw new Error(`Expected truthy value but got ${JSON.stringify(actual)}`);
            }
        },

        toBeFalsy() {
            if (actual) {
                throw new Error(`Expected falsy value but got ${JSON.stringify(actual)}`);
            }
        },

        toBeGreaterThan(expected) {
            if (actual <= expected) {
                throw new Error(`Expected ${actual} to be greater than ${expected}`);
            }
        },

        toBeLessThan(expected) {
            if (actual >= expected) {
                throw new Error(`Expected ${actual} to be less than ${expected}`);
            }
        },

        toBeLessThanOrEqual(expected) {
            if (actual > expected) {
                throw new Error(`Expected ${actual} to be less than or equal to ${expected}`);
            }
        },

        toContain(item) {
            // Support both arrays and strings
            if (Array.isArray(actual)) {
                if (!actual.includes(item)) {
                    throw new Error(`Expected array to contain ${JSON.stringify(item)}`);
                }
            } else if (typeof actual === 'string') {
                if (!actual.includes(item)) {
                    throw new Error(`Expected string to contain "${item}"`);
                }
            } else {
                throw new Error('toContain() expects an array or string');
            }
        },

        toThrow() {
            if (typeof actual !== 'function') {
                throw new Error('toThrow() expects a function');
            }
            try {
                actual();
                throw new Error('Expected function to throw an error');
            } catch (e) {
                // Expected
            }
        }
    };
}

/**
 * Run all tests
 */
export async function runTests(container) {
    if (!container) {
        throw new Error('Container element required');
    }

    container.innerHTML = '<h2>Running tests...</h2>';

    results.passed = 0;
    results.failed = 0;
    results.suites = suites.length;
    results.tests = [];

    for (const suite of suites) {
        const suiteDiv = document.createElement('div');
        suiteDiv.className = 'test-suite';
        suiteDiv.innerHTML = `<h3>${suite.name}</h3>`;
        container.appendChild(suiteDiv);

        // Run before hook
        if (suite.beforeFn) {
            try {
                await suite.beforeFn();
            } catch (e) {
                suiteDiv.innerHTML += `<div class="error">Before hook failed: ${e.message}</div>`;
                continue;
            }
        }

        // Run tests
        for (const test of suite.tests) {
            const testDiv = document.createElement('div');
            testDiv.className = 'test-case';

            try {
                // Run beforeEach hook
                if (suite.beforeEachFn) {
                    await suite.beforeEachFn();
                }

                // Run test
                await test.fn();

                // Run afterEach hook
                if (suite.afterEachFn) {
                    await suite.afterEachFn();
                }

                testDiv.innerHTML = `<span class="pass">✓</span> ${test.name}`;
                results.passed++;
                results.tests.push({ suite: suite.name, test: test.name, status: 'pass' });

            } catch (e) {
                testDiv.innerHTML = `<span class="fail">✗</span> ${test.name}<br><pre class="error">${e.message}</pre>`;
                results.failed++;
                results.tests.push({ 
                    suite: suite.name, 
                    test: test.name, 
                    status: 'fail', 
                    error: e.message 
                });

                console.error(`Test failed: ${suite.name} > ${test.name}`, e);
            }

            suiteDiv.appendChild(testDiv);
        }

        // Run after hook
        if (suite.afterFn) {
            try {
                await suite.afterFn();
            } catch (e) {
                suiteDiv.innerHTML += `<div class="error">After hook failed: ${e.message}</div>`;
            }
        }
    }

    // Summary
    const summaryDiv = document.createElement('div');
    summaryDiv.className = 'test-summary';
    summaryDiv.innerHTML = `
        <hr>
        <h3>Summary</h3>
        <div>Total: ${results.passed + results.failed} tests in ${results.suites} suites</div>
        <div class="pass">Passed: ${results.passed}</div>
        <div class="fail">Failed: ${results.failed}</div>
    `;
    container.appendChild(summaryDiv);

    return results;
}

/**
 * Get test results
 */
export function getResults() {
    return results;
}
