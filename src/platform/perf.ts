// Numbers for the performance overlay. The renderer fills them in every frame and the overlay
// reads them twice a second, so measuring costs the game almost nothing.
export const perf = {
  fps: 0,
  frameMs: 0,
  worstMs: 0,
  calls: 0,
  triangles: 0,
  geometries: 0,
  textures: 0,
  enemies: 0,
  // The slowest frame since the last reading, to catch spikes an average hides
  windowWorst: 0,
}
