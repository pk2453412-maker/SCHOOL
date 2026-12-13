"use client";

export default function PublicWebsiteError({ reset }: { reset: () => void }) {
  return (
    <div className="school-public-site" style={{ paddingBlock: "5rem" }}>
      <div className="ws-container ws-prose">
        <h1>Website temporarily unavailable</h1>
        <p>
          We encountered a temporary issue while rendering this page. Please try refreshing in a moment.
        </p>
        <button
          type="button"
          className="ws-button ws-button-primary"
          onClick={() => reset()}
        >
          Retry page
        </button>
      </div>
    </div>
  );
}
