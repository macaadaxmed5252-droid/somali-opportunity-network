import { Link } from "react-router";
import { buttonClasses } from "../components/ui";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";
import { useNoIndex } from "../hooks/useNoIndex.js";
import { useT } from "../lib/i18n.js";

export default function NotFoundPage() {
  const { t } = useT();
  useNoIndex();
  return (
    <>
      <PageHeader
        title={t("Page not found")}
        lead={t("The address may be mistyped, or the page may have moved.")}
      />
      <PageBody className="flex flex-col items-center gap-8 text-center">
        <p aria-hidden="true" className="numeral-3d float-slow text-[7rem] select-none md:text-[10rem]">
          404
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/" className={buttonClasses()}>
            {t("Go to the home page")}
          </Link>
          <Link to="/opportunities" className={buttonClasses({ variant: "secondary" })}>
            {t("Browse opportunities")}
          </Link>
        </div>
      </PageBody>
    </>
  );
}
