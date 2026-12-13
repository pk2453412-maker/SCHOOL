import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createMobileApiClient } from "../../api/client";
import { discoverSchool } from "./school-discovery";

describe("school discovery", () => {
  it("uses the public discovery endpoint and returns only its public school profile", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          school: {
            name: "Northwind Academy",
            schoolCode: "NORTHWIND",
            logoUrl: null,
            supportedLoginMethods: ["school-code", "school-domain", "email"],
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const api = createMobileApiClient("https://api.example.test", fetcher);

    await expect(discoverSchool(api, { schoolCode: " NORTHWIND " })).resolves.toMatchObject({
      name: "Northwind Academy",
      schoolCode: "NORTHWIND",
    });
    expect(fetcher).toHaveBeenCalledWith(
      "https://api.example.test/api/auth/discover",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ schoolCode: "NORTHWIND" }),
      }),
    );
  });

  it("treats a not-found response as an ordinary no-match result", async () => {
    const api = createMobileApiClient(
      "https://api.example.test",
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(new Response(JSON.stringify({ school: null }), { status: 404 })),
    );

    await expect(discoverSchool(api, { schoolCode: "UNKNOWN" })).resolves.toBeNull();
  });

  it("rejects malformed school codes before making a request", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const api = createMobileApiClient("https://api.example.test", fetcher);

    await expect(discoverSchool(api, { schoolCode: " " })).rejects.toThrow(
      "Enter a valid school code.",
    );
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects API paths that normalize outside the API prefix", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const api = createMobileApiClient("https://api.example.test", fetcher);

    await expect(api.post("/api/../../auth/login", {}, z.object({}))).rejects.toThrow(
      "configured origin",
    );
    expect(fetcher).not.toHaveBeenCalled();
  });
});
