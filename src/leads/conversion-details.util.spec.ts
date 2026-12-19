import { BadRequestException } from "@nestjs/common";
import {
  assertConversionDetails,
  inferPlatformScope,
} from "./conversion-details.util";

const complete = {
  email: "buyer@example.com",
  gstStatus: "NO",
  address: "12 MG Road",
  city: "Bengaluru",
  state: "Karnataka",
  pincode: "560001",
  salesAmount: 7500,
  amountPaid: 200,
  conversionProductPlan: "STANDARD",
  marketplacePlatforms: ["amazon"],
  platformScope: "single",
};

describe("assertConversionDetails", () => {
  it("accepts a complete single-platform conversion", () => {
    expect(assertConversionDetails(complete).marketplacePlatforms).toEqual([
      "amazon",
    ]);
  });

  it("expands all-platform scope to every marketplace", () => {
    const result = assertConversionDetails({
      ...complete,
      platformScope: "all",
      marketplacePlatforms: ["amazon"],
    });
    expect(result.marketplacePlatforms).toEqual([
      "amazon",
      "flipkart",
      "meesho",
    ]);
  });

  it("requires email, address, and GSTIN when GST is Yes", () => {
    expect(() => assertConversionDetails({ ...complete, email: "" })).toThrow(
      BadRequestException,
    );
    expect(() =>
      assertConversionDetails({ ...complete, gstStatus: "YES", gstin: "" }),
    ).toThrow(BadRequestException);
  });
});

describe("inferPlatformScope", () => {
  it("treats three platforms as all when scope is missing", () => {
    expect(inferPlatformScope(["amazon", "flipkart", "meesho"])).toBe("all");
  });
});
