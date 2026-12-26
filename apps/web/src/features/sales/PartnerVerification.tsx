"use client";
import { useEffect, useState } from "react";
import { Button, Input, NativeSelect, Textarea } from "@arclivo/ui";
import { salesApiFetch } from "./sales-ui-helpers";

type Review = {status:string; territory:string;note:string; version:string|null};
export function PartnerVerification({ partnerId }: { partnerId?:string }) {
  const [review,setReview] = useState<Review>();
  const [feedback,setFeedback] = useState("");
  const [busy,setBusy] = useState(false);
  useEffect(()=>{
    const controller = new AbortController();
    void salesApiFetch<Review>("/api/v1/partner/verification"+(partnerId?"?partnerId="+partnerId:""),{signal:controller.signal})
      .then(setReview).catch(()=>{if (!controller.signal.aborted) setFeedback("Territory and verification are unavailable.");});
    return ()=>controller.abort();
  },[partnerId]);
  if (!review) return <p role="status" className="text-sm">{feedback || "Loading partner review…"}</p>;
  if (!partnerId) return <section className="partner-panel space-y-2">
    <h2>Identity & territory</h2><p className="text-sm">Assigned territory · {review.territory || "Not assigned"}</p>
    <p className="text-sm">KYC review · {review.status.replaceAll("_"," ")}</p>
    {review.note && <p className="partner-caption">{review.note}</p>}
    <a className="text-sm text-primary" href="/partner/support">Contact support about verification →</a>
  </section>;
  return <form className="grid gap-3 text-sm" onSubmit={async e=>{
    e.preventDefault(); setBusy(true);
    try {
      setReview(await salesApiFetch<Review>("/api/v1/partner/verification",{method:"PATCH",body:JSON.stringify({partnerId,...review})}));
      setFeedback("Review saved.");
    } catch(err){setFeedback(err instanceof Error ? err.message : "Review failed.");}
    finally{setBusy(false);}
  }}>
    <label>Assigned territory<Input maxLength={160} value={review.territory} onChange={e=>setReview({...review,territory:e.target.value})} /></label>
    <label>KYC review<NativeSelect value={review.status} onChange={e=>setReview({...review,status:e.target.value})}>
      <option value="PENDING">Pending</option><option value="VERIFIED">Verified</option><option value="CHANGES_REQUIRED">Changes required</option>
    </NativeSelect></label>
    <label>Message to partner<Textarea required={review.status==="CHANGES_REQUIRED"} maxLength={500} value={review.note} onChange={e=>setReview({...review,note:e.target.value})} /></label>
    <p>Record the result of your identity review. Keep ID numbers and bank details out of this message.</p>
    {feedback && <p role="status">{feedback}</p>}
    <Button type="submit" disabled={busy}>Save review</Button>
  </form>;
}
