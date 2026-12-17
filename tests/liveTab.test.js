const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../javascripts/liveTab.js'), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));

function start(responses, idSite = 7) {
    const calls = [];
    const timers = [];
    let observeTitle;
    let title = 'Dashboard';
    const document = {
        querySelector: () => ({}),
        get title() { return title; },
        set title(value) {
            title = value;
            queueMicrotask(observeTitle);
        },
    };
    const window = {
        piwik: { idSite },
        ajaxHelper: {
            async fetch(params) {
                calls.push(params);
                const result = responses.shift();
                if (result instanceof Error) throw result;
                return result;
            },
        },
        setTimeout(callback, delay) { timers.push({ callback, delay }); },
    };
    vm.runInNewContext(source, {
        document, window,
        $: () => ({ ready: callback => callback() }),
        MutationObserver: class {
            constructor(callback) { observeTitle = callback; }
            observe() {}
        },
    });
    async function tick(delay) {
        assert.equal(timers.length, 1);
        const timer = timers.shift();
        assert.equal(timer.delay, delay);
        timer.callback();
        await flush();
    }
    return { document, calls, timers, tick };
}

const settings = { metric: 'visitors', lastMinutes: '15', refreshInterval: '10' };

test('keeps the active report title and replaces the previous count', async () => {
    const { document, calls, tick } = start([settings, [{ visitors: '3120' }], [{ visitors: 0 }]]);
    await flush();
    assert.equal(calls[0].method, 'LiveTab.getSettings');
    assert.deepEqual({ ...calls[1] }, {
        method: 'Live.getCounters', idSite: 7, lastMinutes: 15, showColumns: 'visitors',
    });
    assert.equal(document.title, '3.12K - Dashboard');
    document.title = 'Actions';
    await flush();
    assert.equal(document.title, '3.12K - Actions');
    await tick(10000);
    assert.equal(document.title, '0 - Actions');
});

test('retries settings and counters without displaying false zeros', async () => {
    const { document, tick } = start([
        new Error(), settings, [{ visitors: 12 }], new Error(), [], [{ visitors: 25 }],
    ]);
    await flush();
    await tick(60000);
    assert.equal(document.title, '12 - Dashboard');
    await tick(10000);
    await tick(10000);
    assert.equal(document.title, '12 - Dashboard');
    await tick(10000);
    assert.equal(document.title, '25 - Dashboard');
});

test('uses safe defaults for invalid saved intervals', async () => {
    const { calls, tick } = start([{ ...settings, lastMinutes: 2881, refreshInterval: 0 }, [], []]);
    await flush();
    assert.equal(calls[1].lastMinutes, 30);
    await tick(60000);
});

test('skips pages without a site', async () => {
    const { calls, timers } = start([], null);
    await flush();
    assert.equal(calls.length, 0);
    assert.equal(timers.length, 0);
});
