import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PartnerLeadEntry, DraftSync } from "./PartnerLeadEntry";
import { partnerRequestId } from "./partner-request-id";
import { PipelineStage } from "./PipelineStage";
import { SalesErrorBanner } from "./sales-ui-helpers";
import { partnerReturnPath } from "./partner-return-path";
import { partnerNavigation } from "../platform/platform-navigation";

const router = vi.hoisted(()=>({ replace:vi.fn(), refresh:vi.fn() }));
vi.mock("next/navigation",()=>({useRouter:()=>router}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();localStorage.clear();vi.clearAllMocks();});

it("creates a valid draft ID on browsers without randomUUID",()=>{
  vi.stubGlobal("crypto",{getRandomValues:crypto.getRandomValues.bind(crypto)});
  expect(partnerRequestId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

it("keeps every visible partner route within the partner workspace on login",()=>{
  for(const section of partnerNavigation) for(const item of section.items) {
    expect(item.href).toMatch(/^\/partner\//);
    expect(partnerReturnPath(item.href)).toBe(item.href);
  }
});
it("does not render an error before any operation has failed",()=>{
  const result = render(<SalesErrorBanner error={null}/>);
  expect(result.container.childElementCount).toBe(0);
});
it("saves a failed network submission and only retries under the original account", async()=>{
  const fetcher = vi.fn().mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValueOnce(Response.json({data:{id:"lead"}}));
  vi.stubGlobal("fetch",fetcher);
  const form = render(<PartnerLeadEntry owner="first" />);
  for(const [label,value] of [["School name *","Green Academy"],["Phone *","9876500000"],["City *","Pune"]]){
    fireEvent.change(screen.getByLabelText(label),{target:{value}});
  }
  fireEvent.click(screen.getByText("Save lead"));
  await screen.findByText(/Saved on this device/);
  expect(localStorage.length).toBe(1);
  form.unmount();
  const other = render(<DraftSync owner="other" />);
  expect(fetcher).toHaveBeenCalledTimes(1);
  other.unmount();
  render(<DraftSync owner="first" />);
  await waitFor(()=>expect(localStorage.length).toBe(0));
  expect(fetcher.mock.calls[0][1].body).toEqual(fetcher.mock.calls[1][1].body);
});

it("submits a pipeline loss only with a reason and the original stage",async()=>{
  const fetcher = vi.fn().mockResolvedValue(Response.json({data:{}}));
  vi.stubGlobal("fetch",fetcher);
  render(<PipelineStage id="lead" status="NEGOTIATION" />);
  fireEvent.change(screen.getByLabelText("Next stage"),{target:{value:"LOST"}});
  fireEvent.click(screen.getByText("Confirm move"));
  expect(fetcher).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Reason lost"),{target:{value:"Budget"}});
  fireEvent.click(screen.getByText("Confirm move"));
  await waitFor(()=>expect(router.refresh).toHaveBeenCalled());
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({status:"LOST",expectedStatus:"NEGOTIATION",lostReason:"Budget"});
});
