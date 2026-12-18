/*!
 * Matomo - Web Analytics
 *
 * @link https://matomo.org
 * @license http://www.gnu.org/licenses/gpl-3.0.html GPL v3 or later
 */

$(document).ready(function () {
    function currentSite() {
        return (window.piwik && window.piwik.idSite)
            || (window.broadcast && window.broadcast.getValueFromUrl('idSite'));
    }

    var title = document.querySelector('title');
    if (!title || !currentSite() || !window.ajaxHelper) {
        return;
    }

    var settings;
    var interval = 60000;
    var prefix = '';
    var originalTitle = document.title;

    function renderTitle() {
        var next = prefix + originalTitle;
        if (document.title !== next) {
            document.title = next;
        }
    }

    // Matomo rewrites the title when navigating between reports.
    new MutationObserver(function () {
        if (document.title !== prefix + originalTitle) {
            // Marketplace prepends the plugin name to the already decorated title.
            originalTitle = document.title;
            if (prefix && originalTitle.startsWith(prefix)) {
                originalTitle = originalTitle.slice(prefix.length);
            } else if (prefix) {
                originalTitle = originalTitle.replace(' - ' + prefix, ' - ');
            }
            renderTitle();
        }
    }).observe(title, { childList: true, characterData: true, subtree: true });

    function shortenNumber(value) {
        var suffix = ['', 'K', 'M', 'B', 'T'];
        var index = 0;
        while (value >= 1000 && index < suffix.length - 1) {
            index++;
            value /= 1000;
        }
        return index ? value.toFixed(2) + suffix[index] : String(value);
    }

    function request(params) {
        // A network failure can leave ajaxHelper.fetch pending indefinitely.
        var timer;
        var timeout = new Promise(function (resolve, reject) {
            timer = window.setTimeout(function () {
                reject(new Error('LiveTab request timed out'));
            }, 30000);
        });
        var response = Promise.resolve().then(function () {
            return window.ajaxHelper.fetch(params, { createErrorNotification: false, abortable: false });
        });
        return Promise.race([response, timeout]).finally(function () {
            window.clearTimeout(timer);
        });
    }

    function loadSettings() {
        return request({ method: 'LiveTab.getSettings' }).then(function (data) {
            if (!data || ['visits', 'actions', 'visitsConverted', 'visitors'].indexOf(data.metric) < 0) {
                throw new Error('Invalid LiveTab settings');
            }
            var minutes = Number(data.lastMinutes);
            var seconds = Number(data.refreshInterval);
            settings = {
                metric: data.metric,
                lastMinutes: minutes >= 1 && minutes <= 2880 ? Math.floor(minutes) : 30
            };
            interval = seconds >= 1 && seconds <= 2147483 ? Math.floor(seconds) * 1000 : 60000;
        });
    }

    function loadCounter() {
        var site = currentSite();
        if (!site) {
            return;
        }
        return request({
            method: 'Live.getCounters',
            idSite: site,
            lastMinutes: settings.lastMinutes,
            showColumns: settings.metric
        }).then(function (rows) {
            var value = rows && rows[0] && rows[0][settings.metric];
            if (site !== currentSite() || !/^\d+$/.test(String(value))) {
                return;
            }
            prefix = shortenNumber(Number(value)) + ' - ';
            renderTitle();
        });
    }

    function scheduleNext() {
        window.setTimeout(update, interval);
    }

    function update() {
        var ready = settings ? Promise.resolve() : loadSettings();
        // Wait for the previous request to finish, including on network or API errors.
        ready.then(loadCounter).then(scheduleNext, scheduleNext);
    }

    update();
});
