// Appointment tools are calls to action, not evidence for an ESG event.
export function isEditorialReferenceUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password
      && !["calendly.com", "cal.com", "meetings.hubspot.com", "youcanbook.me"]
        .some(domain => host === domain || host.endsWith(`.${domain}`));
  } catch { return false; }
}
