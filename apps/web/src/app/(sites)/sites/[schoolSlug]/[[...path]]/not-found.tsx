import Link from "next/link";

export default function PublicWebsiteNotFound() {
  return (
    <div className="school-public-site" style={{ paddingBlock: "5rem" }}>
      <div className="ws-container ws-prose">
        <h1>Page not found</h1>
        <p>The page you requested could not be found on this school website.</p>
        <Link href="/" className="ws-button ws-button-primary">
          Return to homepage
        </Link>
      </div>
    </div>
  );
}
