import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { getPageMetadata } from "../../pageMetadata";

export default function PageMetadata() {
  const { pathname } = useLocation();
  useEffect(() => {
    const { title, description } = getPageMetadata(pathname);
    document.title = title;
    for (const [attribute, key, content] of [
      ["name", "description", description],
      ["property", "og:title", title],
      ["property", "og:description", description],
    ]) {
      let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
      if (!element) {
        element = document.createElement("meta");
        element.setAttribute(attribute, key);
        document.head.append(element);
      }
      element.setAttribute("content", content);
    }
  }, [pathname]);
  return null;
}
