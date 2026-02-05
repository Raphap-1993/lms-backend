"use client";

import DOMPurify from "dompurify";
import { useMemo } from "react";

type RichTextContentProps = {
  body: string;
  className?: string;
};

const ALLOWED_TAGS = ["p", "br", "strong", "b", "em", "i", "u", "ul", "ol", "li", "h2", "h3", "blockquote", "a"];
const ALLOWED_ATTR = ["href", "target", "rel"];

function looksLikeHtml(value: string): boolean {
  return /<\/?[a-z][\s\S]*>/i.test(value);
}

export function RichTextContent({ body, className }: RichTextContentProps) {
  const isHtml = looksLikeHtml(body);
  const sanitized = useMemo(
    () =>
      isHtml
        ? DOMPurify.sanitize(body, {
            ALLOWED_TAGS,
            ALLOWED_ATTR
          })
        : "",
    [body, isHtml]
  );

  if (!isHtml) {
    return <p className={`whitespace-pre-wrap text-sm text-ink-700 ${className ?? ""}`}>{body}</p>;
  }

  return (
    <div
      className={`text-sm leading-6 text-ink-700 [&_blockquote]:border-l-2 [&_blockquote]:border-surface-300 [&_blockquote]:pl-3 [&_h2]:mt-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mt-2 [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 ${className ?? ""}`}
      dangerouslySetInnerHTML={{ __html: sanitized }}
    />
  );
}
