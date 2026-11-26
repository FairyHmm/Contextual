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
      hud: false,
      method: "arc",
      freeze: null,
    });
  });

  it("falls back to defaults on bad input", () => {
    expect(parseParams("?variant=nope&n=-3")).toEqual({
      variant: "2d",
      n: 100,
      seed: 1,
      motion: "line",
      pointer: "none",
      color: "none",
      hud: false,
      method: null,
      freeze: null,
    });
  });

  it("reads motion", () => {
    expect(parseParams("?motion=clusters").motion).toBe("clusters");
    expect(parseParams("?motion=boids").motion).toBe("boids");
    expect(parseParams("?motion=nope").motion).toBe("line");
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

  it("reads freeze, including 0", () => {
    expect(parseParams("?freeze=120").freeze).toBe(120);
    expect(parseParams("?freeze=0").freeze).toBe(0);
    expect(parseParams("?freeze=-1").freeze).toBeNull();
    expect(parseParams("?freeze=abc").freeze).toBeNull();
  });
});
