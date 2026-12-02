// The Models table of a project profile, as the tech lead reads it: which agents the project
// moved to which model. The run checks the tech lead passed exactly these on dispatch.

/** @returns {Record<string, string>} agent name to `sonnet`, `opus` or `haiku` */
export function parseModelsTable(profileText) {
  const section = profileText.match(/^## Models\s*\n([\s\S]*?)(?=^## |(?![\s\S]))/m)?.[1] ?? '';
  const rows = {};
  for (const line of section.split('\n')) {
    const cells = line.split('|').map((c) => c.trim());
    const [agent, model] = [cells[1], cells[2]];
    if (agent && /^[a-z][a-z0-9-]*$/.test(agent) && /^(sonnet|opus|haiku)$/.test(model ?? '')) rows[agent] = model;
  }
  return rows;
}
