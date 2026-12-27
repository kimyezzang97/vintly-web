import { PRIVACY_POLICY_URL, TERMS_OF_SERVICE_URL } from "@/lib/legal/legalLinks";

interface LegalLinksProps {
  align?: "center" | "left";
}

export function LegalLinks({ align = "center" }: LegalLinksProps) {
  return (
    <div
      className={`flex flex-wrap items-center gap-2 text-xs text-[var(--vintly-ink-muted)] ${
        align === "center" ? "justify-center" : "justify-start"
      }`}
    >
      <a
        href={TERMS_OF_SERVICE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium underline-offset-4 transition hover:text-[var(--vintly-accent)] hover:underline"
      >
        이용약관
      </a>
      <span aria-hidden="true">·</span>
      <a
        href={PRIVACY_POLICY_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium underline-offset-4 transition hover:text-[var(--vintly-accent)] hover:underline"
      >
        개인정보처리방침
      </a>
    </div>
  );
}
