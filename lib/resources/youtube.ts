/**
 * Validates and extracts an 11-character YouTube video ID from various URL formats.
 * Returns null if the URL is invalid or empty.
 */
export function extractYouTubeId(url: string | null | undefined): string | null {
  if (!url || typeof url !== "string") return null;

  const trimmed = url.trim();
  if (!trimmed) return null;

  // If it's already an 11-character video ID with valid base64url characters
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  // Common YouTube URL regex matching watch?v=, youtu.be/, embed/, shorts/, etc.
  const match = trimmed.match(
    /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  );

  return match && match[1] ? match[1] : null;
}

