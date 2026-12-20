import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import vm from "node:vm";
const require = createRequire(import.meta.url);
function load(path, dependencies = {}) {
  const source = ts.transpileModule(
    readFileSync(new URL(path, import.meta.url), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  const exports = {};
  vm.runInNewContext(source, {
    exports,
    require: (name) => dependencies[name] ?? require(name),
    navigator: {},
  });
  return exports;
}
const geo = load("../src/lib/gis/geo-utils.ts");
const { assessFix, validateBoundary } = load(
  "../src/lib/maps/field-survey.ts",
  { "@/lib/gis/geo-utils": geo },
);
const fix = {
  lat: 15,
  lng: 75,
  accuracy: 5,
  timestamp: 1000,
  altitude: null,
  speed: null,
};
test("rejects poor, duplicate and jumping fixes", () => {
  assert.equal(assessFix({ ...fix, accuracy: 1.01 }, null, 1), "poor");
  assert.equal(assessFix({ ...fix, accuracy: 0.9 }, null, 1), "accept");
  assert.equal(assessFix({ ...fix, accuracy: 66 }, null), "poor");
  assert.equal(assessFix({ ...fix, timestamp: 2000 }, fix), "duplicate");
  assert.equal(assessFix({ ...fix, lat: 16, timestamp: 2000 }, fix), "jump");
  assert.equal(
    assessFix({ ...fix, lat: 15.0001, timestamp: 4000 }, fix),
    "accept",
  );
});
test("validates closed and open polygons and rejects crossings", () => {
  const square = [
    [15, 75],
    [15.001, 75],
    [15.001, 75.001],
    [15, 75.001],
  ];
  assert.equal(validateBoundary(square), null);
  assert.equal(validateBoundary([...square, square[0]]), null);
  assert.ok(validateBoundary([square[0], square[2], square[1], square[3]]));
  assert.ok(validateBoundary([square[0], square[1], square[1]]));
  assert.ok(
    validateBoundary([
      [91, 0],
      [0, 0],
      [1, 1],
    ]),
  );
  assert.ok(geo.calculateGeodesicArea(square).acres > 0);
  assert.equal(geo.toGeoJSONPolygon(square).coordinates[0].length, 5);
});
