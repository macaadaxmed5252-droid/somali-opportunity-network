import { DesignSystemPreview } from "../design-system/DesignSystemPreview.jsx";
import { IntegrationCheck } from "../design-system/IntegrationCheck.jsx";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { useNoIndex } from "../hooks/useNoIndex.js";

// Internal reference page (not in the navigation): the design-system sheet used for visual
// review and accessibility checks, plus the T1 integration check. Hidden from search engines.
export default function DesignSystemPage() {
  useDocumentTitle("Design system");
  useNoIndex();
  return (
    <>
      <DesignSystemPreview />
      <div className="mx-auto max-w-content px-4 md:px-6">
        <IntegrationCheck />
      </div>
    </>
  );
}
