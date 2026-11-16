(() => {
  // Public GA4 web stream identifier. This is not a secret credential.
  const measurementId = 'G-LZ8H3QRGFS';
  // Forks, local previews, and packaged apps must never report into our property.
  if (location.protocol !== 'https:' || location.hostname !== 'freetoprompt.com' || window.PromptNative) return;
  if (!/^G-[A-Z0-9]+$/.test(measurementId)) return;
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag('js', new Date());
  gtag('config', measurementId, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    // Never pass URL query strings, fragments, editor text, or uploaded filenames.
    page_location: 'https://freetoprompt.com/',
    page_title: 'Free to Prompt | Free, Open Source Teleprompter',
    page_referrer: '',
  });

  const tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
  document.head.append(tag);
})();
