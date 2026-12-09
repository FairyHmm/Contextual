import { describe, expect, it } from "vitest";

import { parseParams } from "../src/app/params";

describe("parseParams", () => {
  it("reads variant, n, seed and method", () => {
    expect(parseParams("?variant=svg-path&n=2000&seed=7&method=arc")).toEqual({
      variant: "svg-path",
      n: 2000,
      seed: 7,
      motion: "line",
      pointer: "none",
      color: "none",
      glyph: "none",
      style: "circle",
      hud: false,
      pool: null,
      method: "arc",
      freeze: null,
    });
  });

  it("falls back to defaults when a param is absent", () => {
    expect(parseParams("")).toEqual({
      variant: "2d",
      n: 100,
      seed: 1,
      motion: "line",
      pointer: "none",
      color: "none",
      glyph: "none",
      style: "circle",
      hud: false,
      pool: null,
      method: null,
      freeze: null,
    });
  });

  it("throws on unknown enum values", () => {
    expect(() => parseParams("?variant=nope")).toThrow(/bad variant/);
    expect(() => parseParams("?motion=nope")).toThrow(/bad motion/);
    expect(() => parseParams("?color=nope")).toThrow(/bad color/);
    expect(() => parseParams("?pointer=nope")).toThrow(/bad pointer/);
    expect(() => parseParams("?pointer=script:nope")).toThrow(/bad pointer/);
  });

  it("throws on incorrect numeric values", () => {
    expect(() => parseParams("?n=-3")).toThrow(/bad n/);
    expect(() => parseParams("?n=abc")).toThrow(/bad n/);
    expect(() => parseParams("?seed=1.5")).toThrow(/bad seed/);
    expect(() => parseParams("?freeze=-1")).toThrow(/bad freeze/);
    expect(() => parseParams("?freeze=abc")).toThrow(/bad freeze/);
  });

  it("reads motion", () => {
    expect(parseParams("?motion=clusters").motion).toBe("clusters");
    expect(parseParams("?motion=boids").motion).toBe("boids");
  });

  it("reads pointer, defaulting to none", () => {
    expect(parseParams("?motion=boids&pointer=script:sweep").pointer).toBe(
      "script:sweep",
    );
    expect(parseParams("?motion=boids").pointer).toBe("none");
    expect(parseParams("?pointer=").pointer).toBe("none");
  });

  it("reads the hud flag", () => {
    expect(parseParams("?hud=1").hud).toBe(true);
    expect(parseParams("?hud=0").hud).toBe(false);
    expect(parseParams("").hud).toBe(false);
  });

  it("reads the color mode", () => {
    expect(parseParams("?color=speed").color).toBe("speed");
    expect(parseParams("").color).toBe("none");
  });

  it("reads the glyph payload, defaulting to none", () => {
    expect(parseParams("?glyph=roll").glyph).toBe("roll");
    expect(parseParams("?glyph=ascii").glyph).toBe("ascii");
    expect(parseParams("").glyph).toBe("none");
    expect(() => parseParams("?glyph=nope")).toThrow(/bad glyph/);
  });

  it("reads the draw style, defaulting to circle", () => {
    expect(parseParams("?style=layer").style).toBe("layer");
    expect(parseParams("").style).toBe("circle");
    expect(() => parseParams("?style=nope")).toThrow(/bad style/);
  });

  it("reads freeze, including 0", () => {
    expect(parseParams("?freeze=120").freeze).toBe(120);
    expect(parseParams("?freeze=0").freeze).toBe(0);
    expect(parseParams("").freeze).toBeNull();
  });
});
