export default function PublicWebsiteLoading() {
  return (
    <div className="school-public-site" aria-busy="true" aria-label="Loading school website">
      <div className="ws-container" style={{ paddingBlock: "4rem" }}>
        <div
          style={{
            height: "2.5rem",
            width: "16rem",
            borderRadius: "0.5rem",
            background: "rgba(148, 163, 184, 0.25)",
            marginBottom: "1.5rem",
          }}
        />
        <div
          style={{
            height: "14rem",
            width: "100%",
            borderRadius: "0.75rem",
            background: "rgba(148, 163, 184, 0.18)",
          }}
        />
      </div>
    </div>
  );
}
