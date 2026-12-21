// Writes library/design.schema.json from the field catalogue in core/fields.js and the
// library files (design document, section 14). Run it with `npm run schema` after changing
// either; test/schema.test.js fails while the file is out of date.

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { designSchema } from '../core/fields.js';
import { loadLibrary } from './load-library.mjs';

const TARGET = new URL('../library/design.schema.json', import.meta.url);

/** The text of the schema file for this library. */
export function schemaText(library) {
  return `${JSON.stringify(designSchema(library), null, 2)}\n`;
}

if (import.meta.main) {
  writeFileSync(TARGET, schemaText(loadLibrary()));
  console.log(`Wrote ${fileURLToPath(TARGET)}`);
}
