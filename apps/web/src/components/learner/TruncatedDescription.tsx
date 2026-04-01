"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import DOMPurify from "dompurify";
import { ChevronDown, ChevronUp } from "lucide-react";

interface TruncatedDescriptionProps {
  description: string;
  title?: string;
  maxLength?: number;
  className?: string;
}

/**
 * Component to display truncated description with "Show more" functionality
 * Shows first 50 characters by default, expands inline when "Show more" is clicked
 */
export function TruncatedDescription({
  description,
  title,
  maxLength = 150,
  className = "",
}: TruncatedDescriptionProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!description || description.trim().length === 0) {
    return null;
  }

  // Strip HTML tags to get plain text for truncation
  const stripHtml = (html: string): string => {
    if (typeof document !== "undefined") {
      const tempDiv = document.createElement("div");
      tempDiv.innerHTML = html;
      return tempDiv.textContent || tempDiv.innerText || "";
    }
    // Fallback for SSR
    return html
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">");
  };

  const plainText = stripHtml(description);
  const shouldTruncate = plainText.length > maxLength;
  const truncatedText = shouldTruncate
    ? plainText.substring(0, maxLength).trim() + "..."
    : plainText;

  // Sanitize HTML for display
  const sanitizedHtml =
    typeof window !== "undefined"
      ? DOMPurify.sanitize(description, {
          ALLOWED_TAGS: [
            "p",
            "br",
            "strong",
            "em",
            "u",
            "a",
            "ul",
            "ol",
            "li",
            "h1",
            "h2",
            "h3",
            "h4",
            "h5",
            "h6",
          ],
          ALLOWED_ATTR: ["href", "target"],
        })
      : description;

  return (
    <div className={`text-xs text-muted-foreground ${className}`}>
      {isExpanded ? (
        <div className="space-y-1">
          <div
            className="prose prose-xs max-w-none text-muted-foreground"
            dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
          />
          {shouldTruncate && (
            <Button
              variant="link"
              className="h-auto p-0 text-xs text-primary hover:text-primary/80 flex items-center gap-1"
              onClick={(e) => {
                e.stopPropagation();
                setIsExpanded(false);
              }}
            >
              <ChevronUp className="h-3 w-3" />
              Show less
            </Button>
          )}
        </div>
      ) : (
        <div className="flex items-start gap-1">
          <span>{truncatedText}</span>
          {shouldTruncate && (
            <Button
              variant="link"
              className="h-auto p-0 ml-1 text-xs text-primary hover:text-primary/80 flex items-center gap-1 flex-shrink-0"
              onClick={(e) => {
                e.stopPropagation();
                setIsExpanded(true);
              }}
            >
              Show more
              <ChevronDown className="h-3 w-3" />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
