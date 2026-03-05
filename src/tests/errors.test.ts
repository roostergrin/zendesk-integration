import { describe, expect, it } from "vitest";

import { AppError, mapError, parseRetryAfterMs } from "../zendesk/errors.js";

describe("error helpers", () => {
  it("serializes app errors consistently", () => {
    expect(mapError(new AppError("bad_request", "Problem", 400))).toEqual({
      code: "bad_request",
      message: "Problem",
      status: 400
    });
  });

  it("parses numeric retry-after headers", () => {
    expect(parseRetryAfterMs("2")).toBe(2000);
  });
});
