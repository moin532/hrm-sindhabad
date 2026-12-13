/** Inline splash HTML — rendered before JS hydrate for zero flash. */

export const SPLASH_MARKUP = `
<div id="electi-splash" role="status" aria-live="polite" aria-busy="true">
  <div class="electi-splash__pattern" aria-hidden="true"></div>
  <div class="electi-splash__stage">
    <div class="electi-splash__mark-wrap">
      <svg class="brand-mark brand-mark--animated brand-mark--charcoal" viewBox="0 0 410 147" width="148" height="53" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" style="color:#17232b">
        <defs>
          <linearGradient id="splash-sheen" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="var(--gold, #c6a15b)" stop-opacity="0"/>
            <stop offset="45%" stop-color="var(--gold-soft, #d8bd86)" stop-opacity="0.85"/>
            <stop offset="55%" stop-color="var(--gold, #c6a15b)" stop-opacity="0.85"/>
            <stop offset="100%" stop-color="var(--gold, #c6a15b)" stop-opacity="0"/>
          </linearGradient>
          <radialGradient id="splash-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="var(--gold-soft, #d8bd86)" stop-opacity="0.55"/>
            <stop offset="100%" stop-color="var(--gold, #c6a15b)" stop-opacity="0"/>
          </radialGradient>
          <clipPath id="splash-bars-clip">
            <rect x="0" y="0" width="410" height="18"/>
            <rect x="0" y="43" width="159.9" height="18"/>
            <rect x="250.1" y="43" width="159.9" height="18"/>
            <rect x="0" y="86" width="159.9" height="18"/>
            <rect x="250.1" y="86" width="159.9" height="18"/>
            <rect x="0" y="129" width="410" height="18"/>
          </clipPath>
        </defs>
        <ellipse class="brand-mark__gate-glow" cx="205" cy="73.5" rx="48" ry="42" fill="url(#splash-glow)" opacity="0"/>
        <g class="brand-mark__bars" fill="currentColor">
          <rect id="bar-top" class="brand-mark__bar brand-mark__bar--top" x="0" y="0" width="410" height="18"/>
          <rect id="bar-2-left" class="brand-mark__bar brand-mark__bar--2l" x="0" y="43" width="159.9" height="18"/>
          <rect id="bar-2-right" class="brand-mark__bar brand-mark__bar--2r" x="250.1" y="43" width="159.9" height="18"/>
          <rect id="bar-3-left" class="brand-mark__bar brand-mark__bar--3l" x="0" y="86" width="159.9" height="18"/>
          <rect id="bar-3-right" class="brand-mark__bar brand-mark__bar--3r" x="250.1" y="86" width="159.9" height="18"/>
          <rect id="bar-bottom" class="brand-mark__bar brand-mark__bar--bottom" x="0" y="129" width="410" height="18"/>
        </g>
        <g clip-path="url(#splash-bars-clip)" class="brand-mark__sheen-layer">
          <rect class="brand-mark__sheen-sweep" x="-100" y="0" width="100" height="147" fill="url(#splash-sheen)" opacity="0"/>
        </g>
      </svg>
    </div>
    <div class="electi-splash__wordmark">
      <p class="electi-splash__name" data-splash-name>ELECTI</p>
      <p class="electi-splash__tag" data-splash-tag>HR for Saudi Arabia</p>
      <div class="electi-splash__progress" aria-hidden="true"><span></span></div>
    </div>
  </div>
</div>
`.trim();

/** Blocking bootstrap: skip/show + locale wordmark before paint. */
export const SPLASH_BOOTSTRAP = `
(function(){
  try {
    var seen = sessionStorage.getItem('electi.splash.seen');
    var pending = sessionStorage.getItem('electi.splash.pending');
    if (seen === '1' && pending !== '1') {
      document.documentElement.classList.add('electi-splash-skip');
    } else {
      document.documentElement.classList.add('electi-splash-show');
    }
  } catch (e) {
    document.documentElement.classList.add('electi-splash-show');
  }
  try {
    var raw = localStorage.getItem('electi.locale');
    var loc = 'en';
    if (raw) {
      var j = JSON.parse(raw);
      loc = (j && j.state && j.state.locale) || j.locale || 'en';
    }
    if (loc === 'ar') {
      document.documentElement.lang = 'ar';
      document.documentElement.dir = 'rtl';
    }
    document.addEventListener('DOMContentLoaded', function(){
      var root = document.getElementById('electi-splash');
      if (!root) return;
      var name = root.querySelector('[data-splash-name]');
      var tag = root.querySelector('[data-splash-tag]');
      if (loc === 'ar') {
        if (name) name.textContent = 'إلكتي';
        if (tag) tag.textContent = 'موارد بشرية للمملكة';
        root.setAttribute('aria-label', 'جارٍ تحميل إلكتي');
      } else {
        root.setAttribute('aria-label', 'Loading ELECTI');
      }
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        root.classList.add('is-playing');
      } else if (document.documentElement.classList.contains('electi-splash-show')) {
        root.classList.add('is-playing');
      }
    });
  } catch (e2) {}
})();
`;
