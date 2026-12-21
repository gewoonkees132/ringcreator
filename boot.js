// Runs before the modules, in every browser: a script of the old kind, in words that a
// browser of ten years ago can read (design document, sections 8 "Old browser" and 18
// "Browser baseline"). It only puts a word on the page's root element; app.css does the rest.
//
//   old   the browser lacks module workers or deflate-raw: it cannot run the app, and the
//         message in index.html shows
//   own   there is a saved design, or a link to open: the first still, which shows the
//         Classic pair, stays out of sight
(function () {
  var root = document.documentElement;
  var moduleWorkers = false;
  var deflateRaw = false;
  var own = location.hash.indexOf('#z.') === 0;

  // The address is no address, so no worker starts. A browser that knows module workers has
  // looked at the type by then.
  try {
    new Worker('http://:', { get type() { moduleWorkers = true; return 'module'; } });
  } catch (error) { /* always */ }
  try {
    new CompressionStream('deflate-raw');
    deflateRaw = true;
  } catch (error) { /* told below */ }
  // The name is DESIGN_KEY of store/persist.js.
  try {
    own = own || localStorage.getItem('ringcreator.design') !== null;
  } catch (error) { /* a storage that is blocked holds nothing */ }

  if (!moduleWorkers || !deflateRaw) root.className += ' old';
  if (own) root.className += ' own';
})();
