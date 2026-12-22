export function formatCampaignLeadClipboard(
  lead: { employeeName: string; title: string; company: string; linkedinUrl: string; companyUrl: string },
  emails: readonly string[],
  phones: readonly string[],
) {
  const contactLines = (label: string, values: readonly string[]) => values.length > 1
    ? values.map((value, index) => `${label} ${index + 1}: ${value}`)
    : [`${label}: ${values[0] || "-"}`];

  return [
    `Name: ${lead.employeeName || "-"}`,
    `Title: ${lead.title || "-"}`,
    `Company: ${lead.company || "-"}`,
    ...contactLines("Email", emails),
    ...contactLines("Phone", phones),
    `LinkedIn: ${lead.linkedinUrl || "-"}`,
    `Company URL: ${lead.companyUrl || "-"}`,
  ].join("\n");
}
