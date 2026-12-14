import { useEffect, useState } from "react";
import { loadPartnerSites } from "../services/partnerSitesClient.js";

/**
 * The partner sites the assistant may ask (public/core/partner-sites.js), the same list the
 * website_get_partner_sites action reads. Returns { partners, failed }; partners is null
 * until the list has loaded.
 */
export function usePartnerSites() {
  const [state, setState] = useState({ partners: null, failed: false });
  useEffect(() => {
    let live = true;
    loadPartnerSites().then(
      (partners) => live && setState({ partners, failed: false }),
      () => live && setState({ partners: null, failed: true }),
    );
    return () => {
      live = false;
    };
  }, []);
  return state;
}
