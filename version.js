'use strict';
// One version for the browser, embedded tools, reports, filenames and tests.
const FB_VERSION='2.0.0-preview.1';
if (typeof module !== 'undefined') module.exports=FB_VERSION;
if (typeof document !== 'undefined') {
  document.title+=' | '+FB_VERSION;
  document.addEventListener('DOMContentLoaded',()=>{
    for (const node of document.querySelectorAll('[data-fb-version]')) node.textContent=FB_VERSION;
  });
}
