// The one place THREE is imported from, so the vendored path is written once and every
// file works without an import map.
export * from '../vendor/three.module.min.js';
import { ColorManagement } from '../vendor/three.module.min.js';
ColorManagement.enabled = false;            // colours are linear arrays from core/color.js; the pipeline converts once, at the end
