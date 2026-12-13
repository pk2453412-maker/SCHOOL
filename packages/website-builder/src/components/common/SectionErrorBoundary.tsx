"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

interface SectionErrorBoundaryProps {
  sectionId: string;
  componentKey: string;
  children: ReactNode;
}

interface SectionErrorBoundaryState {
  hasError: boolean;
}

export class SectionErrorBoundary extends Component<
  SectionErrorBoundaryProps,
  SectionErrorBoundaryState
> {
  state: SectionErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SectionErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Public visitors see a safe fallback without diagnostic stack leaks.
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="ws-section" data-section-fallback={this.props.componentKey}>
          <div className="ws-container-standard">
            <div className="ws-card" style={{ color: "var(--website-muted, #64748b)" }}>
              <p style={{ margin: 0, fontSize: "0.9375rem" }}>
                This section is currently unavailable.
              </p>
            </div>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}
