/* 深浅色主题切换。
 *
 * 两套 docsify 主题样式（theme-simple.css / theme-simple-dark.css）都已引入，
 * 通过切换 <link disabled> 生效，不重新加载页面。
 * 优先使用 localStorage 里的用户选择，其次跟随系统 prefers-color-scheme。
 * 首屏的 data-theme 由 index.html <head> 里的内联脚本提前设置，避免闪白。
 */
(function () {
  'use strict';

  var KEY = 'myblog-theme';

  function current() {
    return document.documentElement.getAttribute('data-theme') === 'dark'
      ? 'dark' : 'light';
  }

  function apply(theme, persist) {
    var dark = theme === 'dark';

    document.documentElement.setAttribute('data-theme', theme);

    var lightLink = document.getElementById('theme-light');
    var darkLink = document.getElementById('theme-dark');
    if (lightLink) lightLink.disabled = dark;
    if (darkLink) darkLink.disabled = !dark;

    var btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.textContent = dark ? '☀' : '☾';
      btn.title = dark ? '切换到浅色' : '切换到深色';
      btn.setAttribute('aria-label', btn.title);
      btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    }

    if (persist) {
      try { localStorage.setItem(KEY, theme); } catch (e) { /* 隐私模式 */ }
    }
  }

  function init() {
    var btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.addEventListener('click', function () {
        apply(current() === 'dark' ? 'light' : 'dark', true);
      });
    }

    apply(current(), false);

    /* 用户没有手动选过时，跟随系统实时切换 */
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var onChange = function (e) {
        var saved = null;
        try { saved = localStorage.getItem(KEY); } catch (err) { /* ignore */ }
        if (!saved) apply(e.matches ? 'dark' : 'light', false);
      };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
